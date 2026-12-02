// The race itself: menu, countdown, racing and results, plus timing, race
// positions, skid marks and particles. It owns the cars and advances them;
// render.js only draws what this module reports.

import { PLAYER_CARS, RIVAL_DEFS, TOTAL_LAPS, RACE_SEED } from './config.js';
import { Car } from './car.js';
import { driveAi } from './ai.js';
import { mulberry32 } from './random.js';

export const COUNTDOWN_SECONDS = 3;

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

// Where a car sits in the field, from its lap progress (finished cars keep
// their finish order).
export function racePositions(cars) {
  const order = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  const pos = new Map();
  order.forEach((car, i) => pos.set(car, i + 1));
  return { order, pos };
}

export class Race {
  constructor(seed = RACE_SEED) {
    this.rand = mulberry32(seed);
    this.state = 'menu';
    this.selectedCar = 0;
    this.raceTime = 0;
    this.countdown = 0;
    this.countdownShown = COUNTDOWN_SECONDS;
    this.cars = [];
    this.player = null;
    this.skidMarks = [];
    this.particles = [];
    this.shake = 0;
    this.flashMessage = null;
    this.flashUntil = 0;
    this.finalLapAnnounced = false;
    this.finishAnnounced = false;
    this.results = null;
    this.resultsFinal = false;
    this.resultsFinal = false;
    this.autopilot = false;
    this._lastWholeSecond = COUNTDOWN_SECONDS;
  }

  buildField() {
    this.rand = mulberry32(RACE_SEED + this.selectedCar * 7919 + Math.floor(Math.random() * 1000));
    const playerDef = PLAYER_CARS[this.selectedCar];
    this.cars = [];
    this.player = new Car(playerDef, 0, 0);
    this.player.isPlayer = true;
    this.cars.push(this.player);
    RIVAL_DEFS.forEach((def) => {
      const rival = new Car(def, 0, 0);
      this.cars.push(rival);
    });
    // Grid order: player last, so the start is a chase, not a cruise.
    const gridOrder = [this.cars[1], this.cars[2], this.cars[3], this.player];
    gridOrder.forEach((car, slot) => car.placeOnGrid(slot));
    this.skidMarks = [];
    this.particles = [];
  }

  startRace() {
    this.buildField();
    this.raceTime = 0;
    this.countdown = COUNTDOWN_SECONDS;
    this.countdownShown = COUNTDOWN_SECONDS;
    this._lastWholeSecond = COUNTDOWN_SECONDS;
    this.state = 'countdown';
    this.finalLapAnnounced = false;
    this.finishAnnounced = false;
    this.results = null;
    this.resultsFinal = false;
    this.cars.forEach((car) => {
      car.lapStartTime = 0;
      car.raceTime = 0;
    });
  }

