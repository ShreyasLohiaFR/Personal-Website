// Camera locations are in world units; the single corridor runs along negative Z.
export const STATION_SPACING = 18;
export const poses = [
  { camera: [-1.4, 3.2, 9.8], target: [.0, 2.35, -.7] },
  { camera: [-2.1, 4.65, -9.3], target: [.12, 1.55, -18.9] },
  { camera: [-1.8, 5.2, -27.1], target: [.25, 1.55, -36.8] },
  { camera: [1.45, 3.2, -44.4], target: [0, 2.15, -54.8] },
  { camera: [-1.2, 3.6, -63.1], target: [.1, 1.85, -72.8] },
  { camera: [-1.8, 3.2, -81], target: [-.3, 2.1, -91] }
];

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const mix = (a, b, t) => a + (b - a) * t;

export function chapterProgress(scroll, starts) {
  if (!starts.length || scroll <= starts[0]) return 0;
  for (let i = 1; i < starts.length; i++) {
    if (scroll < starts[i]) {
      const fraction = (scroll - starts[i - 1]) / Math.max(starts[i] - starts[i - 1], 1);
      return i - 1 + clamp(fraction, 0, 1);
    }
  }
  return starts.length - 1;
}

export function cameraAt(progress, mobile = false) {
  const index = clamp(progress, 0, poses.length - 1);
  const from = poses[Math.floor(index)];
  const to = poses[Math.min(poses.length - 1, Math.floor(index) + 1)];
  const fraction = index % 1;
  // Hold each composition at the chapter, then smoothly accelerate between stations.
  const holds = [.32,.38,.44,.36,.28];
  const start = mobile ? .55 : (holds[Math.floor(index)] ?? .32);
  const u = clamp((fraction - start) / (1 - start), 0, 1);
  const t = u * u * u * (u * (u * 6 - 15) + 10);
  const camera = from.camera.map((value, i) => mix(value, to.camera[i], t));
  const target = from.target.map((value, i) => mix(value, to.target[i], t));
  if (mobile) {
    const centers = [2.65, 2.65, 2.65, -2.65, 2.65, 2.65];
    const a = Math.floor(index);
    target[0] = mix(centers[a], centers[Math.min(a + 1, centers.length - 1)], t);
    camera[0] = target[0] - .5;
    camera[1] = 3.8;
    camera[2] += .45;
    target[1] = 1.9;
  }
  return {camera, target};
}
