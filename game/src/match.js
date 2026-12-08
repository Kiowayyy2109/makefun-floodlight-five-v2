// Floodlight Five — the match: phases, clock, score, rules and ball play.
// One job: own the game state and advance it one tick at a time.

import { PITCH, GOAL_H, GOAL_DEPTH, MATCH_SECONDS, COUNTDOWN_SECONDS } from './config.js';
import { Ball } from './ball.js';
import { makeTeam, aiTarget, carrierDecision } from './players.js';
import { makeRng } from './random.js';

export class Match {
  constructor(seed = 1, sound = null) {
    this.rng = makeRng(seed);
    this.sound = sound;
    this.ball = new Ball();
    this.teams = [makeTeam(0, this.rng), makeTeam(1, this.rng)];
    this.phase = 'title'; // title -> countdown -> play -> goal -> play ... -> fulltime
    this.phaseT = 0;
    this.clock = 0;
    this.score = [0, 0];
    this.charge = 0; // human shot charge 0..1 while the shoot key is held
    this.wasShoot = false;
    this.wasPass = false;
    this.lastScorer = -1;
    this.events = [];
    this.kickoffTeam = 0;
    this.setupKickoff(0);
  }

  get allPlayers() {
    return [...this.teams[0], ...this.teams[1]];
  }

