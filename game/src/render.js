// Rendering: a lantern-lit harbour stadium at night — crowd, floodlights,
// striped pitch, netted goals, kit-detailed players, scoreboard and ticker.
// Everything is drawn in code; the screenshots are real renders of this file.

import { W, H, PITCH, GOAL_HALF, GOAL_DEPTH, TEAMS, DIFFICULTIES, MATCH_LENGTHS, clamp, mulberry } from './config.js';
import { clockLabel } from './world.js';

const crowdRng = mulberry(4242);
const CROWD = Array.from({ length: 2600 }, () => ({
  x: crowdRng() * W, y: crowdRng() * H,
  c: ['#2b3a5e', '#3a4a75', '#57406b', '#6b4a3a', '#274b5e', '#7a5a44', '#44548c'][Math.floor(crowdRng() * 7)],
  p: crowdRng() * 6.28,
}));
const GRASS_SPECKLE = Array.from({ length: 900 }, () => ({
  x: PITCH.x + crowdRng() * PITCH.w, y: PITCH.y + crowdRng() * PITCH.h,
  a: 0.04 + crowdRng() * 0.08,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStadium(ctx, m, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1226');
  sky.addColorStop(0.55, '#101c38');
  sky.addColorStop(1, '#0a1428');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Crowd banks (outside the pitch apron), bobbing with the match mood.
  const excite = m.state === 'goal' ? 2.6 : 1;
  for (const c of CROWD) {
    if (c.x > PITCH.x - 44 && c.x < PITCH.right + 44 && c.y > PITCH.y - 40 && c.y < PITCH.bottom + 40) continue;
    if (c.y < 96 || c.y > 656) continue;
    ctx.fillStyle = c.c;
    const bob = Math.sin(t * 2.2 * excite + c.p) * (m.state === 'goal' ? 2.2 : 0.7);
    ctx.fillRect(c.x, c.y + bob, 3.4, 4.6);
  }

  // Lantern strings across the stands.
  ctx.strokeStyle = 'rgba(255,190,110,.28)';
  ctx.lineWidth = 1.4;
  for (const [y0, sag] of [[104, 16], [648, 14]]) {
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(W / 2, y0 + sag * 2, W, y0);
    ctx.stroke();
    for (let i = 0; i <= 26; i++) {
      const u = i / 26;
      const x = u * W;
      const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + sag * 2) + u * u * y0;
      const glow = ctx.createRadialGradient(x, y + 7, 1, x, y + 7, 15);
      glow.addColorStop(0, 'rgba(255,196,96,.95)');
      glow.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y + 7, 15, 0, 6.29); ctx.fill();
      ctx.fillStyle = i % 2 ? '#ffb347' : '#ffd98a';
      roundRect(ctx, x - 3.4, y + 2, 6.8, 9.5, 3); ctx.fill();
    }
  }

  // Floodlight glows in the corners.
  for (const [x, y] of [[70, 108], [W - 70, 108], [70, 648], [W - 70, 648]]) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 260);
    g.addColorStop(0, 'rgba(210,230,255,.34)');
    g.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 260, y - 260, 520, 520);
  }
}

function drawAdBoards(ctx) {
  const boards = [
    ['LANTERN CUP', '#ff7a2f'], ['EMBER COLA', '#c94e12'], ['TIDE & CO', '#0d7d94'],
    ['HARBOUR FERRY', '#1d4e79'], ['NIGHT MARKET', '#6b3a8c'], ['LANTERN CUP', '#ff7a2f'],
    ['EMBER COLA', '#c94e12'], ['TIDE & CO', '#0d7d94'],
  ];
  const bw = PITCH.w / boards.length;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  boards.forEach(([label, color], i) => {
    for (const y of [PITCH.y - 26, PITCH.bottom + 6]) {
      ctx.fillStyle = color;
      ctx.fillRect(PITCH.x + i * bw + 1, y, bw - 2, 20);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.fillText(label, PITCH.x + i * bw + bw / 2, y + 10.5);
    }
  });
}

