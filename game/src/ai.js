// The AI driver: each rival steers toward a point a little way ahead on the
// centreline, brakes for corners it can see coming, and wobbles a touch so
// no two rivals drive the same line.

import { CENTRELINE, SAMPLE_COUNT } from './track.js';
import { angleDifference, clamp, jitter } from './random.js';

// How far ahead (in samples) the driver aims, growing with speed.
function lookAheadDistance(speed) {
  return Math.round(9 + Math.abs(speed) * 0.045);
}

// The speed a corner ahead allows: a gentle bend can be taken flat, a
// hairpin needs the brakes. `turnAhead` is the tangent change over the next
// stretch of road.
function cornerSpeedLimit(turnAhead, bravery) {
  const sharpness = Math.abs(turnAhead);
  if (sharpness < 0.12) return Infinity;
  if (sharpness < 0.3) return 165 * bravery;
  if (sharpness < 0.55) return 125 * bravery;
  return 95 * bravery;
}

export function driveAi(car, dt, rand, time) {
  void dt;
  void time;
  const targetIndex = (car.sampleIndex + lookAheadDistance(car.speed)) % SAMPLE_COUNT;
  const target = CENTRELINE[targetIndex];
  const desiredAngle = Math.atan2(target.y - car.y, target.x - car.x);
  let steerError = angleDifference(car.angle, desiredAngle);
  // A touch of human wobble, different for every rival.
  steerError += jitter(rand, car.def.wobble ?? 0.05) * 0.4;
  const steer = clamp(steerError * 2.4, -1, 1);

  // Look further ahead for the corner after this one and lift off early.
  const farIndex = (car.sampleIndex + lookAheadDistance(car.speed) + 26) % SAMPLE_COUNT;
  const limit = cornerSpeedLimit(CENTRELINE[farIndex].turnAhead, car.def.bravery ?? 0.92);
  let throttle = 1;
  let brake = 0;
  if (Math.abs(car.speed) > limit) {
    throttle = 0;
    brake = 0.85;
  } else if (Math.abs(car.speed) > limit * 0.88) {
    throttle = 0.35;
  }

  // If the car is stuck facing the wrong way (spun on the grass), reverse
  // out of it instead of driving deeper into trouble.
  const trackAngle = CENTRELINE[car.sampleIndex].angle;
  if (Math.abs(angleDifference(car.angle, trackAngle)) > 2.2 && Math.abs(car.speed) < 60) {
    throttle = 0;
    brake = 1;
  }
  return { steer, throttle, brake };
}
