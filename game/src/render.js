// Floodlight Five — all canvas drawing: stadium, pitch, players, ball, overlays.
// One job: turn match state into pixels; it never changes the state.

import { VIEW_W, VIEW_H, PITCH, GOAL_H, GOAL_DEPTH, COLORS, HOME_NAME, AWAY_NAME } from './config.js';
import { makeRng } from './random.js';

// Pre-rendered crowd: two stands of tiny seats, drawn once to an offscreen canvas.
function buildStands() {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d');
  g.fillStyle = COLORS.night;
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  const rng = makeRng(20261208);
  // Bowl bands above and below the pitch.
  for (const band of [[0, PITCH.y - 26], [PITCH.bottom + 26, VIEW_H]]) {
    g.fillStyle = COLORS.stand;
    g.fillRect(0, band[0], VIEW_W, band[1] - band[0]);
    for (let y = band[0] + 8; y < band[1] - 6; y += 11) {
      for (let x = 8; x < VIEW_W - 6; x += 11) {
        const r = rng();
        g.fillStyle = r < 0.12 ? COLORS.gold : r < 0.5 ? COLORS.standSeatA : COLORS.standSeatB;
        g.fillRect(x + rng() * 3, y + rng() * 3, 6, 6);
      }
    }
  }
  // Side aprons.
  g.fillStyle = COLORS.stand;
  g.fillRect(0, PITCH.y - 26, PITCH.x - 26, PITCH.h + 52);
  g.fillRect(PITCH.right + 26, PITCH.y - 26, VIEW_W - PITCH.right - 26, PITCH.h + 52);
  return c;
}

let standsCache = null;

export class Effects {
  constructor() {
    this.parts = [];
  }

  burst(x, y, colors, n = 70, power = 320) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * power;
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 130,
        life: 0.9 + Math.random() * 0.9,
        t: 0,
        color: colors[i % colors.length],
        size: 3 + Math.random() * 4,
      });
    }
  }

  update(dt) {
    for (const p of this.parts) {
      p.t += dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
  }

  draw(g) {
    for (const p of this.parts) {
      g.globalAlpha = Math.max(0, 1 - p.t / p.life);
      g.fillStyle = p.color;
      g.fillRect(p.x, p.y, p.size, p.size * 0.62);
    }
    g.globalAlpha = 1;
  }
}

function drawPitch(g) {
  // Turf stripes.
  const stripes = 12;
  const sw = PITCH.w / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? COLORS.turfA : COLORS.turfB;
    g.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
  }
  // Floodlight wash: soft radial glows from the four corners.
  for (const [fx, fy] of [[PITCH.x, PITCH.y], [PITCH.right, PITCH.y], [PITCH.x, PITCH.bottom], [PITCH.right, PITCH.bottom]]) {
    const grad = g.createRadialGradient(fx, fy, 40, fx, fy, 620);
    grad.addColorStop(0, COLORS.flood);
    grad.addColorStop(1, 'rgba(190,220,255,0)');
    g.fillStyle = grad;
    g.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  }
  // Markings.
  g.strokeStyle = COLORS.line;
  g.lineWidth = 3;
  g.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  g.beginPath();
  g.moveTo(PITCH.cx, PITCH.y);
  g.lineTo(PITCH.cx, PITCH.bottom);
  g.stroke();
  g.beginPath();
  g.arc(PITCH.cx, PITCH.cy, 74, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = COLORS.line;
  g.beginPath();
  g.arc(PITCH.cx, PITCH.cy, 4.5, 0, Math.PI * 2);
  g.fill();
  // Boxes and spots, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    g.strokeRect(Math.min(gx, gx + dir * 150), PITCH.cy - 150, 150, 300); // penalty box
    g.strokeRect(Math.min(gx, gx + dir * 58), PITCH.cy - 84, 58, 168); // six-yard box
    g.beginPath();
    g.arc(gx + dir * 108, PITCH.cy, 4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(gx + dir * 150, PITCH.cy, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93, false);
    g.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.bottom]) {
      g.beginPath();
      g.arc(gx, cy, 14, 0, Math.PI * 2);
      g.stroke();
    }
    // Goal frame + net.
    const nx = side === 0 ? gx - GOAL_DEPTH : gx;
    g.fillStyle = 'rgba(226,232,240,0.20)';
    g.fillRect(nx, PITCH.cy - GOAL_H / 2, GOAL_DEPTH, GOAL_H);
    g.strokeStyle = 'rgba(226,232,240,0.55)';
    g.lineWidth = 1.4;
    for (let i = 0; i <= 4; i++) {
      const yy = PITCH.cy - GOAL_H / 2 + (GOAL_H / 4) * i;
      g.beginPath(); g.moveTo(nx, yy); g.lineTo(nx + GOAL_DEPTH, yy); g.stroke();
    }
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(gx, PITCH.cy - GOAL_H / 2);
    g.lineTo(gx, PITCH.cy + GOAL_H / 2);
    g.stroke();
  }
}