function drawPitch(ctx) {
  // Apron + mowing stripes.
  ctx.fillStyle = '#175c2e';
  ctx.fillRect(PITCH.x - 34, PITCH.y - 30, PITCH.w + 68, PITCH.h + 60);
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#1a6e36' : '#27a04e';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Floodlit sheen and worn centre.
  const sheen = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 60, PITCH.cx, PITCH.cy, 720);
  sheen.addColorStop(0, 'rgba(255,246,200,.14)');
  sheen.addColorStop(1, 'rgba(0,20,8,.20)');
  ctx.fillStyle = sheen;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.fillStyle = 'rgba(190,170,110,.10)';
  ctx.beginPath(); ctx.ellipse(PITCH.cx, PITCH.cy, 120, 66, 0, 0, 6.29); ctx.fill();
  for (const s of GRASS_SPECKLE) {
    ctx.fillStyle = `rgba(255,255,230,${s.a})`;
    ctx.fillRect(s.x, s.y, 2.4, 1.4);
  }

  ctx.strokeStyle = 'rgba(255,255,255,.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath(); ctx.moveTo(PITCH.cx, PITCH.y); ctx.lineTo(PITCH.cx, PITCH.bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.cx, PITCH.cy, 86, 0, 6.29); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.13)';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN CUP', PITCH.cx, PITCH.cy + 118);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(PITCH.cx, PITCH.cy, 4.5, 0, 6.29); ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    // Penalty box, six-yard box, spot, arc.
    ctx.strokeRect(side === 0 ? gx : gx - 168, PITCH.cy - 148, 168, 296);
    ctx.strokeRect(side === 0 ? gx : gx - 64, PITCH.cy - 82, 64, 164);
    ctx.beginPath(); ctx.arc(gx + dir * 118, PITCH.cy, 4, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 118, PITCH.cy, 74, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 14, 0, 6.29);
      ctx.stroke();
    }
    drawGoal(ctx, gx, dir);
  }
}

function drawGoal(ctx, gx, dir) {
  const x0 = dir > 0 ? gx - GOAL_DEPTH : gx;
  const y0 = PITCH.cy - GOAL_HALF;
  // Net box with mesh.
  ctx.fillStyle = 'rgba(240,248,255,.16)';
  ctx.fillRect(x0, y0, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.4)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(x0 + (GOAL_DEPTH / 5) * i, y0); ctx.lineTo(x0 + (GOAL_DEPTH / 5) * i, y0 + GOAL_HALF * 2); ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    ctx.beginPath(); ctx.moveTo(x0, y0 + (GOAL_HALF * 2 / 8) * i); ctx.lineTo(x0 + GOAL_DEPTH, y0 + (GOAL_HALF * 2 / 8) * i); ctx.stroke();
  }
  // Frame + posts.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(x0, y0, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.fillStyle = '#fff';
  for (const py of [y0, y0 + GOAL_HALF * 2]) {
    ctx.beginPath(); ctx.arc(gx, py, 5.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,60,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
}

function drawCrest(ctx, team, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = team.kitDark;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = team.trim; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team.trim;
  if (team.crest === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.55, -r * 0.05, r * 0.34, r * 0.42);
    ctx.quadraticCurveTo(r * 0.16, r * 0.72, 0, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.5, r * 0.6, -r * 0.36, r * 0.08);
    ctx.quadraticCurveTo(-r * 0.26, -r * 0.3, 0, -r * 0.62);
    ctx.fill();
  } else {
    ctx.strokeStyle = team.trim; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round';
    for (const dy of [-0.3, 0.08, 0.46]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, r * dy);
      ctx.quadraticCurveTo(-r * 0.2, r * (dy - 0.34), r * 0.12, r * dy);
      ctx.quadraticCurveTo(r * 0.36, r * (dy + 0.3), r * 0.58, r * dy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlayer(ctx, m, p, t) {
  const team = TEAMS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  const bob = Math.sin(p.runPhase * 2) * clamp(speed / 300, 0, 1) * 1.6;
  const isControlled = p === m.controlled && m.state !== 'menu';

  // Shadow.
  ctx.fillStyle = 'rgba(0,30,10,.38)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 15, 15, 6, 0, 0, 6.29); ctx.fill();

  if (isControlled) {
    const pulse = 1 + Math.sin(t * 6) * 0.07;
    ctx.strokeStyle = '#ffe27a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 21 * pulse, 9 * pulse, 0, 0, 6.29); ctx.stroke();
    // Stamina arc.
    ctx.strokeStyle = p.stamina > 0.35 ? '#8ef58a' : '#ff9a5a';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 21 * pulse, 9 * pulse, 0, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * p.stamina));
    ctx.stroke();
    // Chevron.
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y - 34 + Math.sin(t * 5) * 2);
    ctx.lineTo(p.x + 8, p.y - 34 + Math.sin(t * 5) * 2);
    ctx.lineTo(p.x, p.y - 24 + Math.sin(t * 5) * 2);
    ctx.closePath(); ctx.fill();
  }
  if (m.ball.owner === p) {
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 17, 7.5, 0, 0, 6.29); ctx.stroke();
  }

  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  ctx.scale(1.38, 1.38);
  ctx.rotate(p.face);
  // Legs (stride swing) + boots.
  const stride = Math.sin(p.runPhase * 2) * clamp(speed / 260, 0, 1) * 9;
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(-9 - stride, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-9 + stride, 8); ctx.stroke();
  ctx.fillStyle = '#16181f';
  ctx.beginPath(); ctx.ellipse(-11 - stride, -8, 5, 3.4, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-11 + stride, 8, 5, 3.4, 0, 0, 6.29); ctx.fill();
  // Shorts.
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -9, -10, 13, 20, 5); ctx.fill();
  // Arms.
  ctx.strokeStyle = p.skin; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(3, -11); ctx.lineTo(-2 + stride * 0.7, -17); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, 11); ctx.lineTo(-2 - stride * 0.7, 17); ctx.stroke();
  // Shirt with sash stripe.
  const kit = p.role === 'GK' ? team.gk : team.kit;
  ctx.fillStyle = kit;
  ctx.beginPath(); ctx.ellipse(2, 0, 13.5, 12.5, 0, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(2, 0, 13.5, 12.5, 0, 0, 6.29); ctx.clip();
  ctx.fillStyle = team.kitDark;
  ctx.fillRect(-4, -13, 6, 26);
  ctx.fillStyle = team.trim;
  ctx.fillRect(3.5, -13, 2.6, 26);
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,20,30,.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(2, 0, 13.5, 12.5, 0, 0, 6.29); ctx.stroke();
  // Head + hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(6, 0, 7.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(3.6, 0, 7.2, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.restore();

  // Number + name tag.
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,16,30,.72)';
  const label = `${p.num} ${p.name.toUpperCase()}`;
  const w = ctx.measureText(label).width + 10;
  roundRect(ctx, p.x - w / 2, p.y + 24, w, 15, 7); ctx.fill();
  ctx.fillStyle = team.label;
  ctx.fillText(label, p.x, p.y + 32);
}

