// Floodlight Five — players: bodies, stamina, human control and team AI.
// One job: decide where every player runs and when they play the ball.

import { PITCH, GOAL_H, FORMATION, TEAM_SIZE } from './config.js';
import { range } from './random.js';

const WALK = 150;
const RUN = 235;
const SPRINT = 320;

export class Player {
  constructor(team, index, rng) {
    this.team = team; // 0 = home (cyan, attacks right), 1 = away
    this.index = index;
    const spot = FORMATION[index];
    this.role = spot.role;
    this.homeFx = team === 0 ? spot.x : 1 - spot.x;
    this.homeFy = spot.y;
    this.jitter = range(rng, -14, 14);
    this.resetToHome();
    this.vx = 0;
    this.vy = 0;
    this.faceX = team === 0 ? 1 : -1;
    this.faceY = 0;
    this.stamina = 100;
    this.diveT = 0; // keeper dive timer
    this.kickCooldown = 0;
  }

  get isKeeper() { return this.role === 'GK'; }

  homePos() {
    return {
      x: PITCH.x + this.homeFx * PITCH.w,
      y: PITCH.y + this.homeFy * PITCH.h,
    };
  }

  resetToHome() {
    const h = this.homePos();
    this.x = h.x;
    this.y = h.y + this.jitter;
    this.vx = 0;
    this.vy = 0;
  }

  get speedNow() { return Math.hypot(this.vx, this.vy); }

  moveToward(tx, ty, dt, effort = 1) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    const top = (effort > 1.2 ? SPRINT : effort > 0.7 ? RUN : WALK) * (0.55 + 0.45 * (this.stamina / 100));
    if (d < 3) {
      this.vx *= 0.7;
      this.vy *= 0.7;
      return;
    }
    const sp = Math.min(top, d / Math.max(dt, 0.001));
    this.vx = (dx / d) * sp;
    this.vy = (dy / d) * sp;
    this.faceX = dx / d;
    this.faceY = dy / d;
    this.applyMove(dt, effort > 1.2);
  }

  applyMove(dt, sprinting) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(PITCH.x - 20, Math.min(PITCH.right + 20, this.x));
    this.y = Math.max(PITCH.y - 14, Math.min(PITCH.bottom + 14, this.y));
    if (sprinting && this.speedNow > RUN + 10) this.stamina = Math.max(0, this.stamina - 26 * dt);
    else this.stamina = Math.min(100, this.stamina + (this.speedNow < WALK ? 9 : 3.5) * dt);
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
    if (this.diveT > 0) this.diveT -= dt;
  }
}

export function makeTeam(team, rng) {
  const players = [];
  for (let i = 0; i < TEAM_SIZE; i++) players.push(new Player(team, i, rng));
  return players;
}

// Where an AI player wants to be, given the ball and who owns it.
export function aiTarget(p, ball, mates, foes) {
  const home = p.homePos();
  const attacking = ball.owner && ball.owner.team === p.team;
  const defending = ball.owner && ball.owner.team !== p.team;
  const ballTeam = ball.owner ? ball.owner.team : -1;

  if (p.isKeeper) {
    // Keeper: shade toward the ball's line, stay near the goal mouth.
    const gx = p.team === 0 ? PITCH.x + 16 : PITCH.right - 16;
    const ty = PITCH.cy + (ball.y - PITCH.cy) * 0.42;
    const clamped = Math.max(PITCH.cy - GOAL_H / 2 + 12, Math.min(PITCH.cy + GOAL_H / 2 - 12, ty));
    // Rush a loose ball rolling close to the box.
    if (!ball.owner && Math.abs(ball.x - gx) < 120 && Math.abs(ball.y - PITCH.cy) < 120) {
      return { x: ball.x, y: ball.y, effort: 1.3 };
    }
    return { x: gx, y: clamped, effort: 0.8 };
  }

  if (ball.owner === p) return null; // carrier is handled by carrier logic

  if (attacking) {
    // Support: push toward the attacked goal, spread across the width.
    const dir = p.team === 0 ? 1 : -1;
    const push = p.role === 'FW' ? 0.30 : p.role === 'MF' ? 0.20 : 0.08;
    return {
      x: home.x + dir * PITCH.w * push + (ball.x - PITCH.cx) * 0.18,
      y: home.y + (ball.y - home.y) * 0.25,
      effort: 0.9,
    };
  }
  if (defending) {
    // Nearest two press the carrier; the rest fall back goal-side.
    const sorted = mates.filter((m) => !m.isKeeper).slice().sort((a, b) =>
      (Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y)));
    const pressRank = sorted.indexOf(p);
    if (pressRank === 0) return { x: ball.x, y: ball.y, effort: 1.35 };
    if (pressRank === 1) return { x: ball.x - (p.team === 0 ? -26 : 26), y: ball.y + (p.index % 2 ? 22 : -22), effort: 1.1 };
    const dir = p.team === 0 ? 1 : -1;
    return {
      x: home.x - dir * PITCH.w * 0.05 + (ball.x - PITCH.cx) * 0.22,
      y: home.y + (ball.y - home.y) * 0.3,
      effort: 0.9,
    };
  }
  // Loose ball: closest outfielder chases, others hold shape shifted to the ball.
  const sorted = mates.filter((m) => !m.isKeeper).slice().sort((a, b) =>
    (Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y)));
  if (sorted[0] === p) return { x: ball.x, y: ball.y, effort: 1.25 };
  void foes;
  void ballTeam;
  return {
    x: home.x + (ball.x - PITCH.cx) * 0.3,
    y: home.y + (ball.y - PITCH.cy) * 0.3,
    effort: 0.8,
  };
}

// The AI carrier: dribble at the goal, pass under pressure, shoot in range.
export function carrierDecision(p, ball, mates, foes, rng) {
  const dir = p.team === 0 ? 1 : -1;
  const goalX = p.team === 0 ? PITCH.right : PITCH.x;
  const distGoal = Math.abs(goalX - p.x);
  const nearestFoe = Math.min(...foes.filter((f) => !f.isKeeper).map((f) => Math.hypot(f.x - p.x, f.y - p.y)), 999);
  if (p.kickCooldown <= 0) {
    if (distGoal < 240 && Math.abs(p.y - PITCH.cy) < 190) {
      const aimY = PITCH.cy + (rng() < 0.5 ? -1 : 1) * range(rng, 8, GOAL_H / 2 - 14);
      return { type: 'shoot', tx: goalX + dir * 10, ty: aimY };
    }
    if (nearestFoe < 55 || rng() < 0.006) {
      // Find the most advanced open mate.
      let best = null;
      let bestScore = -1;
      for (const m of mates) {
        if (m === p || m.isKeeper) continue;
        const advance = (m.x - p.x) * dir;
        const space = Math.min(...foes.map((f) => Math.hypot(f.x - m.x, f.y - m.y)), 200);
        const score = advance + space * 0.7;
        if (score > bestScore) { bestScore = score; best = m; }
      }
      if (best) return { type: 'pass', mate: best };
    }
  }
  // Dribble: at the goal, veering away from the nearest foe.
  let ty = PITCH.cy + (p.homeFy - 0.5) * 160;
  const foe = foes.filter((f) => !f.isKeeper).sort((a, b) =>
    Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (foe && Math.hypot(foe.x - p.x, foe.y - p.y) < 90) ty += (p.y < foe.y ? -60 : 60);
  return { type: 'dribble', tx: goalX, ty, effort: nearestFoe < 80 ? 1.3 : 1.0 };
}