  // Advance the simulation by dt seconds. `input` is the player's driving
  // state; `sound` gets countdown beeps and the fanfare. Returns nothing —
  // callers read state, positions and times from this object.
  update(dt, input, sound) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown);
      if (whole !== this._lastWholeSecond && whole > 0) {
        this._lastWholeSecond = whole;
        this.countdownShown = whole;
        sound.countdownTick(false);
      }
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.countdownShown = 0;
        sound.countdownTick(true);
        this.showFlash('GO!', 1.0);
      }
      return;
    }
    if (this.state !== 'racing' && this.state !== 'finished') return;

    if (this.state === 'racing') this.raceTime += dt;
    const driving = input ? input.driving() : { steer: 0, throttle: 0, brake: 0 };
    for (const car of this.cars) {
      car.raceTime = this.raceTime;
      if (car.isPlayer && !this.autopilot) {
        const locked = this.state !== 'racing';
        car.update(dt, locked ? 0 : driving.steer, locked ? 0 : driving.throttle, locked ? 0 : driving.brake);
      } else {
        const cmd = driveAi(car, dt, this.rand, this.raceTime);
        car.update(dt, cmd.steer, cmd.throttle, cmd.brake);
      }
      this.spawnCarEffects(car, dt);
    }
    this.updateParticles(dt);
    this.updateSkidMarks(dt);
    this.shake = Math.max(0, this.shake - dt * 14);

    const player = this.player;
    if (player.lap === TOTAL_LAPS && !this.finalLapAnnounced && !player.finished) {
      this.finalLapAnnounced = true;
      this.showFlash('FINAL LAP!', 1.6);
    }
    if (player.offTrack && Math.abs(player.speed) > 60) {
      this.shake = Math.max(this.shake, 3);
    }
    if (player.finished && !this.finishAnnounced) {
      this.finishAnnounced = true;
      sound.finishFanfare();
      this.buildResults();
      this.state = 'finished';
      this.showFlash('FINISH!', 2.0);
    }
    // Once the whole field has crossed the line, freeze the final table.
    if (this.state === 'finished' && !this.resultsFinal && this.cars.every((c) => c.finished)) {
      this.resultsFinal = true;
      this.buildResults();
    }
  }

  // Skid marks while drifting, dust on the grass, sparks on the wall.
  spawnCarEffects(car, dt) {
    if (car.drifting && Math.abs(car.speed) > 120) {
      this.addSkidMark(car);
    }
    if (car.offTrack && Math.abs(car.speed) > 80 && this.rand() < 0.6) {
      this.particles.push({
        x: car.x, y: car.y, vx: (this.rand() - 0.5) * 40, vy: (this.rand() - 0.5) * 40,
        life: 0.5, maxLife: 0.5, size: 5 + this.rand() * 5, kind: 'dust',
      });
    }
    if (car.scrape > 0.5 && this.rand() < 0.7) {
      this.particles.push({
        x: car.x, y: car.y, vx: (this.rand() - 0.5) * 160, vy: (this.rand() - 0.5) * 160,
        life: 0.3, maxLife: 0.3, size: 2 + this.rand() * 2, kind: 'spark',
      });
    }
    void dt;
  }

  addSkidMark(car) {
    const bx = Math.cos(car.angle + Math.PI / 2);
    const by = Math.sin(car.angle + Math.PI / 2);
    for (const side of [-9, 9]) {
      this.skidMarks.push({
        x: car.x + bx * side, y: car.y + by * side,
        angle: car.angle, life: 5, maxLife: 5,
      });
    }
    if (this.skidMarks.length > 500) this.skidMarks.splice(0, this.skidMarks.length - 500);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  updateSkidMarks(dt) {
    for (const m of this.skidMarks) m.life -= dt;
    this.skidMarks = this.skidMarks.filter((m) => m.life > 0);
  }

  showFlash(text, seconds) {
    this.flashMessage = text;
    this.flashUntil = this.raceTime + seconds;
  }

  buildResults() {
    const { order } = racePositions(this.cars);
    this.results = order.map((car, i) => ({
      position: i + 1,
      name: car.isPlayer ? `You (${car.def.name})` : car.name,
      color: car.color,
      time: car.finishTime ?? car.raceTime,
      bestLap: car.bestLapTime,
      finished: car.finished,
    }));
  }

  // Run the physics forward without drawing, so a screenshot mode can open
  // on a race already in progress (or already finished) instead of an empty
  // starting grid. The player runs on autopilot during the fast-forward so
  // the field is genuinely racing, not parked. Caps the steps so it never
  // hangs.
  fastForward(seconds, input) {
    const step = 1 / 60;
    const steps = Math.min(Math.round(seconds / step), 60 * 240);
    const silent = { countdownTick() {}, finishFanfare() {} };
    this.autopilot = true;
    for (let i = 0; i < steps; i++) {
      if (this.state === 'countdown') {
        this.countdown = 0;
        this.state = 'racing';
        this.countdownShown = 0;
      }
      this.update(step, input, silent);
      if (this.state === 'finished' && this.cars.every((c) => c.finished)) break;
    }
    this.autopilot = false;
  }
}