function drawBall(ctx, m) {
  const b = m.ball;
  // Trail on a struck ball.
  const speed = Math.hypot(b.vx, b.vy);
  if (!b.owner && speed > 320) {
    b.trail.forEach((pt, i) => {
      ctx.fillStyle = `rgba(255,255,255,${(i / b.trail.length) * 0.28})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 3 + i * 0.32, 0, 6.29); ctx.fill();
    });
  }
  ctx.fillStyle = 'rgba(0,30,10,.4)';
  ctx.beginPath(); ctx.ellipse(b.x + 2.5, b.y + 7, 9, 4, 0, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.spin);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,50,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#1c2433';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 - Math.PI / 2;
    const px = Math.cos(a) * 4.4, py = Math.sin(a) * 4.4;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 - Math.PI / 2 + 0.63;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 8.2, Math.sin(a) * 8.2, 2.1, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawAim(ctx, m, input) {
  if (!m.charging || m.ball.owner !== m.controlled) return;
  const p = m.controlled;
  const angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  const len = 70 + m.charge * 190;
  ctx.save();
  ctx.strokeStyle = m.charge > 0.85 ? '#ff5a4d' : '#ffe27a';
  ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(angle) * 22, p.y + Math.sin(angle) * 22);
  ctx.lineTo(p.x + Math.cos(angle) * len, p.y + Math.sin(angle) * len);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.translate(p.x + Math.cos(angle) * (len + 10), p.y + Math.sin(angle) * (len + 10));
  ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-6, -8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Power bar.
  ctx.fillStyle = 'rgba(8,16,30,.78)';
  roundRect(ctx, p.x - 42, p.y - 52, 84, 13, 6); ctx.fill();
  const grad = ctx.createLinearGradient(p.x - 40, 0, p.x + 40, 0);
  grad.addColorStop(0, '#8ef58a'); grad.addColorStop(0.7, '#ffe27a'); grad.addColorStop(1, '#ff5a4d');
  ctx.fillStyle = grad;
  roundRect(ctx, p.x - 40, p.y - 50, 80 * clamp(m.charge, 0, 1), 9, 4); ctx.fill();
}

function drawHud(ctx, m) {
  // Top bar.
  const bar = ctx.createLinearGradient(0, 0, 0, 96);
  bar.addColorStop(0, 'rgba(7,13,28,.97)');
  bar.addColorStop(1, 'rgba(10,20,42,.92)');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, W, 96);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(0, 96, W, 3);

  ctx.textBaseline = 'middle';
  // Title left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('EMBER LEAGUE', 28, 34);
  ctx.fillStyle = '#9db8dd';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('LANTERN CUP FINAL · LANTERN PARK', 29, 62);

  // Scoreboard centre.
  const cx = W / 2;
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  roundRect(ctx, cx - 252, 12, 504, 72, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  drawCrest(ctx, TEAMS[0], cx - 196, 48, 24);
  drawCrest(ctx, TEAMS[1], cx + 196, 48, 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS[0].label;
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('EMBER', cx - 122, 48);
  ctx.fillStyle = TEAMS[1].label;
  ctx.fillText('TIDE', cx + 122, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`${m.score[0]} – ${m.score[1]}`, cx, 42);
  ctx.fillStyle = '#ffe27a';
  ctx.font = '800 16px ui-monospace, monospace';
  ctx.fillText(`${clockLabel(m)}  ·  ${m.half === 1 ? '1ST HALF' : '2ND HALF'}`, cx, 72);

  // Right: difficulty + controls hint.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(DIFFICULTIES[m.difficulty].label, W - 28, 34);
  ctx.fillStyle = '#9db8dd';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('WASD move · SPACE pass · hold mouse shoot', W - 28, 58);
  ctx.fillText('F tackle · E switch · SHIFT sprint · P pause', W - 28, 76);

  // Possession bar under the scoreboard.
  const poss = m.stats.possession;
  const total = poss[0] + poss[1];
  const share = total > 0 ? poss[0] / total : 0.5;
  ctx.fillStyle = TEAMS[1].kit;
  roundRect(ctx, cx - 150, 88, 300, 5, 2.5); ctx.fill();
  ctx.fillStyle = TEAMS[0].kit;
  roundRect(ctx, cx - 150, 88, 300 * share, 5, 2.5); ctx.fill();

  // Commentary ticker.
  ctx.fillStyle = 'rgba(7,13,28,.95)';
  ctx.fillRect(0, 664, W, 56);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(0, 664, W, 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff7a2f';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('◉ LIVE', 28, 693);
  ctx.fillStyle = '#e8f1ff';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(m.commentary, 104, 693);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9db8dd';
  ctx.font = '700 13px system-ui, sans-serif';
  const shots = m.stats.shots;
  ctx.fillText(`SHOTS ${shots[0]}–${shots[1]} · POSSESSION ${Math.round(share * 100)}%–${Math.round((1 - share) * 100)}%`, W - 28, 693);
}

function drawBanner(ctx, m) {
  if (!m.banner) return;
  const { title, sub, t, total } = m.banner;
  const u = 1 - t / total;
  const scale = u < 0.14 ? 0.7 + (u / 0.14) * 0.3 : 1;
  const alpha = t < 0.45 ? t / 0.45 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(7,13,28,.86)';
  roundRect(ctx, -360, -66, 720, 132, 22); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(title, 0, -18);
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(sub, 0, 34);
  ctx.restore();
}

function drawParticles(ctx, m) {
  for (const pt of m.particles) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export const MENU_BUTTONS = [
  { id: 'difficulty', x: W / 2 - 330, y: 468, w: 200, h: 52 },
  { id: 'length', x: W / 2 - 100, y: 468, w: 200, h: 52 },
  { id: 'kickoff', x: W / 2 + 130, y: 468, w: 200, h: 52 },
];

function drawMenu(ctx, m, t) {
  ctx.fillStyle = 'rgba(5,10,24,.55)';
  ctx.fillRect(0, 96, W, 568);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffb347';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('★  THE LANTERN CUP FINAL  ★', W / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,140,50,.65)';
  ctx.shadowBlur = 34;
  ctx.fillText('EMBER LEAGUE', W / 2, 228);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe2ff';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('6v6 soccer under the harbour lanterns — two halves, one cup.', W / 2, 278);

  // Matchup card.
  ctx.fillStyle = 'rgba(9,18,38,.88)';
  roundRect(ctx, W / 2 - 330, 312, 660, 118, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.55)'; ctx.lineWidth = 2; ctx.stroke();
  drawCrest(ctx, TEAMS[0], W / 2 - 238, 371, 38);
  drawCrest(ctx, TEAMS[1], W / 2 + 238, 371, 38);
  ctx.fillStyle = TEAMS[0].label;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('EMBER', W / 2 - 128, 358);
  ctx.fillStyle = '#9db8dd';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('YOU · ORANGE', W / 2 - 128, 392);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('VS', W / 2, 371);
  ctx.fillStyle = TEAMS[1].label;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('TIDE', W / 2 + 128, 358);
  ctx.fillStyle = '#9db8dd';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('CPU · TEAL', W / 2 + 128, 392);

  for (const b of MENU_BUTTONS) {
    const primary = b.id === 'kickoff';
    ctx.fillStyle = primary ? '#ff7a2f' : 'rgba(255,255,255,.1)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = primary ? '#ffe3b3' : 'rgba(255,255,255,.35)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px system-ui, sans-serif';
    const label = b.id === 'difficulty' ? `LEVEL: ${DIFFICULTIES[m.difficulty].label}`
      : b.id === 'length' ? `MATCH: ${MATCH_LENGTHS[m.lengthIdx]} MIN`
      : '▶  KICK OFF';
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }

  ctx.fillStyle = '#cfe2ff';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · SPACE pass · SHIFT+SPACE through ball · hold mouse or K, release to shoot', W / 2, 562);
  ctx.fillText('F tackle · E switch player · SHIFT sprint · P pause · R rematch at full time', W / 2, 592);
  ctx.fillStyle = '#8fa9cf';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText('Throw-ins, corners, goal kicks, posts, keeper saves and a halftime side-swap — a match that can end.', W / 2, 626);
  void t;
}

function drawFulltime(ctx, m) {
  ctx.fillStyle = 'rgba(5,10,24,.62)';
  ctx.fillRect(0, 96, W, 568);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const [a, b] = m.score;
  ctx.fillStyle = '#ffb347';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('FULL TIME', W / 2, 196);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(a === b ? 'HONOURS EVEN' : a > b ? 'EMBER WIN THE CUP!' : 'TIDE WIN THE CUP', W / 2, 258);
  if (a !== b) {
    // Trophy.
    const tx = W / 2, ty = 336;
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(tx - 34, ty - 34); ctx.lineTo(tx + 34, ty - 34);
    ctx.quadraticCurveTo(tx + 32, ty + 18, tx, ty + 24);
    ctx.quadraticCurveTo(tx - 32, ty + 18, tx - 34, ty - 34);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(tx - 42, ty - 14, 16, Math.PI * 0.4, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx + 42, ty - 14, 16, Math.PI * 1.5, Math.PI * 0.6); ctx.stroke();
    ctx.fillRect(tx - 6, ty + 24, 12, 18);
    ctx.fillRect(tx - 26, ty + 42, 52, 10);
  }
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].label;
  ctx.fillText(`EMBER  ${a}`, W / 2 - 170, 452);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('–', W / 2, 452);
  ctx.fillStyle = TEAMS[1].label;
  ctx.fillText(`${b}  TIDE`, W / 2 + 170, 452);

  const poss = m.stats.possession;
  const share = poss[0] + poss[1] > 0 ? Math.round((poss[0] / (poss[0] + poss[1])) * 100) : 50;
  ctx.fillStyle = '#cfe2ff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(`Shots ${m.stats.shots[0]}–${m.stats.shots[1]} · Passes ${m.stats.passes[0]}–${m.stats.passes[1]} · Tackles ${m.stats.tackles[0]}–${m.stats.tackles[1]} · Possession ${share}%–${100 - share}%`, W / 2, 510);
  ctx.fillStyle = '#ffe3b3';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('Press R for a rematch · ENTER for the menu', W / 2, 562);
}

export function render(ctx, m, input, t) {
  drawStadium(ctx, m, t);
  drawPitch(ctx);
  drawAdBoards(ctx);
  drawAim(ctx, m, input);
  const sorted = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, m, p, t);
  drawBall(ctx, m);
  drawParticles(ctx, m);
  drawHud(ctx, m);
  if (m.state === 'menu') drawMenu(ctx, m, t);
  else if (m.state === 'fulltime') drawFulltime(ctx, m);
  else drawBanner(ctx, m);
  if (m.paused && m.state === 'play') {
    ctx.fillStyle = 'rgba(5,10,24,.55)';
    ctx.fillRect(0, 96, W, 568);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, 350);
    ctx.fillStyle = '#cfe2ff';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('P or ESC to resume', W / 2, 404);
  }
}
