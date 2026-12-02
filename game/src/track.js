// The Ember Ridge circuit: a closed Catmull-Rom spline through the control
// points, sampled into a dense centreline. Everything about laps, progress
// and staying on the road is answered from these samples.

import { TRACK_CONTROL_POINTS, TRACK_HALF_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 26;

// One Catmull-Rom point on the segment p1 -> p2, with p0 and p3 as neighbours.
function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Sample the whole closed loop. Sample 0 is the start/finish line, on the
// long bottom straight, and the samples run counter-clockwise.
function sampleCentreline() {
  const pts = TRACK_CONTROL_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      samples.push(catmullRomPoint(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  // Tangent angle at every sample, from its neighbours — first pass, so the
  // curvature look-ahead in the second pass reads finished angles.
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length];
    const next = samples[(i + 1) % samples.length];
    samples[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
  }
  // Local curvature: how much the tangent turns over the next 12 samples.
  for (let i = 0; i < samples.length; i++) {
    const ahead = samples[(i + 12) % samples.length];
    let turn = ahead.angle - samples[i].angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    samples[i].turnAhead = turn;
  }
  return samples;
}

export const CENTRELINE = sampleCentreline();
export const SAMPLE_COUNT = CENTRELINE.length;

// Distance from a world point to the centreline, with the nearest sample's
// index. The search starts from `hintIndex` (the caller's last answer) and
// scans a window around it, falling back to a full scan if the point is far
// from the hint — cheap for cars that move a few pixels a frame.
export function nearestCentrelineSample(x, y, hintIndex) {
  const count = SAMPLE_COUNT;
  let bestIndex = hintIndex | 0;
  let bestDistSq = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k++) {
      const i = ((k % count) + count) % count;
      const s = CENTRELINE[i];
      const dx = s.x - x;
      const dy = s.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestDistSq) {
        bestDistSq = d;
        bestIndex = i;
      }
    }
  };
  scan(hintIndex - 48, hintIndex + 48);
  // If the nearest point in the window is still far away (a teleport, a
  // fresh spawn), scan the whole loop once.
  if (bestDistSq > 120 * 120) {
    scan(0, count - 1);
  }
  return { index: bestIndex, distance: Math.sqrt(bestDistSq) };
}

// True when the world point is on the asphalt (inside the half width).
export function isOnTrack(x, y, hintIndex) {
  return nearestCentrelineSample(x, y, hintIndex).distance <= TRACK_HALF_WIDTH;
}

// How far along the loop a sample index is, as a fraction 0..1.
export function progressOf(index) {
  return index / SAMPLE_COUNT;
}

// The start/finish line: sample 0's position and its tangent, so the
// checkered line can be drawn across the road there.
export function startLine() {
  const s = CENTRELINE[0];
  return { x: s.x, y: s.y, angle: s.angle };
}
