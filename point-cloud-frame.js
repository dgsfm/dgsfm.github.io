import * as THREE from 'three';

// Use central bounds for framing so isolated SfM points do not move the orbit
// pivot away from the reconstruction. This does not remove any vertices.
export function pointCloudFrame(positions) {
  if (!positions.count) throw new Error('Cannot frame an empty point cloud.');
  const min = [], max = [];
  const trim = positions.count >= 50 ? .02 : 0;
  for (let axis = 0; axis < 3; axis++) {
    const values = new Float64Array(positions.count);
    for (let i = 0; i < positions.count; i++) values[i] = positions.getComponent(i, axis);
    values.sort();
    const quantile = fraction => {
      const index = (values.length - 1) * fraction;
      const lower = Math.floor(index), upper = Math.ceil(index);
      return values[lower] + (values[upper] - values[lower]) * (index - lower);
    };
    min.push(quantile(trim)); max.push(quantile(1 - trim));
  }
  const bounds = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  let extent = Math.max(size.x, size.y, size.z);
  // Coincident central points can hide a nonzero extent. Fall back to full bounds.
  if (extent === 0) {
    bounds.setFromBufferAttribute(positions);
    bounds.getCenter(center); bounds.getSize(size);
    extent = Math.max(size.x, size.y, size.z);
  }
  if (!Number.isFinite(extent)) throw new Error('The point cloud has an invalid coordinate range.');
  const scale = 8 / (extent || 1);
  return { center, scale, radius: Math.max(size.length() * scale / 2, .5) };
}

export function fitOrbitDistance(radius, verticalFov, aspect) {
  const verticalHalfAngle = THREE.MathUtils.degToRad(verticalFov) / 2;
  const horizontalHalfAngle = Math.atan(Math.tan(verticalHalfAngle) * aspect);
  return radius * 1.1 / Math.sin(Math.min(verticalHalfAngle, horizontalHalfAngle));
}
