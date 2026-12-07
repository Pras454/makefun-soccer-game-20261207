// Ember League — Lantern Cup: input, game loop and screenshot staging.
// Keyboard + mouse, desktop browser, static files, no network.

import { W, H, PITCH, MATCH_LENGTHS, DIFFICULTIES, clamp } from './config.js';
import { createMatch, startMatch, stepMatch, passBall, shootBall, tackle, switchPlayer, resetKickoff } from './world.js';
import { render, MENU_BUTTONS } from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

const m = createMatch({ difficulty: 1, minutes: MATCH_LENGTHS[1], seed });
m.lengthIdx = 1;

const input = { mx: 0, my: 0, sprint: false, aimX: PITCH.right, aimY: PITCH.cy, aiming: false };
const keys = new Set();
let mouseDown = false;
let chargeKey = false;

function setStatus(text) { status.textContent = text; }
setStatus('Ember League menu. Press Enter to kick off.');

function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * W,
    y: ((e.clientY - r.top) / r.height) * H,
  };
}

function beginCharge() {
  if (m.state !== 'play' || m.ball.owner !== m.controlled) return;
  m.charging = true;
  m.charge = 0.18;
  input.aiming = true;
}

function releaseShot() {
  if (!m.charging) return;
  m.charging = false;
  input.aiming = false;
  if (m.state === 'play' && m.ball.owner === m.controlled) {
    shootBall(m, m.controlled, input.aimX, input.aimY, m.charge);
  }
  m.charge = 0;
}

function menuAction(id) {
  sfx.ensureAudio();
  if (id === 'difficulty') {
    m.difficulty = (m.difficulty + 1) % 3;
    m.diff = DIFFICULTIES[m.difficulty];
    sfx.uiClick();
  } else if (id === 'length') {
    m.lengthIdx = (m.lengthIdx + 1) % MATCH_LENGTHS.length;
    m.minutes = MATCH_LENGTHS[m.lengthIdx];
    sfx.uiClick();
  } else if (id === 'kickoff') {
    startMatch(m);
    setStatus('Match started. Ember attack right.');
  }
}

canvas.addEventListener('pointermove', e => {
  const p = toCanvas(e);
  input.aimX = p.x; input.aimY = p.y;
});
canvas.addEventListener('pointerdown', e => {
  sfx.ensureAudio();
  const p = toCanvas(e);
  input.aimX = p.x; input.aimY = p.y;
  if (m.state === 'menu') {
    const b = MENU_BUTTONS.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (b) menuAction(b.id);
    return;
  }
  if (m.state === 'fulltime') return;
  mouseDown = true;
  beginCharge();
});
window.addEventListener('pointerup', () => {
  if (mouseDown) { mouseDown = false; releaseShot(); }
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  sfx.ensureAudio();
  keys.add(k);

  if (m.state === 'menu') {
    if (k === 'enter' || k === ' ') menuAction('kickoff');
    if (k === 'd') menuAction('difficulty');
    if (k === 'm') menuAction('length');
    return;
  }
  if (m.state === 'fulltime') {
    if (k === 'r') { startMatch(m); setStatus('Rematch started.'); }
    if (k === 'enter') { m.state = 'menu'; resetKickoff(m, 0); m.score = [0, 0]; m.clockMin = 0; }
    return;
  }
  if (k === 'p' || k === 'escape') { m.paused = !m.paused; return; }
  if (m.state !== 'play' || m.paused) return;
  if (k === ' ' || k === 'j') {
    if (m.ball.owner === m.controlled) passBall(m, m.controlled, keys.has('shift'));
  }
  if (k === 'k') { chargeKey = true; beginCharge(); }
  if (k === 'f' || k === 'l') tackle(m, m.controlled);
  if (k === 'e' || k === 'q') switchPlayer(m);
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === 'k' && chargeKey) { chargeKey = false; releaseShot(); }
});

function readInput() {
  input.mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  input.my = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  input.sprint = keys.has('shift');
  if (m.charging) m.charge = clamp(m.charge + 1 / 60 * 0.85, 0, 1);
}

// ---- screenshot staging (?shot=menu|play|goal|end) -------------------------
function stageShot() {
  if (!shot) return false;
  if (shot === 'menu') {
    m.state = 'menu';
    resetKickoff(m, 0);
  } else if (shot === 'play') {
    startMatch(m);
    m.banner = null;
    m.score = [1, 1];
    m.clockMin = 63.4;
    m.half = 2;
    m.attackDir = [-1, 1];
    m.stats.shots = [7, 5];
    m.stats.possession = [52, 48];
    // Captain Kian drives at the Tide box (left goal in the second half).
    const cap = m.players[4];
    const spots = [
      [1132, 380], [880, 250], [880, 510], [560, 270], [468, 402], [340, 455],
      [150, 380], [268, 262], [268, 498], [700, 300], [720, 470], [980, 380],
    ];
    m.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = 0; p.vy = 0; });
    cap.face = Math.atan2(380 - cap.y, 110 - cap.x);
    m.controlled = cap;
    m.ball.owner = cap;
    m.ball.x = cap.x - 24; m.ball.y = cap.y - 4;
    m.charging = true;
    m.charge = 0.72;
    input.aimX = 104; input.aimY = 348;
    input.aiming = true;
    m.commentary = 'Kian cuts inside — the whole stand rises as he shapes to shoot!';
  } else if (shot === 'goal') {
    startMatch(m);
    m.score = [2, 1];
    m.clockMin = 78.2;
    m.half = 2;
    m.attackDir = [-1, 1];
    m.stats.shots = [9, 6];
    m.stats.possession = [55, 45];
    const spots = [
      [1132, 380], [900, 250], [900, 510], [600, 300], [380, 360], [300, 430],
      [170, 380], [420, 240], [420, 520], [740, 320], [760, 460], [1010, 380],
    ];
    m.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.vx = 0; p.vy = 0; });
    m.players[5].face = -0.6;
    m.ball.owner = null;
    m.ball.x = 78; m.ball.y = 356;
    m.state = 'goal';
    m.stateT = 3.2;
    m.banner = { title: 'GOAL — EMBER!', sub: 'Dario (#9) · Ember 2 – 1 Tide', t: 3.2, total: 3.4 };
    m.commentary = 'Dario scores! The lanterns sway over Lantern Park!';
    for (let i = 0; i < 150; i++) {
      m.particles.push({
        x: 120 + Math.random() * 500, y: 180 + Math.random() * 300,
        vx: (Math.random() - 0.5) * 60, vy: 30 + Math.random() * 70,
        life: 2.4, size: 3 + Math.random() * 4.5,
        color: ['#ffb347', '#ff7a2f', '#ffe3b3', '#1fb6c9', '#ffffff'][i % 5],
        rot: Math.random() * 6.28,
      });
    }
  } else if (shot === 'end') {
    startMatch(m);
    m.score = [2, 1];
    m.clockMin = 90;
    m.half = 2;
    m.state = 'fulltime';
    m.banner = null;
    m.stats = { shots: [11, 8], passes: [64, 57], possession: [54, 46], tackles: [13, 11] };
    m.commentary = 'Ember lift the Lantern Cup!';
  }
  render(ctx, m, input, 1.7);
  return true;
}

if (!stageShot()) {
  let last = performance.now();
  const frame = now => {
    const dt = clamp((now - last) / 1000, 0, 1 / 30);
    last = now;
    readInput();
    stepMatch(m, dt, input);
    render(ctx, m, input, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
