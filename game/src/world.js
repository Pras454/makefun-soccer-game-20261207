// Match world: players, ball, AI for both teams, restarts and the clock.
// The human drives one Ember outfielder (switchable); everyone else thinks here.

import { PITCH, GOAL_HALF, FORMATION, NAMES, DIFFICULTIES, clamp, dist, mulberry } from './config.js';
import * as sfx from './audio.js';

const SKIN = ['#f2c79b', '#c98a5a', '#8a5a38', '#f7d7b0', '#a06a42', '#e0aa7e'];
const HAIR = ['#241a12', '#0e0e12', '#5a3a1c', '#c9a24d', '#33241a', '#101418'];

export function createMatch({ difficulty = 1, minutes = 3, seed = 7 } = {}) {
  const rng = mulberry(seed * 7919 + 13);
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((f, i) => {
      players.push({
        team, role: f.role, num: f.num, name: NAMES[team][i],
        anchor: { x: f.x, y: f.y }, baseSpeed: f.speed,
        x: 0, y: 0, vx: 0, vy: 0, face: team === 0 ? 0 : Math.PI,
        runPhase: rng() * 6.28, stamina: 1, tackleCd: 0, kickCd: 0,
        skin: SKIN[(i + team * 3) % SKIN.length], hair: HAIR[(i * 2 + team) % HAIR.length],
        think: rng() * 0.3, decision: null,
      });
    });
  }
  const m = {
    players,
    ball: { x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, owner: null, spin: 0, trail: [], lastTouch: 0, shotBy: null },
    score: [0, 0], clockMin: 0, half: 1, minutes,
    difficulty, diff: DIFFICULTIES[difficulty],
    state: 'menu', stateT: 0, banner: null, commentary: 'Lanterns lit. The harbour crowd is in full voice.',
    controlled: players[4], charge: 0, charging: false,
    stats: { shots: [0, 0], passes: [0, 0], possession: [0, 0], tackles: [0, 0] },
    particles: [], rng, kickoffTeam: 0, lastScorer: null, paused: false,
    attackDir: [1, -1], // Ember attacks right in the first half
  };
  resetKickoff(m, 0);
  return m;
}

export function goalX(m, team) { // the goal `team` attacks
  return m.attackDir[team] > 0 ? PITCH.right : PITCH.x;
}
export function ownGoalX(m, team) { return goalX(m, 1 - team); }

function anchorPx(m, p) {
  const dir = m.attackDir[p.team];
  const nx = dir > 0 ? p.anchor.x : 1 - p.anchor.x;
  // Whole team slides toward the ball so the shape breathes.
  const ballNx = (m.ball.x - PITCH.x) / PITCH.w;
  const shift = (ballNx - 0.5) * (p.role === 'GK' ? 0.02 : 0.16) * dir;
  return {
    x: PITCH.x + clamp(nx + shift, 0.015, 0.985) * PITCH.w,
    y: PITCH.y + p.anchor.y * PITCH.h,
  };
}

export function resetKickoff(m, team) {
  m.kickoffTeam = team;
  for (const p of m.players) {
    const a = anchorPx(m, p);
    p.x = a.x; p.y = a.y; p.vx = 0; p.vy = 0;
    p.face = m.attackDir[p.team] > 0 ? 0 : Math.PI;
    p.decision = null;
  }
  const taker = m.players[team * 6 + 5];
  taker.x = PITCH.cx - m.attackDir[team] * 14;
  taker.y = PITCH.cy;
  m.ball.x = PITCH.cx; m.ball.y = PITCH.cy;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.owner = taker; m.ball.shotBy = null;
  m.ball.lastTouch = team;
  if (team === 0) m.controlled = taker;
}

function say(m, line) { m.commentary = line; }

function banner(m, title, sub, seconds = 2.6) {
  m.banner = { title, sub, t: seconds, total: seconds };
}

