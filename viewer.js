import * as THREE from "three";
import { OrbitControls } from "./assets/vendor/three/OrbitControls.js";
import { PLYLoader } from "./assets/vendor/three/PLYLoader.js";
import { makeDemo } from "./demo.js";
import {
  validateCameras,
  cameraLinePositions,
  demoCameras,
} from "./camera-cones.js";
import { pointCloudFrame, fitOrbitDistance } from "./point-cloud-frame.js";
import { sceneOrientation } from "./scene-orientation.js";

const byId = (id) => document.getElementById(id);
const MAX_BYTES = 100 * 1024 * 1024;
const MAX_POINTS = 500000;
const MAX_CAMERA_BYTES = 10 * 1024 * 1024;

async function fetchBytes(url, limit, signal) {
  // Exports can change at the same URL; validate cached PLY and camera data.
  const response = await fetch(url, { signal, cache: "no-cache" });
  if (!response.ok)
    throw new Error(`Could not load asset (HTTP ${response.status}).`);
  if (Number(response.headers.get("content-length")) > limit) {
    await response.body.cancel();
    throw new Error(`File exceeds the ${limit / 1024 / 1024} MB limit.`);
  }
  const reader = response.body.getReader(),
    chunks = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > limit) {
      await reader.cancel();
      throw new Error(`File exceeds the ${limit / 1024 / 1024} MB limit.`);
    }
    chunks.push(value);
  }
  const joined = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }
  return joined.buffer;
}