function drawPlayer(g, p, isActive, time) {
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.30)';
  g.beginPath();
  g.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
  g.fill();
  const diving = p.diveT > 0;
  const stretch = diving ? 1.5 : 1;
  const bob = p.speedNow > 12 ? Math.sin(time * 16 + p.index * 1.7) * 1.6 : 0;
  g.save();
  g.translate(p.x, p.y + bob);
  g.scale(stretch, 1);
  // Kit body.
  const kit = p.isKeeper
    ? (p.team === 0 ? COLORS.keeperHome : COLORS.keeperAway)
    : (p.team === 0 ? COLORS.home : COLORS.away);
  const dark = p.team === 0 ? COLORS.homeDark : COLORS.awayDark;
  g.fillStyle = kit;
  g.beginPath();
  g.arc(0, 0, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = dark;
  g.fillRect(-13, 3, 26, 6); // shorts band
  // Head.
  g.fillStyle = '#f2c9a0';
  g.beginPath();
  g.arc(0, -2, 5.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // Direction nose.
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(p.x + p.faceX * 10, p.y + p.faceY * 10 + bob);
  g.lineTo(p.x + p.faceX * 17, p.y + p.faceY * 17 + bob);
  g.stroke();
  if (isActive) {
    // Selection ring + stamina arc.
    g.strokeStyle = COLORS.gold;
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(p.x, p.y + bob, 19, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    g.lineWidth = 3.4;
    g.beginPath();
    g.arc(p.x, p.y + bob, 22.5, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    g.stroke();
  }
}

function drawBall(g, ball) {
  // Ground shadow shrinks as the ball rises.
  const shScale = Math.max(0.35, 1 - ball.z / 260);
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.beginPath();
  g.ellipse(ball.x, ball.y + 9, 11 * shScale + 3, 4.5 * shScale + 1.5, 0, 0, Math.PI * 2);
  g.fill();
  const r = ball.radius * (1 + ball.z / 300);
  const y = ball.y - ball.z;
  g.fillStyle = COLORS.ball;
  g.beginPath();
  g.arc(ball.x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,0.35)';
  g.lineWidth = 1.2;
  g.stroke();
  // Pentagon patches rotating with spin.
  g.fillStyle = '#0f172a';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    g.beginPath();
    g.arc(ball.x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.20, 0, Math.PI * 2);
    g.fill();
  }
}

function banner(g, title, sub, accent) {
  g.fillStyle = 'rgba(4,8,20,0.62)';
  g.fillRect(0, VIEW_H / 2 - 92, VIEW_W, 184);
  g.fillStyle = accent;
  g.font = '900 64px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(title, VIEW_W / 2, VIEW_H / 2 - 6);
  g.fillStyle = COLORS.ink;
  g.font = '600 24px system-ui, sans-serif';
  g.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 42);
  g.textAlign = 'left';
}

export function drawScene(g, match, effects, time) {
  if (!standsCache) standsCache = buildStands();
  g.drawImage(standsCache, 0, 0);
  drawPitch(g);
  // Players sorted by y so lower ones overlap naturally.
  const active = match.phase === 'play' ? match.activePlayer() : null;
  const sorted = match.allPlayers.slice().sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(g, p, p === active, time);
  drawBall(g, match.ball);
  effects.draw(g);

  if (match.phase === 'title') {
    banner(g, 'FLOODLIGHT FIVE', 'Neon Night League — press any key to kick off', COLORS.gold);
  } else if (match.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(match.phaseT));
    g.fillStyle = 'rgba(4,8,20,0.45)';
    g.beginPath();
    g.arc(PITCH.cx, PITCH.cy, 58, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '900 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(n), PITCH.cx, PITCH.cy + 22);
    g.textAlign = 'left';
  } else if (match.phase === 'goal') {
    const scorer = match.lastScorer === 0 ? HOME_NAME : AWAY_NAME;
    banner(g, 'GOAL!', `${scorer} score — ${match.score[0]} : ${match.score[1]}`, match.lastScorer === 0 ? COLORS.home : COLORS.away);
  } else if (match.phase === 'fulltime') {
    const [h, a] = match.score;
    const verdict = h > a ? `${HOME_NAME} WIN` : a > h ? `${AWAY_NAME} WIN` : 'HONOURS EVEN — A DRAW';
    banner(g, 'FULL TIME', `${HOME_NAME} ${h} : ${a} ${AWAY_NAME} — ${verdict} · press R to play again`, COLORS.gold);
  }
  // Shot charge meter above the carrier.
  if (match.phase === 'play' && match.charge > 0.02 && match.ball.owner) {
    const o = match.ball.owner;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(o.x - 26, o.y - 42, 52, 7);
    g.fillStyle = match.charge < 0.6 ? '#4ade80' : match.charge < 0.9 ? COLORS.gold : '#f87171';
    g.fillRect(o.x - 26, o.y - 42, 52 * match.charge, 7);
  }
}
