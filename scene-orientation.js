import * as THREE from 'three';

// Corner order: top-left, top-right, bottom-right, bottom-left. Subtracting
// bottom rays from top rays cancels the principal point and camera forward.
export function estimateCameraUp(cameras) {
  const directions = [];
  for (const camera of cameras) {
    const [tl, tr, br, bl] = camera.corners;
    const up = new THREE.Vector3(...tl).add(new THREE.Vector3(...tr))
      .sub(new THREE.Vector3(...br)).sub(new THREE.Vector3(...bl));
    if (Number.isFinite(up.lengthSq()) && up.lengthSq() > 1e-12) directions.push(up.normalize());
  }
  if (!directions.length) return null;
  // Find a dominant signed direction, rejecting portrait/rolled/outlier views.
  // Bound the candidate count so large camera collections remain inexpensive.
  let best, bestScore = -1;
  const count = Math.min(64, directions.length);
  for (let i = 0; i < count; i++) {
    const candidate = directions[Math.floor(i * directions.length / count)];
    const score = directions.reduce((sum, direction) => sum + Math.max(0, candidate.dot(direction) - .5), 0);
    if (score > bestScore) { best = candidate; bestScore = score; }
  }
  let inliers = directions.filter(direction => best.dot(direction) > .5);
  if (inliers.length <= directions.length / 2) return null;
  let up = new THREE.Vector3();
  for (let iteration = 0; iteration < 3; iteration++) {
    up.set(0, 0, 0);
    inliers.forEach(direction => up.add(direction));
    up.normalize();
    inliers = directions.filter(direction => up.dot(direction) > .5);
  }
  if (inliers.length <= directions.length / 2) return null;
  up.set(0, 0, 0);
  inliers.forEach(direction => up.add(direction));
  return { up: up.normalize(), used: inliers.length, total: cameras.length };
}

export function sceneOrientation(config, cameras = []) {
  const alignment = config.alignment ?? (config.demo ? 'manual' : 'cameras');
  if (!['manual', 'cameras'].includes(alignment)) throw new Error('Scene alignment must be "cameras" or "manual".');
  const estimate = alignment === 'cameras' ? estimateCameraUp(cameras) : null;
  if (estimate) {
    const quaternion = new THREE.Quaternion().setFromUnitVectors(estimate.up, new THREE.Vector3(0, 1, 0));
    return {
      matrix: new THREE.Matrix4().makeRotationFromQuaternion(quaternion),
      description: `Aligned to camera up (${estimate.used}/${estimate.total} views).`,
    };
  }
  const axes = { x: [1,0,0], y: [0,1,0], z: [0,0,1], '-x': [-1,0,0], '-y': [0,-1,0], '-z': [0,0,-1] };
  const value = Array.isArray(config.up) ? config.up : axes[config.up ?? 'y'];
  if (!value || value.length !== 3 || !value.every(Number.isFinite) || Math.hypot(...value) < 1e-12) {
    throw new Error('Scene up must be an axis (x, y, z, -x, -y, -z) or a nonzero XYZ vector.');
  }
  const matrix = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...value).normalize(), new THREE.Vector3(0, 1, 0)));
  if (config.rotation) {
    if (!Array.isArray(config.rotation) || config.rotation.length !== 3 || !config.rotation.every(Number.isFinite)) {
      throw new Error('Scene rotation must contain three finite angles in radians.');
    }
    matrix.premultiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...config.rotation)));
  }
  return {
    matrix,
    description: alignment === 'manual' ? 'Using manual scene orientation.' : cameras.length
      ? 'Camera up directions disagree; using the fallback orientation.'
      : 'Using fallback orientation until camera poses are available.',
  };
}