export function startMatch(m) {
  m.score = [0, 0]; m.clockMin = 0; m.half = 1; m.attackDir = [1, -1];
  m.stats = { shots: [0, 0], passes: [0, 0], possession: [0, 0], tackles: [0, 0] };
  resetKickoff(m, 0);
  m.state = 'play'; m.stateT = 0; m.paused = false;
  banner(m, 'KICK OFF', 'Ember in orange, Tide in teal — first half under the lanterns', 2.2);
  say(m, 'We are under way at Lantern Park!');
  sfx.whistle(1);
}

function endHalf(m) {
  if (m.half === 1) {
    m.half = 2;
    m.attackDir = [-1, 1];
    resetKickoff(m, 1);
    m.state = 'banner'; m.stateT = 3.0;
    banner(m, 'HALF TIME', `Ember ${m.score[0]} – ${m.score[1]} Tide · teams swap ends`, 3.0);
    say(m, 'Half time. Both benches have plenty to say.');
    sfx.whistle(2);
  } else {
    m.state = 'fulltime'; m.stateT = 0;
    const [a, b] = m.score;
    say(m, a === b ? 'Honours even at Lantern Park.' : a > b ? 'Ember lift the Lantern Cup!' : 'The Tide take the Lantern Cup.');
    sfx.whistle(3);
    sfx.crowdExcite(0.9);
  }
}

function goalScored(m, team, scorer) {
  m.score[team]++;
  m.lastScorer = scorer;
  m.state = 'goal'; m.stateT = 3.4;
  const who = scorer ? `${scorer.name} (#${scorer.num})` : 'An own goal';
  banner(m, team === 0 ? 'GOAL — EMBER!' : 'GOAL — TIDE', `${who} · Ember ${m.score[0]} – ${m.score[1]} Tide`, 3.4);
  say(m, team === 0 ? `${who} scores! The lanterns sway!` : `${who} scores for the Tide. Ember must answer.`);
  sfx.goalHorn();
  for (let i = 0; i < 130; i++) {
    m.particles.push({
      x: m.ball.x, y: m.ball.y,
      vx: (m.rng() - 0.5) * 460, vy: -m.rng() * 380 - 60,
      life: 1.6 + m.rng() * 1.4, size: 2.5 + m.rng() * 4,
      color: ['#ffb347', '#ff7a2f', '#ffe3b3', '#1fb6c9', '#ffffff'][i % 5],
      rot: m.rng() * 6.28,
    });
  }
}

