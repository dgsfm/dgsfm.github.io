import * as THREE from 'three';

export function validateCameras(data) {
  const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
  if (data?.version !== 1 || !Array.isArray(data.cameras) || data.cameras.length > 20000) {
    throw new Error('Expected a version 1 camera JSON with at most 20,000 cameras.');
  }
  for (const camera of data.cameras) {
    if (!vector(camera.position) || !Array.isArray(camera.corners) || camera.corners.length !== 4 ||
        !camera.corners.every(ray => vector(ray) && Math.hypot(...ray) > 0)) {
      throw new Error('Invalid camera center or corner rays in the camera JSON.');
    }
  }
  return data.cameras;
}

// Keep centers and directions separate: resizing a cone must not move its camera.
export function cameraLinePositions(cameras, worldTransform, orientation, depth) {
  const vertices = [];
  for (const camera of cameras) {
    const center = new THREE.Vector3(...camera.position).applyMatrix4(worldTransform);
    const corners = camera.corners.map(ray => new THREE.Vector3(...ray).applyMatrix3(orientation).multiplyScalar(depth).add(center));
    for (let i = 0; i < 4; i++) {
      vertices.push(...center.toArray(), ...corners[i].toArray());
      vertices.push(...corners[i].toArray(), ...corners[(i + 1) % 4].toArray());
    }
  }
  const result = new Float32Array(vertices);
  if (!result.every(Number.isFinite)) throw new Error('Camera coordinates exceed the display range.');
  return result;
}

export function demoCameras() {
  const cameras = [];
  for (let i = 0; i < 12; i++) {
    const angle = .12 * Math.PI + i / 11 * .76 * Math.PI;
    const center = new THREE.Vector3(Math.cos(angle) * 4.3, 1.4 + .2 * Math.sin(i), Math.sin(angle) * 4.7);
    const forward = new THREE.Vector3(0, .9, -.8).sub(center).normalize();
    const right = forward.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    const down = forward.clone().cross(right).normalize();
    cameras.push({ position: center.toArray(), corners: [[-.65,-.43],[.65,-.43],[.65,.43],[-.65,.43]].map(([x,y]) => forward.clone().addScaledVector(right,x).addScaledVector(down,y).toArray()) });
  }
  return cameras;
}
