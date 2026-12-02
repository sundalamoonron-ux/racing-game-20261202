// Bootstrap: wires the canvas, the input, the sound and the race together,
// runs the frame loop, and handles the menu keys and clicks. Screenshot
// modes (?shot=menu|countdown|race|finish, with &seed=N) set the race up so
// a real render can be captured without playing by hand.

import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { Race } from './race.js';
import { drawFrame, MENU_LAYOUT } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const sound = new SoundEngine();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '7');

const race = new Race(seed);

// Fit the 1280x720 canvas into the window while keeping its aspect ratio.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / WORLD_WIDTH, window.innerHeight / WORLD_HEIGHT);
  canvas.style.width = `${Math.floor(WORLD_WIDTH * scale)}px`;
  canvas.style.height = `${Math.floor(WORLD_HEIGHT * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

let enterHeld = false;

// Menu keys and clicks: arrows pick a car, Enter or the START button starts.
function handleMenu(dt) {
  void dt;
  const click = input.consumeClick();
  if (click) {
    sound.unlock();
    for (const card of MENU_LAYOUT.carCards) {
      if (pointInRect(click.x, click.y, card)) race.selectedCar = card.index;
    }
    if (pointInRect(click.x, click.y, MENU_LAYOUT.startButton)) {
      race.startRace();
      return;
    }
  }
  if (input.held('ArrowLeft') && !enterHeld) {
    race.selectedCar = (race.selectedCar + 2) % 3;
    enterHeld = true;
  } else if (input.held('ArrowRight') && !enterHeld) {
    race.selectedCar = (race.selectedCar + 1) % 3;
    enterHeld = true;
  } else if (!input.held('ArrowLeft', 'ArrowRight')) {
    enterHeld = false;
  }
  if (input.wasPressed('Enter', ' ')) {
    sound.unlock();
    race.startRace();
  }
}

// In-race keys: R restarts, M mutes, Enter (after finishing) goes to menu.
// All three are taps, so they read wasPressed, not the held level.
function handleRaceKeys() {
  if (input.wasPressed('r', 'R')) race.startRace();
  if (input.wasPressed('m', 'M')) sound.toggleMute();
  if (race.state === 'finished' && input.wasPressed('Enter')) {
    race.state = 'menu';
  }
}

function announceStatus() {
  if (!race.player || race.state === 'menu') {
    statusEl.textContent = 'Ember Ridge Grand Prix. Pick a car and press Enter to start the race.';
    return;
  }
  const p = race.player;
  statusEl.textContent = `Lap ${p.lap} of 3. Speed ${p.speedKmh()} kilometres per hour. Race time ${race.raceTime.toFixed(1)} seconds.`;
}

let lastTime = performance.now();
let statusTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  if (race.state === 'menu') {
    handleMenu(dt);
  } else {
    handleRaceKeys();
    if (input.held('ArrowUp', 'w', 'ArrowDown', 's', 'ArrowLeft', 'a', 'ArrowRight', 'd')) sound.unlock();
    race.update(dt, input, sound);
  }
  if (race.player && race.state !== 'menu') {
    sound.update(race.player.speedKmh(), race.player.drifting, race.player.scrape > 0.5, race.state === 'racing');
  }
  drawFrame(ctx, race);
  input.endFrame();
  statusTimer += dt;
  if (statusTimer > 1) {
    statusTimer = 0;
    announceStatus();
  }
  requestAnimationFrame(frame);
}

// Screenshot set-ups: real renders of the game, staged by fast-forwarding
// the actual simulation instead of posing anything by hand.
function applyShotMode() {
  if (!shot) return;
  if (shot === 'menu') {
    race.selectedCar = 1;
    return;
  }
  if (shot === 'countdown') {
    race.startRace();
    return;
  }
  if (shot === 'race') {
    race.selectedCar = 0;
    race.startRace();
    race.fastForward(34, input);
    return;
  }
  if (shot === 'finish') {
    race.selectedCar = 0;
    race.startRace();
    race.fastForward(240, input);
  }
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Exposed for play-testing and screenshot verification: the harness reads
// window.__race to confirm the game is really running, not just painted.
window.__race = race;
window.__sound = sound;

applyShotMode();
requestAnimationFrame(frame);
