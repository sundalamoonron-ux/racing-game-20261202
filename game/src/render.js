// All drawing: the circuit, the scenery, the cars, the HUD, the menu and
// the results table. Nothing here changes game state; it only reads the
// race and paints a 1280x720 frame.

import { WORLD_WIDTH, WORLD_HEIGHT, TRACK_HALF_WIDTH, TOTAL_LAPS, PLAYER_CARS, PALETTE, RACE_SEED } from './config.js';
import { CENTRELINE, SAMPLE_COUNT, startLine } from './track.js';
import { formatTime, racePositions } from './race.js';
import { mulberry32 } from './random.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Menu hit areas, shared with main.js so clicks land where the buttons are.
export const MENU_LAYOUT = {
  carCards: PLAYER_CARS.map((car, i) => ({ x: 290 + i * 240, y: 330, w: 200, h: 150, index: i })),
  startButton: { x: 490, y: 520, w: 300, h: 64 },
};

// Scenery, placed once from a fixed seed so every load looks the same:
// trees kept clear of the asphalt, a pond in the infield, a grandstand
// beside the start straight and tyre stacks guarding the hairpin.
function buildScenery() {
  const rand = mulberry32(RACE_SEED);
  const trees = [];
  let tries = 0;
  while (trees.length < 46 && tries < 900) {
    tries++;
    const x = 40 + rand() * (WORLD_WIDTH - 80);
    const y = 40 + rand() * (WORLD_HEIGHT - 80);
    let clear = true;
    for (let i = 0; i < SAMPLE_COUNT; i += 6) {
      const s = CENTRELINE[i];
      const dx = s.x - x;
      const dy = s.y - y;
      if (dx * dx + dy * dy < 105 * 105) { clear = false; break; }
    }
    if (clear) trees.push({ x, y, r: 9 + rand() * 9 });
  }
  return {
    trees,
    pond: { x: 640, y: 400, rx: 110, ry: 58 },
    tyreStacks: [
      { x: 646, y: 96 }, { x: 700, y: 96 }, { x: 592, y: 96 },
      { x: 1152, y: 330 }, { x: 1152, y: 380 },
    ],
  };
}
const SCENERY = buildScenery();

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGrass(ctx) {
  ctx.fillStyle = PALETTE.grassLight;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  // Mowing stripes across the whole field.
  ctx.fillStyle = PALETTE.grassStripe;
  for (let x = 0; x < WORLD_WIDTH; x += 160) {
    ctx.fillRect(x, 0, 80, WORLD_HEIGHT);
  }
  // The pond in the infield.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(SCENERY.pond.x, SCENERY.pond.y, SCENERY.pond.rx + 10, SCENERY.pond.ry + 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(SCENERY.pond.x, SCENERY.pond.y, SCENERY.pond.rx, SCENERY.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grandstand beside the start straight, clear of the asphalt.
  ctx.fillStyle = PALETTE.grandstand;
  ctx.fillRect(500, 668, 280, 34);
  ctx.fillStyle = PALETTE.grandstandRoof;
  ctx.fillRect(500, 668, 280, 10);
  ctx.fillStyle = '#e9edf2';
  for (let i = 0; i < 12; i++) ctx.fillRect(510 + i * 22, 682, 12, 12);
  // Trees.
  for (const t of SCENERY.trees) {
    ctx.fillStyle = PALETTE.treeDark;
    ctx.beginPath();
    ctx.arc(t.x + 3, t.y + 4, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tyre stacks guarding the hairpin and the fast sweeper.
  for (const stack of SCENERY.tyreStacks) {
    ctx.fillStyle = PALETTE.tire;
    ctx.beginPath();
    ctx.arc(stack.x, stack.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.tireRing;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function traceCentreline(ctx) {
  ctx.beginPath();
  ctx.moveTo(CENTRELINE[0].x, CENTRELINE[0].y);
  for (let i = 1; i < SAMPLE_COUNT; i++) ctx.lineTo(CENTRELINE[i].x, CENTRELINE[i].y);
  ctx.closePath();
}

function drawTrack(ctx) {
  // Asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  // Red/white curbs on the sharp corners, inside and outside the edge.
  for (let i = 0; i < SAMPLE_COUNT; i += 2) {
    const s = CENTRELINE[i];
    if (Math.abs(s.turnAhead) < 0.35) continue;
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    const side = s.turnAhead > 0 ? 1 : -1;
    const cx = s.x + nx * side * (TRACK_HALF_WIDTH - 2);
    const cy = s.y + ny * side * (TRACK_HALF_WIDTH - 2);
    ctx.fillStyle = Math.floor(i / 4) % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Edge lines and centre dashes.
  traceCentreline(ctx);
  ctx.strokeStyle = PALETTE.lineWhite;
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Start/finish: a checkered band across the road at sample 0.
  const line = startLine();
  const nx = Math.cos(line.angle + Math.PI / 2);
  const ny = Math.sin(line.angle + Math.PI / 2);
  const cell = 11.5;
  for (let row = -2; row < 2; row++) {
    for (let col = -4; col < 4; col++) {
      const px = line.x + Math.cos(line.angle) * row * cell + nx * col * cell;
      const py = line.y + Math.sin(line.angle) * row * cell + ny * col * cell;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#f5f2ea';
      ctx.fillRect(px - cell / 2, py - cell / 2, cell + 0.5, cell + 0.5);
    }
  }
}

function drawSkidMarks(ctx, marks) {
  ctx.strokeStyle = 'rgba(20, 20, 24, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.globalAlpha = Math.min(1, m.life / m.maxLife) * 0.8;
    ctx.beginPath();
    ctx.moveTo(m.x - Math.cos(m.angle) * 8, m.y - Math.sin(m.angle) * 8);
    ctx.lineTo(m.x + Math.cos(m.angle) * 8, m.y + Math.sin(m.angle) * 8);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 196, 66, ${a})`;
    } else {
      ctx.fillStyle = `rgba(214, 196, 160, ${a * 0.7})`;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One car: a soft shadow, a tapered body with a spoiler and cockpit, a
// white number roundel and headlights. Each car's silhouette is told apart
// by its colour and its number.
function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(1, 4, 21, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: nose tapers to the front.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(20, -7);
  ctx.lineTo(12, -10);
  ctx.lineTo(-14, -10);
  ctx.lineTo(-19, -7);
  ctx.lineTo(-19, 7);
  ctx.lineTo(-14, 10);
  ctx.lineTo(12, 10);
  ctx.lineTo(20, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Spoiler and cockpit.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-21, -11, 4, 22);
  ctx.fillStyle = '#1d2733';
  roundedRect(ctx, -4, -6, 12, 12, 4);
  ctx.fill();
  // Headlights.
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(17, -8, 3, 4);
  ctx.fillRect(17, 4, 3, 4);
  // Number roundel.
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath();
  ctx.arc(-1, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16181d';
  ctx.font = `700 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -1, 0.5);
  ctx.restore();
  // A small white ring marks the player's car at a glance.
  if (car.isPlayer) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHud(ctx, race) {
  const player = race.player;
  const { pos } = racePositions(race.cars);
  const position = pos.get(player);
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap and position.
  panel(ctx, 16, 14, 250, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 32, 48);
  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = position === 1 ? '#ffd166' : '#ffffff';
  ctx.fillText(`${position}${['', 'st', 'nd', 'rd'][position] || 'th'} / 4`, 190, 48);
  // Top-centre: race time and best lap.
  panel(ctx, 500, 14, 280, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(formatTime(race.raceTime), 640, 42);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#c9d2dc';
  ctx.fillText(`BEST LAP  ${formatTime(player.bestLapTime)}`, 640, 66);
  // Top-right: last lap time.
  panel(ctx, 1014, 14, 250, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('LAST LAP', 1139, 38);
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(formatTime(player.lastLapTime), 1139, 66);
  // Bottom-right: speedometer.
  const kmh = player.speedKmh();
  panel(ctx, 1064, 606, 200, 100);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), 1224, 662);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#c9d2dc';
  ctx.fillText('km/h', 1244, 662);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(1080, 678, 168, 8);
  ctx.fillStyle = kmh > 180 ? '#ef476f' : '#06d6a0';
  ctx.fillRect(1080, 678, Math.min(168, (kmh / 230) * 168), 8);
  // Bottom-left: controls reminder.
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('Arrows / WASD drive  •  mouse steers  •  M mute  •  R restart', 18, 700);
  // Wrong-way warning, when the car points back down the road it came from.
  if (race.state === 'racing') {
    const trackAngle = CENTRELINE[player.sampleIndex].angle;
    let diff = player.angle - trackAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 2.0 && Math.abs(player.speed) > 30) {
      ctx.font = `900 40px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef476f';
      ctx.fillText('WRONG WAY!', 640, 180);
    }
  }
  // Flash messages and countdown, dead centre.
  if (race.flashMessage && race.raceTime < race.flashUntil) {
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillText(race.flashMessage, 642, 304);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(race.flashMessage, 640, 300);
  }
  if (race.state === 'countdown') {
    const n = race.countdownShown;
    ctx.font = `900 120px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillText(String(n), 644, 364);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(n), 640, 360);
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('GET READY', 640, 404);
  }
  // Speed lines at full tilt: streaks at the screen edges.
  if (kmh > 165 && race.state === 'racing') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 60 + i * 110 + ((race.raceTime * 900 + i * 47) % 110);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(70, y);
      ctx.moveTo(WORLD_WIDTH, y);
      ctx.lineTo(WORLD_WIDTH - 70, y);
      ctx.stroke();
    }
  }
}

function drawMenu(ctx, race) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText('EMBER RIDGE', 640, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText('GRAND PRIX', 640, 200);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = '#d7dee8';
  ctx.fillText('Three laps around the ridge. Three rivals. One finish line.', 640, 244);
  ctx.fillText('Pick your car — each one drives differently.', 640, 276);
  PLAYER_CARS.forEach((car, i) => {
    const card = MENU_LAYOUT.carCards[i];
    const selected = race.selectedCar === i;
    ctx.fillStyle = selected ? 'rgba(255, 209, 102, 0.22)' : 'rgba(12, 16, 22, 0.72)';
    roundedRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd166' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // Car silhouette on the card.
    ctx.save();
    ctx.translate(card.x + 100, card.y + 52);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(52, -12);
    ctx.lineTo(30, -18);
    ctx.lineTo(-38, -18);
    ctx.lineTo(-50, -12);
    ctx.lineTo(-50, 12);
    ctx.lineTo(-38, 18);
    ctx.lineTo(30, 18);
    ctx.lineTo(52, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d2733';
    roundedRect(ctx, -10, -11, 30, 22, 6);
    ctx.fill();
    ctx.fillStyle = car.dark;
    ctx.fillRect(-56, -20, 8, 40);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`${car.number}  ${car.name}`, card.x + 100, card.y + 104);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = '#c9d2dc';
    ctx.fillText(car.blurb, card.x + 100, card.y + 126);
    if (selected) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText('SELECTED', card.x + 100, card.y + 146);
    }
  });
  const btn = MENU_LAYOUT.startButton;
  ctx.fillStyle = '#ef476f';
  roundedRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText('START RACE', 640, btn.y + 42);
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = '#d7dee8';
  ctx.fillText('Arrows / WASD to drive  •  hold the mouse to steer  •  M mute', 640, 620);
  ctx.fillText('3 laps  •  first across the line wins  •  Enter starts the race', 640, 648);
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `900 56px ${FONT}`;
  ctx.fillText('RACE COMPLETE', 640, 120);
  const rows = race.results || [];
  const tableX = 390;
  const tableW = 500;
  panel(ctx, tableX, 160, tableW, 60 + rows.length * 52);
  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = '#c9d2dc';
  ctx.textAlign = 'left';
  ctx.fillText('POS', tableX + 24, 196);
  ctx.fillText('DRIVER', tableX + 100, 196);
  ctx.textAlign = 'right';
  ctx.fillText('TIME', tableX + tableW - 130, 196);
  ctx.fillText('BEST LAP', tableX + tableW - 24, 196);
  rows.forEach((row, i) => {
    const y = 196 + (i + 1) * 52;
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(tableX + 40, y - 6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#ffd166' : '#ffffff';
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${row.position}${['', 'st', 'nd', 'rd'][row.position] || 'th'}`, tableX + 60, y);
    ctx.fillText(row.name, tableX + 110, y);
    ctx.textAlign = 'right';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(formatTime(row.time), tableX + tableW - 130, y);
    ctx.fillText(formatTime(row.bestLap), tableX + tableW - 24, y);
  });
  ctx.textAlign = 'center';
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Press R to race again  •  Enter for the menu', 640, 160 + 60 + rows.length * 52 + 44);
}

export function drawFrame(ctx, race) {
  ctx.save();
  if (race.shake > 0) {
    ctx.translate((Math.random() - 0.5) * race.shake, (Math.random() - 0.5) * race.shake);
  }
  drawGrass(ctx);
  drawTrack(ctx);
  drawSkidMarks(ctx, race.skidMarks);
  if (race.state !== 'menu') {
    for (const car of race.cars) drawCar(ctx, car);
  }
  drawParticles(ctx, race.particles);
  ctx.restore();
  if (race.state === 'menu') {
    drawMenu(ctx, race);
  } else {
    drawHud(ctx, race);
    if (race.state === 'finished' && race.results) drawResults(ctx, race);
  }
}