function restart(m, kind, team, x, y) {
  // Throw-in / corner / goal kick: ball placed, nearest taker walks to it.
  m.state = 'restart'; m.stateT = 1.15;
  const label = kind === 'throw' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK';
  banner(m, label, team === 0 ? 'Ember ball' : 'Tide ball', 1.15);
  say(m, kind === 'corner' ? 'Corner! Everyone up for this one.' : kind === 'throw' ? 'Out of play — throw-in.' : 'Goal kick. The keeper takes his time.');
  m.ball.x = clamp(x, PITCH.x + 8, PITCH.right - 8);
  m.ball.y = clamp(y, PITCH.y + 8, PITCH.bottom - 8);
  m.ball.vx = 0; m.ball.vy = 0; m.ball.shotBy = null;
  let best = null, bd = 1e9;
  for (const p of m.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, m.ball.x, m.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (kind === 'goalkick') best = m.players[team * 6];
  best.x = m.ball.x - m.attackDir[team] * 16;
  best.y = m.ball.y;
  m.ball.owner = best;
  m.ball.lastTouch = team;
  if (team === 0 && best.role !== 'GK') m.controlled = best;
  sfx.whistle(1);
}

// ---- actions ---------------------------------------------------------------

export function kickBall(m, p, angle, power, { shot = false, pass = false } = {}) {
  const speed = 260 + power * 760;
  m.ball.owner = null;
  m.ball.vx = Math.cos(angle) * speed;
  m.ball.vy = Math.sin(angle) * speed;
  m.ball.x = p.x + Math.cos(angle) * 18;
  m.ball.y = p.y + Math.sin(angle) * 18;
  m.ball.lastTouch = p.team;
  m.ball.shotBy = shot ? p : null;
  p.kickCd = 0.45;
  p.face = angle;
  if (shot) m.stats.shots[p.team]++;
  if (pass) m.stats.passes[p.team]++;
  sfx.kick(power);
  if (shot) sfx.crowdExcite(0.45);
}

export function bestPassTarget(m, p, aimAngle = null) {
  let best = null, bs = -1e9;
  for (const q of m.players) {
    if (q.team !== p.team || q === p || q.role === 'GK') continue;
    const d = dist(p.x, p.y, q.x, q.y);
    const forward = (q.x - p.x) * m.attackDir[p.team];
    let s = forward * 0.9 - Math.abs(d - 230) * 0.35;
    if (aimAngle !== null) {
      const a = Math.atan2(q.y - p.y, q.x - p.x);
      let diff = Math.abs(a - aimAngle);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      s -= diff * 260;
    }
    if (s > bs) { bs = s; best = q; }
  }
  return best;
}

export function passBall(m, p, through = false) {
  const t = bestPassTarget(m, p, p.face);
  if (!t) return;
  const lead = through ? 0.55 : 0.22;
  const tx = t.x + t.vx * lead + m.attackDir[p.team] * (through ? 60 : 0);
  const ty = t.y + t.vy * lead;
  const angle = Math.atan2(ty - p.y, tx - p.x);
  const d = dist(p.x, p.y, tx, ty);
  kickBall(m, p, angle, clamp(d / 720, 0.22, 0.85), { pass: true });
  if (p.team === 0) m.controlled = t;
  say(m, through ? `${p.name} threads it through for ${t.name}!` : `${p.name} keeps it moving to ${t.name}.`);
}

export function shootBall(m, p, aimX, aimY, power) {
  const angle = Math.atan2(aimY - p.y, aimX - p.x);
  kickBall(m, p, angle, clamp(power, 0.25, 1), { shot: true });
  say(m, `${p.name} lets fly!`);
}

export function tackle(m, p) {
  if (p.tackleCd > 0) return;
  p.tackleCd = 0.9;
  const owner = m.ball.owner;
  if (!owner || owner.team === p.team) return;
  const d = dist(p.x, p.y, owner.x, owner.y);
  if (d < 46) {
    m.stats.tackles[p.team]++;
    if (m.rng() < 0.72) {
      m.ball.owner = p;
      m.ball.lastTouch = p.team;
      owner.kickCd = 0.5;
      say(m, `${p.name} wins it cleanly!`);
      if (p.team === 0) m.controlled = p;
      sfx.kick(0.25);
    } else {
      const a = Math.atan2(owner.y - p.y, owner.x - p.x);
      m.ball.owner = null;
      m.ball.vx = Math.cos(a) * 300; m.ball.vy = Math.sin(a) * 300;
      say(m, 'Loose ball — both teams dive in!');
    }
  }
}

export function switchPlayer(m) {
  const cands = m.players.filter(p => p.team === 0 && p.role !== 'GK' && p !== m.controlled);
  cands.sort((a, b) => dist(a.x, a.y, m.ball.x, m.ball.y) - dist(b.x, b.y, m.ball.x, m.ball.y));
  if (cands[0]) m.controlled = cands[0];
}

// ---- AI --------------------------------------------------------------------

function moveToward(m, p, tx, ty, speedMul, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const sp = p.baseSpeed * speedMul * (0.72 + 0.28 * p.stamina);
  if (d < 6) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = Math.min(sp, d * 4.2);
  p.vx += ((dx / d) * want - p.vx) * Math.min(1, dt * 7);
  p.vy += ((dy / d) * want - p.vy) * Math.min(1, dt * 7);
  if (Math.hypot(p.vx, p.vy) > 24) p.face = Math.atan2(p.vy, p.vx);
}

function aiOwner(m, p, dt) {
  const gx = goalX(m, p.team);
  const dGoal = dist(p.x, p.y, gx, PITCH.cy);
  p.think -= dt;
  const pressured = m.players.some(q => q.team !== p.team && dist(q.x, q.y, p.x, p.y) < 78);
  if (p.role === 'GK') {
    if (p.think <= 0) {
      p.think = 1.1;
      const t = bestPassTarget(m, p);
      if (t) {
        const angle = Math.atan2(t.y - p.y, t.x - p.x);
        kickBall(m, p, angle, 0.62, { pass: true });
        say(m, `${p.name} launches it long.`);
      }
    }
    return;
  }
  if (dGoal < 330 && p.kickCd <= 0) {
    const skill = p.team === 1 ? m.diff.aiShoot : 0.8;
    if (m.rng() < skill * dt * 2.4 || dGoal < 170) {
      const aimY = PITCH.cy + (m.rng() - 0.5) * GOAL_HALF * 1.5;
      shootBall(m, p, gx, aimY, clamp(1.15 - dGoal / 620, 0.45, 0.95));
      return;
    }
  }
  if (pressured && p.think <= 0 && m.rng() < 0.75) {
    p.think = 0.9;
    passBall(m, p, m.rng() < 0.3);
    return;
  }
  // Dribble: head for goal, veering away from the nearest opponent.
  let tx = gx, ty = PITCH.cy + Math.sin(m.clockMin * 2 + p.num) * 90;
  let nearest = null, nd = 1e9;
  for (const q of m.players) {
    if (q.team === p.team) continue;
    const d = dist(q.x, q.y, p.x, p.y);
    if (d < nd) { nd = d; nearest = q; }
  }
  if (nearest && nd < 120) {
    tx += (p.x - nearest.x) * 0.9;
    ty += (p.y - nearest.y) * 1.5;
  }
  const mul = (p.team === 1 ? m.diff.aiSpeed : 0.96) * 0.92;
  moveToward(m, p, tx, clamp(ty, PITCH.y + 26, PITCH.bottom - 26), mul, dt);
}

function aiOffBall(m, p, dt) {
  const owner = m.ball.owner;
  const myTeamHas = owner && owner.team === p.team;
  const loose = !owner;
  const a = anchorPx(m, p);
  let tx = a.x, ty = a.y, mul = 0.78;

  if (p.role === 'GK') {
    const gx = ownGoalX(m, p.team);
    const out = clamp(dist(m.ball.x, m.ball.y, gx, PITCH.cy) / 14, 14, 62);
    tx = gx + (m.ball.x > gx ? out : -out);
    ty = clamp(PITCH.cy + (m.ball.y - PITCH.cy) * 0.62, PITCH.cy - GOAL_HALF - 26, PITCH.cy + GOAL_HALF + 26);
    mul = (p.team === 1 ? m.diff.gk : 1) * 1.02;
    moveToward(m, p, tx, ty, mul, dt);
    return;
  }

  const mates = m.players.filter(q => q.team === p.team && q.role !== 'GK');
  const byBall = [...mates].sort((x, y) => dist(x.x, x.y, m.ball.x, m.ball.y) - dist(y.x, y.y, m.ball.x, m.ball.y));
  const rank = byBall.indexOf(p);

  if (loose) {
    if (rank === 0) { tx = m.ball.x + m.ball.vx * 0.18; ty = m.ball.y + m.ball.vy * 0.18; mul = 1.04; }
  } else if (!myTeamHas) {
    // Defending: nearest presses, second contains, rest goal-side shape.
    if (rank === 0) { tx = owner.x; ty = owner.y; mul = (p.team === 1 ? m.diff.aiSpeed : 0.97) * 1.03; }
    else if (rank === 1) {
      tx = (owner.x + ownGoalX(m, p.team)) / 2;
      ty = (owner.y + PITCH.cy) / 2;
      mul = 0.95;
    } else {
      tx = a.x * 0.55 + ((owner.x + ownGoalX(m, p.team)) / 2) * 0.45;
      ty = a.y * 0.7 + owner.y * 0.3;
    }
    if (rank === 0 && dist(p.x, p.y, owner.x, owner.y) < 44 && p.tackleCd <= 0) {
      const react = p.team === 1 ? m.diff.aiReact : 0.8;
      if (m.rng() < react * dt * 3.2) tackle(m, p);
    }
  } else {
    // Attacking support: stretch wide and offer a lane ahead of the ball.
    const ahead = m.attackDir[p.team] * (p.role === 'FW' ? 150 : 70);
    tx = clamp(a.x + ahead * 0.6, PITCH.x + 30, PITCH.right - 30);
    ty = a.y + (a.y < PITCH.cy ? -34 : 34);
    mul = 0.88;
  }
  moveToward(m, p, tx, ty, mul, dt);
}

// ---- step ------------------------------------------------------------------

export function stepMatch(m, dt, input) {
  if (m.banner) { m.banner.t -= dt; if (m.banner.t <= 0) m.banner = null; }
  for (const pt of m.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 520 * dt; pt.vx *= 0.985; pt.life -= dt; pt.rot += dt * 7;
  }
  m.particles = m.particles.filter(pt => pt.life > 0);

  if (m.state === 'goal' || m.state === 'banner' || m.state === 'restart') {
    m.stateT -= dt;
    // Players drift back toward shape while the banner shows.
    for (const p of m.players) {
      const a = anchorPx(m, p);
      moveToward(m, p, a.x, a.y, 0.45, dt);
      integratePlayer(m, p, dt);
    }
    if (m.ball.owner) dribbleBall(m, dt);
    if (m.stateT <= 0) {
      if (m.state === 'goal') {
        if (m.clockMin >= (m.half === 1 ? 45 : 90)) { endHalf(m); return; }
        resetKickoff(m, 1 - (m.lastScorer ? m.lastScorer.team : 0));
      }
      m.state = 'play';
      sfx.whistle(1);
    }
    return;
  }
  if (m.state !== 'play' || m.paused) return;

  // Clock: 90 match-minutes over `minutes` real minutes.
  m.clockMin += dt * (90 / (m.minutes * 60));
  if ((m.half === 1 && m.clockMin >= 45) || (m.half === 2 && m.clockMin >= 90)) {
    m.clockMin = m.half === 1 ? 45 : 90;
    endHalf(m);
    return;
  }

  const owner = m.ball.owner;
  if (owner) m.stats.possession[owner.team] += dt;

  for (const p of m.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.kickCd = Math.max(0, p.kickCd - dt);
    const sprinting = p === m.controlled && input.sprint && (input.mx || input.my);
    p.stamina = clamp(p.stamina + (sprinting ? -dt * 0.16 : dt * 0.05), 0.25, 1);

    if (p === m.controlled) {
      const sp = p.baseSpeed * (input.sprint && p.stamina > 0.3 ? 1.38 : 1.0);
      const len = Math.hypot(input.mx, input.my) || 1;
      const want = (input.mx || input.my) ? sp : 0;
      p.vx += ((input.mx / len) * want - p.vx) * Math.min(1, dt * 10);
      p.vy += ((input.my / len) * want - p.vy) * Math.min(1, dt * 10);
      if (input.mx || input.my) p.face = Math.atan2(input.my, input.mx);
      if (m.ball.owner === p && input.aiming) p.face = Math.atan2(input.aimY - p.y, input.aimX - p.x);
    } else if (m.ball.owner === p) {
      aiOwner(m, p, dt);
    } else {
      aiOffBall(m, p, dt);
    }
    integratePlayer(m, p, dt);
  }

  stepBall(m, dt);
}

function integratePlayer(m, p, dt) {
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 6, PITCH.right + 6);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 4, PITCH.bottom + 4);
  p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.055;
}

