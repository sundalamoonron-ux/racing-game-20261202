// One car on the circuit: position, heading, speed and lap state, plus the
// arcade physics that move it — acceleration, braking, steering that bites
// harder the slower you go, grass that drags, and a wall that scrapes.

import { PHYSICS, TRACK_HALF_WIDTH, TOTAL_LAPS } from './config.js';
import { CENTRELINE, SAMPLE_COUNT, nearestCentrelineSample } from './track.js';
import { clamp } from './random.js';

export class Car {
  constructor(def, startSample, lateralOffset) {
    this.def = def;
    this.name = def.name;
    this.color = def.color;
    this.dark = def.dark;
    this.number = def.number;
    this.topSpeed = def.topSpeed;
    this.accel = def.accel;
    this.grip = def.grip;
    this.isPlayer = false;
    this.finished = false;
    this.finishTime = null;
    this.lap = 1;
    this.lapStartTime = 0;
    this.lastLapTime = null;
    this.bestLapTime = null;
    this.checkpoints = [false, false, false];
    this.sampleIndex = startSample;
    this.prevSampleIndex = startSample;
    this.progress = 0;
    this.offTrack = false;
    this.drifting = false;
    this.scrape = 0;
    this.speed = 0;
    this.raceTime = 0;
    const s = CENTRELINE[startSample];
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    this.x = s.x + nx * lateralOffset;
    this.y = s.y + ny * lateralOffset;
    this.angle = s.angle;
  }

  // Place the car on the starting grid, behind the line, facing down the
  // straight. Grid slots stagger two abreast.
  placeOnGrid(slot) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const startSample = (SAMPLE_COUNT - 14 - row * 7 + SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = CENTRELINE[startSample];
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    this.x = s.x + nx * side * 20;
    this.y = s.y + ny * side * 20;
    this.angle = s.angle;
    this.sampleIndex = startSample;
    this.prevSampleIndex = startSample;
    this.speed = 0;
  }

  // One physics step. `steer` is -1..1, `throttle` 0..1, `brake` 0..1.
  update(dt, steer, throttle, brake) {
    if (this.finished) {
      // A finished car coasts to a gentle stop past the line.
      throttle = 0;
      brake = this.speed > 40 ? 0.6 : 0;
      steer = 0;
    }
    const track = nearestCentrelineSample(this.x, this.y, this.sampleIndex);
    this.sampleIndex = track.index;
    this.offTrack = track.distance > TRACK_HALF_WIDTH;
    const topSpeed = this.offTrack
      ? Math.min(this.topSpeed, PHYSICS.grassTopSpeed)
      : this.topSpeed;

    // Longitudinal forces.
    if (throttle > 0) this.speed += this.accel * throttle * dt;
    if (brake > 0) {
      if (this.speed > 5) this.speed -= PHYSICS.brakeForce * brake * dt;
      else this.speed -= this.accel * 0.55 * brake * dt; // reverse
    }
    const drag = this.offTrack ? PHYSICS.grassDragPerSecond : PHYSICS.dragPerSecond;
    this.speed -= this.speed * drag * dt;
    this.speed = clamp(this.speed, -PHYSICS.reverseTopSpeed, topSpeed);

    // Steering: full lock only bites at low speed; at full speed the car
    // turns lazily, so corners reward braking early.
    const speedFactor = clamp(Math.abs(this.speed) / 130, 0, 1);
    let steerRate = this.grip * (1.15 - 0.55 * speedFactor);
    this.drifting = Math.abs(steer) > 0.75 && Math.abs(this.speed) > PHYSICS.driftSpeedThreshold;
    if (this.drifting) {
      steerRate *= PHYSICS.driftGripLoss;
      this.speed -= this.speed * 0.12 * dt;
    }
    this.angle += steer * steerRate * (this.speed >= 0 ? 1 : -1) * speedFactor * dt;

    this.x += Math.cos(this.angle) * this.speed * dt;
    this.y += Math.sin(this.angle) * this.speed * dt;

    this.collideWithTrackEdge(track);
    this.updateLapProgress();
  }

  // The wall: the road's edge is a soft barrier. Push the car back onto the
  // asphalt, scrub speed and remember the scrape for sparks and sound.
  collideWithTrackEdge(track) {
    const limit = TRACK_HALF_WIDTH + 10;
    if (track.distance <= limit) {
      this.scrape = Math.max(0, this.scrape - 0.08);
      return;
    }
    const s = CENTRELINE[track.index];
    const dx = this.x - s.x;
    const dy = this.y - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dx / len;
    const ny = dy / len;
    this.x = s.x + nx * limit;
    this.y = s.y + ny * limit;
    // Kill the outward part of the velocity and keep the along-track part.
    const outward = Math.cos(this.angle) * nx + Math.sin(this.angle) * ny;
    if (outward > 0) {
      const keep = 1 - outward * 0.7;
      this.speed *= Math.max(0.35, keep);
    }
    this.scrape = 1;
  }

  // Laps and checkpoints. A lap only counts after the car has passed the
  // quarter, half and three-quarter marks, so cutting the hairpin cannot
  // fake a lap. Crossing the line the wrong way never counts.
  updateLapProgress() {
    const prev = this.prevSampleIndex;
    const cur = this.sampleIndex;
    const crossed = (mark) => prev < mark && cur >= mark;
    if (crossed(SAMPLE_COUNT * 0.25)) this.checkpoints[0] = true;
    if (crossed(SAMPLE_COUNT * 0.5)) this.checkpoints[1] = true;
    if (crossed(SAMPLE_COUNT * 0.75)) this.checkpoints[2] = true;
    const wrapped = prev > SAMPLE_COUNT * 0.85 && cur < SAMPLE_COUNT * 0.15;
    if (wrapped && this.checkpoints.every(Boolean)) {
      this.checkpoints = [false, false, false];
      this.completeLap();
    }
    this.prevSampleIndex = cur;
    this.progress = (this.lap - 1) + cur / SAMPLE_COUNT;
  }

  completeLap() {
    const now = this.raceTime;
    const lapTime = now - this.lapStartTime;
    this.lastLapTime = lapTime;
    if (this.bestLapTime === null || lapTime < this.bestLapTime) this.bestLapTime = lapTime;
    this.lapStartTime = now;
    if (this.lap >= TOTAL_LAPS) {
      this.lap = TOTAL_LAPS;
      this.finished = true;
      this.finishTime = now;
    } else {
      this.lap += 1;
    }
  }

  // Speed in km/h for the HUD: at this scale 1 px/s reads as 1 km/h, so a
  // 210 px/s top speed shows as a believable 210 km/h.
  speedKmh() {
    return Math.round(Math.abs(this.speed) * 1.0);
  }
}