export async function createViewer(scenes) {
  const container = byId("point-viewer");
  const canvas = document.createElement("canvas");
  let context;
  try {
    context = canvas.getContext("webgl2", { antialias: true, alpha: true });
  } catch (error) {
    console.error("WebGL 2 context creation failed:", error);
  }
  if (!context) {
    const error = new Error("This browser could not create a WebGL 2 context.");
    error.code = "WEBGL_UNAVAILABLE";
    throw error;
  }
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  container.prepend(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute(
    "aria-label",
    "Interactive point cloud. Arrow keys orbit, plus and minus zoom, R resets the view.",
  );
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotateSpeed = 0.65;
  controls.minDistance = 0.1;
  controls.maxDistance = 60;
  const loader = new PLYLoader();
  let cloud,
    requestId = 0,
    abortController;
  let cones,
    cameraData = [],
    cameraRequest = 0;
  let worldTransform = new THREE.Matrix4(),
    cameraOrientation = new THREE.Matrix3();
  let orbitRadius = 4;
  let sourcePositions, activeConfig;
  let visible = true,
    lastFrame = 0;

  function resize() {
    const { width, height } = container.getBoundingClientRect();
    renderer.setSize(width, height);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(container);
  resize();
  renderer.setAnimationLoop((time) => {
    const delta = Math.min((time - lastFrame) / 1000, 0.05);
    lastFrame = time;
    if (!visible || document.hidden) return;
    controls.update(delta);
    renderer.render(scene, camera);
  });

  function reset() {
    // Flush pending pan/rotation damping before restoring the cloud's center.
    const damping = controls.enableDamping,
      rotating = controls.autoRotate;
    controls.enableDamping = false;
    controls.autoRotate = false;
    controls.update();
    const distance = fitOrbitDistance(orbitRadius, camera.fov, camera.aspect);
    controls.maxDistance = Math.max(60, distance * 5);
    camera.position.set(7.6, 5.7, 9.4).normalize().multiplyScalar(distance);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0);
    controls.update();
    controls.enableDamping = damping;
    controls.autoRotate = rotating;
  }
  function status(message) {
    byId("viewer-message").textContent = message;
    byId("viewer-message").hidden = !message;
  }
  function clearCameras() {
    if (cones) {
      scene.remove(cones);
      cones.geometry.dispose();
      cones.material.dispose();
      cones = null;
    }
    cameraData = [];
    byId("show-cameras").disabled = true;
    byId("camera-size").disabled = true;
    byId("camera-status").textContent = "No camera poses loaded.";
  }
  function showCameras(data) {
    const positions = cameraLinePositions(
      data,
      worldTransform,
      cameraOrientation,
      Number(byId("camera-size").value),
    );
    if (!cones) {
      cones = new THREE.LineSegments(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: 0xff0000 }),
      );
      scene.add(cones);
    }
    const attribute = cones.geometry.getAttribute("position");
    if (attribute?.array.length === positions.length) {
      attribute.array.set(positions);
      attribute.needsUpdate = true;
    } else {
      cones.geometry.dispose();
      cones.geometry = new THREE.BufferGeometry();
      cones.geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3),
      );
    }
    cones.geometry.computeBoundingSphere();
    cones.visible = byId("show-cameras").checked;
    cameraData = data;
    byId("show-cameras").disabled = !data.length;
    byId("camera-size").disabled = !data.length;
    byId("camera-status").textContent =
      `${data.length.toLocaleString()} camera cones loaded.`;
  }
  function frameGeometry(geometry, config, cameras = []) {
    const alignment = sceneOrientation(config, cameras);
    geometry.applyMatrix4(alignment.matrix);
    const frame = pointCloudFrame(geometry.getAttribute("position"));
    const { center, scale } = frame;
    const normalization = new THREE.Matrix4()
      .makeScale(scale, scale, scale)
      .multiply(
        new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z),
      );
    geometry.applyMatrix4(normalization);
    return {
      transform: normalization.multiply(alignment.matrix),
      orientation: new THREE.Matrix3().setFromMatrix4(alignment.matrix),
      radius: frame.radius,
      description: alignment.description,
    };
  }
  function applyFrame(frame) {
    worldTransform = frame.transform;
    cameraOrientation = frame.orientation;
    orbitRadius = frame.radius;
    byId("alignment-status").textContent = frame.description;
  }
  function alignToCameras(data) {
    // Always restart from source coordinates: repeated JSON loads must not
    // accumulate rotation/scale or move cameras relative to their point cloud.
    const geometry = new THREE.BufferGeometry();
    try {
      geometry.setAttribute("position", sourcePositions.clone());
      const frame = frameGeometry(geometry, activeConfig, data);
      cameraLinePositions(
        data,
        frame.transform,
        frame.orientation,
        Number(byId("camera-size").value),
      );
      const positions = cloud.geometry.getAttribute("position");
      positions.array.set(geometry.getAttribute("position").array);
      positions.needsUpdate = true;
      cloud.geometry.computeBoundingBox();
      cloud.geometry.computeBoundingSphere();
      applyFrame(frame);
      showCameras(data);
      reset();
    } finally {
      geometry.dispose();
    }
  }
  async function loadCameras(source, file) {
    const cloudId = requestId,
      cameraId = ++cameraRequest;
    byId("camera-status").textContent = "Loading camera poses…";
    try {
      if (file && file.size > MAX_CAMERA_BYTES)
        throw new Error("Camera JSON must be under 10 MB.");
      const buffer = file
        ? await file.arrayBuffer()
        : await fetchBytes(source, MAX_CAMERA_BYTES, abortController.signal);
      const data = validateCameras(
        JSON.parse(new TextDecoder().decode(buffer)),
      );
      if (cloudId === requestId && cameraId === cameraRequest)
        alignToCameras(data);
    } catch (error) {
      if (
        cloudId === requestId &&
        cameraId === cameraRequest &&
        error.name !== "AbortError"
      ) {
        byId("camera-status").textContent =
          `Camera poses could not be loaded: ${error.message}`;
      }
    }
  }
  function showGeometry(input, config) {
    let geometry;
    try {
      const positions = input.getAttribute("position");
      if (!positions?.count)
        throw new Error("The PLY file contains no vertices.");
      const colors = input.getAttribute("color");
      const step = Math.max(1, Math.ceil(positions.count / MAX_POINTS));
      const p = [],
        c = [];
      for (let i = 0; i < positions.count; i += step) {
        const xyz = [positions.getX(i), positions.getY(i), positions.getZ(i)];
        if (!xyz.every(Number.isFinite)) continue;
        p.push(...xyz);
        const rgb = colors
          ? [colors.getX(i), colors.getY(i), colors.getZ(i)]
          : [0.22, 0.43, 0.32];
        c.push(
          ...rgb.map((value) =>
            Number.isFinite(value) ? THREE.MathUtils.clamp(value, 0, 1) : 0.5,
          ),
        );
      }
      if (!p.length) throw new Error("No finite point coordinates were found.");
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
      const originalPositions = geometry.getAttribute("position").clone();
      const frame = frameGeometry(geometry, config);
      geometry.computeBoundingBox();
      const pos = geometry.getAttribute("position");
      if (cloud) {
        scene.remove(cloud);
        cloud.geometry.dispose();
        cloud.material.dispose();
      }
      const material = new THREE.PointsMaterial({
        size: Number(byId("point-size").value),
        sizeAttenuation: false,
        vertexColors: true,
      });
      cloud = new THREE.Points(geometry, material);
      scene.add(cloud);
      sourcePositions = originalPositions;
      activeConfig = config;
      applyFrame(frame);
      clearCameras();
      byId("camera-file").disabled = false;
      reset();
      byId("scene-title").textContent = config.name;
      byId("scene-kind").textContent = config.demo
        ? "SYNTHETIC DEMO"
        : config.local
          ? "LOCAL PREVIEW"
          : "DGSFM RECONSTRUCTION";
      byId("point-count").textContent =
        `${pos.count.toLocaleString()} points${positions.count > pos.count ? ` · sampled from ${positions.count.toLocaleString()}` : ""}`;
      byId("scene-caption").textContent = config.caption || config.name;
      document
        .querySelectorAll("#scene-tabs button")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.scene === config.id)),
        );
      status("");
    } catch (error) {
      geometry?.dispose();
      throw error;
    } finally {
      input.dispose();
    }
  }
  function parsePLY(buffer) {
    const header = new TextDecoder().decode(buffer.slice(0, 65536));
    if (!/^ply\r?\n/.test(header) || !header.includes("end_header"))
      throw new Error("Please choose a valid PLY point cloud.");
    return loader.parse(buffer);
  }
  async function load(config, file) {
    const id = ++requestId;
    ++cameraRequest;
    byId("camera-file").disabled = true;
    abortController?.abort();
    abortController = new AbortController();
    status(`Loading ${config.name}…`);
    try {
      let geometry;
      if (config.demo) {
        const data = makeDemo(config.demo);
        geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.BufferAttribute(data.positions, 3),
        );
        // Convert demo display RGB to the linear colors expected by Three.js.
        const color = new THREE.Color();
        for (let i = 0; i < data.colors.length; i += 3) {
          color.setRGB(
            data.colors[i],
            data.colors[i + 1],
            data.colors[i + 2],
            THREE.SRGBColorSpace,
          );
          data.colors.set([color.r, color.g, color.b], i);
        }
        geometry.setAttribute(
          "color",
          new THREE.BufferAttribute(data.colors, 3),
        );
      } else {
        let buffer;
        if (file) {
          if (file.size > MAX_BYTES)
            throw new Error(
              "Please use a PLY under 100 MB. Downsample larger clouds before loading.",
            );
          buffer = await file.arrayBuffer();
        } else {
          buffer = await fetchBytes(
            config.src,
            MAX_BYTES,
            abortController.signal,
          );
        }
        if (id !== requestId) return;
        geometry = parsePLY(buffer);
      }
      if (id !== requestId) {
        geometry.dispose();
        return;
      }
      showGeometry(geometry, config);
      if (config.demo) showCameras(demoCameras());
      else if (config.cameras) await loadCameras(config.cameras);
    } catch (error) {
      if (id === requestId && error.name !== "AbortError")
        status(error.message || "Could not load this point cloud.");
    } finally {
      if (id === requestId) byId("camera-file").disabled = !cloud;
    }
  }
  for (const config of scenes) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = config.name;
    button.dataset.scene = config.id;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => load(config));
    byId("scene-tabs").append(button);
  }
  byId("point-file").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file)
      load(
        {
          name: file.name,
          local: true,
          caption:
            "Local point-cloud preview. This file has not been uploaded.",
        },
        file,
      );
    event.target.value = "";
  });
  byId("reset").addEventListener("click", reset);
  byId("show-cameras").addEventListener("change", (event) => {
    if (cones) cones.visible = event.target.checked;
  });
  byId("camera-size").addEventListener("input", () => {
    if (cameraData.length) showCameras(cameraData);
  });
  byId("camera-file").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file && cloud) loadCameras(null, file);
    event.target.value = "";
  });
  byId("point-size").addEventListener("input", (event) => {
    if (cloud) cloud.material.size = Number(event.target.value);
  });
  byId("rotate").addEventListener("click", () => {
    controls.autoRotate = !controls.autoRotate;
    byId("rotate").setAttribute("aria-pressed", String(controls.autoRotate));
  });
  byId("fullscreen").hidden = !document.fullscreenEnabled;
  byId("fullscreen").addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await byId("viewer-shell").requestFullscreen();
    } catch {
      status("Fullscreen is unavailable in this browser.");
    }
  });
  document.addEventListener("fullscreenchange", () =>
    byId("fullscreen").setAttribute(
      "aria-label",
      document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen",
    ),
  );
  renderer.domElement.addEventListener("keydown", (event) => {
    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    switch (event.key) {
      case "ArrowLeft":
        spherical.theta -= 0.1;
        break;
      case "ArrowRight":
        spherical.theta += 0.1;
        break;
      case "ArrowUp":
        spherical.phi -= 0.1;
        break;
      case "ArrowDown":
        spherical.phi += 0.1;
        break;
      case "+":
      case "=":
        spherical.radius *= 0.9;
        break;
      case "-":
        spherical.radius *= 1.1;
        break;
      case "r":
      case "R":
        reset();
        event.preventDefault();
        return;
      default:
        return;
    }
    event.preventDefault();
    spherical.makeSafe();
    spherical.radius = THREE.MathUtils.clamp(
      spherical.radius,
      controls.minDistance,
      controls.maxDistance,
    );
    camera.position
      .copy(controls.target)
      .add(new THREE.Vector3().setFromSpherical(spherical));
    controls.update();
  });
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    status(
      "The graphics context was interrupted. Reload the page to restore the viewer.",
    );
  });
  reset();
  if (scenes.length) await load(scenes[0]);
  else status("Open a local .ply file to explore a reconstruction.");
}