  // The human-controlled player: the carrier, else the home player nearest the ball.
  activePlayer() {
    if (this.ball.owner && this.ball.owner.team === 0) return this.ball.owner;
    let best = null;
    let bd = Infinity;
    for (const p of this.teams[0]) {
      if (p.isKeeper) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  setupKickoff(team) {
    this.kickoffTeam = team;
    for (const t of this.teams) for (const p of t) { p.resetToHome(); p.stamina = Math.min(100, p.stamina + 30); }
    this.ball.reset(PITCH.cx, PITCH.cy);
    // Kickoff taker stands over the ball.
    const taker = this.teams[team][3];
    taker.x = PITCH.cx - (team === 0 ? 16 : -16);
    taker.y = PITCH.cy;
    this.ball.owner = null;
  }

  startMatch() {
    this.score = [0, 0];
    this.clock = 0;
    this.setupKickoff(0);
    this.phase = 'countdown';
    this.phaseT = COUNTDOWN_SECONDS;
    this.events.push({ type: 'whistle', times: 1 });
  }

  restart() {
    this.startMatch();
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  update(dt, input) {
    this.phaseT -= dt;
    switch (this.phase) {
      case 'title':
        if (input.anyKey) { this.startMatch(); }
        break;
      case 'countdown':
        this.idlePlayers(dt);
        if (this.phaseT <= 0) { this.phase = 'play'; this.emit('whistle', { times: 1 }); }
        break;
      case 'play':
        this.clock += dt;
        this.playTick(dt, input);
        if (this.clock >= MATCH_SECONDS) {
          this.phase = 'fulltime';
          this.phaseT = 999;
          this.emit('whistle', { times: 3 });
        }
        break;
      case 'goal':
        this.celebrateTick(dt);
        if (this.phaseT <= 0) {
          this.setupKickoff(1 - this.lastScorer);
          this.phase = 'countdown';
          this.phaseT = 1.2;
        }
        break;
      case 'fulltime':
        this.idlePlayers(dt);
        if (input.restart) this.restart();
        break;
    }
  }

  idlePlayers(dt) {
    // Gentle drift back to formation while the ball is dead.
    for (const t of this.teams) for (const p of t) {
      const h = p.homePos();
      p.moveToward(h.x, h.y + p.jitter, dt, 0.5);
    }
    this.ball.update(dt);
  }

  celebrateTick(dt) {
    for (const t of this.teams) for (const p of t) {
      if (p.team === this.lastScorer && !p.isKeeper) {
        // Scorer's team bounces around the ball.
        p.moveToward(this.ball.x + Math.sin(this.clock * 6 + p.index * 2) * 40, this.ball.y + Math.cos(this.clock * 5 + p.index) * 30, dt, 1.1);
      } else {
        const h = p.homePos();
        p.moveToward(h.x, h.y, dt, 0.5);
      }
    }
    this.ball.update(dt);
  }

  playTick(dt, input) {
    const ball = this.ball;
    const active = this.activePlayer();

    // --- human player ---
    if (active) this.controlHuman(active, dt, input);

    // --- AI for everyone else ---
    for (const team of [0, 1]) {
      for (const p of this.teams[team]) {
        if (p === active && team === 0) continue;
        if (ball.owner === p && team === 1) {
          const d = carrierDecision(p, ball, this.teams[team], this.teams[1 - team], this.rng);
          this.applyCarrier(p, d, dt);
        } else if (ball.owner === p && team === 0) {
          // Human carrier is steered by controlHuman already.
        } else {
          const t = aiTarget(p, ball, this.teams[team], this.teams[1 - team]);
          if (t) p.moveToward(t.x, t.y, dt, t.effort);
          else p.applyMove(dt, false);
        }
      }
    }

    // --- keeper dive saves ---
    this.keeperSaves(dt);

    // --- ball ---
    const ev = ball.update(dt);
    if (ev === 'bounce') this.emit('bounce');

    // --- loose ball pickup / tackles ---
    if (!ball.owner && ball.z < 26) {
      for (const p of this.allPlayers) {
        if (p.kickCooldown > 0) continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < 19) {
          if (p.isKeeper && Math.abs(p.x - (p.team === 0 ? PITCH.x : PITCH.right)) < 60) {
            // Keeper gathers: punt it upfield.
            ball.owner = null;
            ball.strike(p.team === 0 ? PITCH.cx + 160 : PITCH.cx - 160, PITCH.cy + (this.rng() - 0.5) * 260, 620, 0.5);
            p.kickCooldown = 0.6;
            this.emit('kick', { power: 0.7 });
          } else {
            ball.owner = p;
          }
          break;
        }
      }
    }

    // --- goals and boundaries ---
    this.checkBoundaries(dt);
  }

  controlHuman(p, dt, input) {
    const ball = this.ball;
    const ax = input.axis();
    const sprinting = input.sprint && p.stamina > 4;
    if (ax.x !== 0 || ax.y !== 0) {
      const speed = sprinting ? 320 : 235;
      p.vx = ax.x * speed * (0.55 + 0.45 * (p.stamina / 100));
      p.vy = ax.y * speed * (0.55 + 0.45 * (p.stamina / 100));
      p.faceX = ax.x || p.faceX;
      p.faceY = ax.y;
      if (ax.x !== 0 && ax.y === 0) p.faceY = 0;
      p.applyMove(dt, sprinting);
    } else {
      p.vx *= 0.7; p.vy *= 0.7;
      p.applyMove(dt, false);
    }

    if (ball.owner === p) {
      // Face the mouse aim while carrying.
      const dx = input.mouse.x - p.x;
      const dy = input.mouse.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.faceX = dx / d;
      p.faceY = dy / d;

      // Pass on a fresh press.
      if (input.pass && !this.wasPass) {
        const mate = this.bestPassTarget(p, input);
        if (mate) {
          const lead = 0.32;
          ball.strike(mate.x + mate.vx * lead, mate.y + mate.vy * lead, 560, 0.06);
          p.kickCooldown = 0.25;
          this.emit('kick', { power: 0.45 });
        }
      }
      // Shoot: hold to charge, release to fire.
      if (input.shoot) {
        this.charge = Math.min(1, this.charge + dt * 1.6);
      } else if (this.wasShoot && this.charge > 0.08) {
        const power = 640 + this.charge * 520;
        ball.strike(input.mouse.x, input.mouse.y, power, 0.12 + this.charge * 0.3);
        p.kickCooldown = 0.35;
        this.emit('kick', { power: 0.6 + this.charge * 0.4 });
        this.charge = 0;
      } else {
        this.charge = 0;
      }
    } else {
      this.charge = 0;
      // Tackle: press pass near a foe carrier to poke the ball loose.
      if (input.pass && !this.wasPass && ball.owner && ball.owner.team === 1) {
        const d = Math.hypot(p.x - ball.owner.x, p.y - ball.owner.y);
        if (d < 30) {
          ball.owner = null;
          ball.nudge(p.faceX * 190, p.faceY * 190);
          p.kickCooldown = 0.3;
          this.emit('kick', { power: 0.3 });
        }
      }
    }
    this.wasPass = input.pass;
    this.wasShoot = input.shoot;
  }

  bestPassTarget(p, input) {
    // The mate closest to the aim direction from the carrier.
    let best = null;
    let bestScore = -Infinity;
    for (const m of this.teams[0]) {
      if (m === p || m.isKeeper) continue;
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ax = input.mouse.x - p.x;
      const ay = input.mouse.y - p.y;
      const ad = Math.hypot(ax, ay) || 1;
      const align = (dx / dist) * (ax / ad) + (dy / dist) * (ay / ad);
      const score = align * 2 - dist / 900;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  applyCarrier(p, d, dt) {
    const ball = this.ball;
    if (!d) return;
    if (d.type === 'shoot') {
      ball.strike(d.tx, d.ty, 880, 0.22);
      p.kickCooldown = 0.8;
      this.emit('kick', { power: 0.85 });
    } else if (d.type === 'pass') {
      const m = d.mate;
      ball.strike(m.x + m.vx * 0.3, m.y + m.vy * 0.3, 540, 0.05);
      p.kickCooldown = 0.6;
      this.emit('kick', { power: 0.4 });
    } else {
      p.moveToward(d.tx, d.ty, dt, d.effort);
    }
  }

  keeperSaves(dt) {
    const ball = this.ball;
    if (ball.owner || ball.z > 60) return;
    for (const team of [0, 1]) {
      const keeper = this.teams[team][0];
      const goalX = team === 0 ? PITCH.x : PITCH.right;
      const towardGoal = team === 0 ? ball.vx < -140 : ball.vx > 140;
      if (!towardGoal) continue;
      if (Math.abs(ball.x - goalX) > 90) continue;
      if (Math.abs(ball.y - PITCH.cy) > GOAL_H / 2 + 30) continue;
      const d = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
      if (d < 34 && keeper.diveT <= 0) {
        keeper.diveT = 0.5;
        ball.vx = -ball.vx * 0.45 + (team === 0 ? 160 : -160);
        ball.vy += (this.rng() - 0.5) * 320;
        ball.vz = 190;
        ball.z = Math.max(ball.z, 4);
        this.emit('save', { x: ball.x, y: ball.y });
        this.emit('kick', { power: 0.5 });
      }
    }
    void dt;
  }

  checkBoundaries() {
    const ball = this.ball;
    const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL_H / 2;
    // Goals.
    if (ball.x < PITCH.x - GOAL_DEPTH + 8 && inMouth && ball.z < 62) return this.goal(1);
    if (ball.x > PITCH.right + GOAL_DEPTH - 8 && inMouth && ball.z < 62) return this.goal(0);
    // Over the bar / behind the goal: goal kick to the defending keeper's team.
    if (ball.x < PITCH.x - GOAL_DEPTH - 6 || ball.x > PITCH.right + GOAL_DEPTH + 6) {
      const defending = ball.x < PITCH.cx ? 0 : 1;
      const gx = defending === 0 ? PITCH.x + 90 : PITCH.right - 90;
      ball.reset(gx, PITCH.cy + (this.rng() - 0.5) * 120);
      return;
    }
    // Side lines: throw-in, ball placed on the line, nearest foe backs off.
    if (ball.y < PITCH.y - 6 || ball.y > PITCH.bottom + 6) {
      ball.y = Math.max(PITCH.y + 4, Math.min(PITCH.bottom - 4, ball.y));
      ball.x = Math.max(PITCH.x + 10, Math.min(PITCH.right - 10, ball.x));
      ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0; ball.owner = null;
    }
    // Ball stuck against a line inside play: clamp softly.
    if (!ball.owner) {
      if (ball.y < PITCH.y + 8 && ball.vy < 0 && !inMouth) ball.vy = -ball.vy * 0.4;
      if (ball.y > PITCH.bottom - 8 && ball.vy > 0) ball.vy = -ball.vy * 0.4;
      if (ball.x < PITCH.x + 6 && ball.vx < 0 && !inMouth) ball.vx = -ball.vx * 0.4;
      if (ball.x > PITCH.right - 6 && ball.vx > 0 && !inMouth) ball.vx = -ball.vx * 0.4;
    }
  }

  goal(team) {
    this.score[team] += 1;
    this.lastScorer = team;
    this.phase = 'goal';
    this.phaseT = 2.6;
    this.ball.owner = null;
    this.emit('goal', { team, x: this.ball.x, y: this.ball.y });
    this.emit('whistle', { times: 1 });
  }
}