function dribbleBall(m, dt) {
  const o = m.ball.owner;
  const sp = Math.hypot(o.vx, o.vy);
  const ahead = 17 + sp * 0.045;
  const tx = o.x + Math.cos(o.face) * ahead;
  const ty = o.y + Math.sin(o.face) * ahead;
  m.ball.x += (tx - m.ball.x) * Math.min(1, dt * 14);
  m.ball.y += (ty - m.ball.y) * Math.min(1, dt * 14);
  m.ball.spin += sp * dt * 0.05;
}

function stepBall(m, dt) {
  const b = m.ball;
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 14) b.trail.shift();

  if (b.owner) { dribbleBall(m, dt); checkGoalLine(m); return; }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const fr = Math.pow(0.32, dt); // rolling friction
  b.vx *= fr; b.vy *= fr;
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.06;

  // Posts.
  for (const gx of [PITCH.x, PITCH.right]) {
    for (const gy of [PITCH.cy - GOAL_HALF, PITCH.cy + GOAL_HALF]) {
      if (dist(b.x, b.y, gx, gy) < 11 && Math.hypot(b.vx, b.vy) > 120) {
        b.vx = -b.vx * 0.72;
        b.vy += (b.y - gy) * 6;
        b.x += b.vx * 0.02;
        say(m, 'Off the post! So close!');
        sfx.postClang();
        sfx.crowdExcite(0.7);
      }
    }
  }

  if (checkGoalLine(m)) return;

  // Out of play.
  if (b.y < PITCH.y - 6 || b.y > PITCH.bottom + 6) {
    restart(m, 'throw', 1 - b.lastTouch, b.x, b.y < PITCH.y ? PITCH.y + 4 : PITCH.bottom - 4);
    return;
  }
  if (b.x < PITCH.x - 8 || b.x > PITCH.right + 8) {
    const defendingTeam = b.x < PITCH.x ? (m.attackDir[0] > 0 ? 0 : 1) : (m.attackDir[0] > 0 ? 1 : 0);
    if (b.lastTouch === defendingTeam) {
      restart(m, 'corner', 1 - defendingTeam, b.x < PITCH.x ? PITCH.x + 10 : PITCH.right - 10, b.y < PITCH.cy ? PITCH.y + 10 : PITCH.bottom - 10);
    } else {
      restart(m, 'goalkick', defendingTeam, ownGoalX(m, defendingTeam) + (defendingTeam === 0 ? m.attackDir[0] : m.attackDir[1]) * 70, PITCH.cy);
    }
    return;
  }

  // Pickups and interceptions. A fast shot can be parried by the keeper.
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of m.players) {
    if (p.kickCd > 0.18) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const reach = p.role === 'GK' ? 30 : 21;
    if (d > reach) continue;
    if (speed > 560 && p.role !== 'GK') continue; // too hot to control
    if (speed > 430 && p.role === 'GK') {
      const saveChance = (p.team === 1 ? m.diff.gk : 1) * clamp(1.25 - speed / 1150, 0.35, 0.9);
      if (m.rng() < saveChance) {
        if (m.rng() < 0.45) {
          b.owner = p; b.vx = 0; b.vy = 0; b.shotBy = null; b.lastTouch = p.team;
          say(m, `${p.name} holds it! What a save!`);
        } else {
          const a = Math.atan2(b.y - p.y, b.x - p.x) + (m.rng() - 0.5) * 1.2;
          b.vx = Math.cos(a) * 330; b.vy = Math.sin(a) * 330;
          b.lastTouch = p.team; b.shotBy = null;
          say(m, `${p.name} parries it away!`);
        }
        sfx.crowdExcite(0.8);
        return;
      }
      continue;
    }
    b.owner = p;
    b.vx = 0; b.vy = 0; b.shotBy = null;
    b.lastTouch = p.team;
    p.face = Math.atan2(PITCH.cy - p.y, goalX(m, p.team) - p.x);
    if (p.team === 0 && p.role !== 'GK') m.controlled = p;
    return;
  }
}

function checkGoalLine(m) {
  const b = m.ball;
  const inMouth = Math.abs(b.y - PITCH.cy) < GOAL_HALF - 4;
  if (!inMouth) return false;
  if (b.x < PITCH.x - 4 || b.x > PITCH.right + 4) {
    const scoringTeam = b.x > PITCH.right ? (m.attackDir[0] > 0 ? 0 : 1) : (m.attackDir[0] > 0 ? 1 : 0);
    const scorer = b.shotBy && b.shotBy.team === scoringTeam ? b.shotBy
      : m.players[scoringTeam * 6 + 5];
    b.vx *= 0.25; b.vy *= 0.25;
    goalScored(m, scoringTeam, scorer);
    return true;
  }
  return false;
}

export function clockLabel(m) {
  const total = Math.floor(m.clockMin);
  const secs = Math.floor((m.clockMin - total) * 60);
  return `${String(total).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
