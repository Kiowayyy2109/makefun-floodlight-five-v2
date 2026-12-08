// Floodlight Five — boot, the frame loop, the HUD and screenshot scenes.
// One job: wire input + match + render together and drive the clock.

import { VIEW_W, VIEW_H, MATCH_SECONDS } from './config.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { SoundKit } from './audio.js';
import { drawScene, Effects } from './render.js';

const canvas = document.getElementById('stage');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const g = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotMode = params.get('shot');

const sound = new SoundKit();
const input = new Input(canvas);
const match = new Match(seed, sound);
const effects = new Effects();

const el = {
  homeScore: document.getElementById('home-score'),
  awayScore: document.getElementById('away-score'),
  clock: document.getElementById('clock'),
  phase: document.getElementById('phase-label'),
  stamina: document.getElementById('stamina-fill'),
  message: document.getElementById('message'),
};

function fmtClock(s) {
  const t = Math.max(0, Math.min(MATCH_SECONDS, Math.floor(s)));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function syncHud() {
  el.homeScore.textContent = String(match.score[0]);
  el.awayScore.textContent = String(match.score[1]);
  el.clock.textContent = fmtClock(match.clock);
  const active = match.activePlayer();
  el.stamina.style.width = `${active ? Math.round(active.stamina) : 0}%`;
  const labels = {
    title: 'NEON NIGHT LEAGUE',
    countdown: 'KICK OFF',
    play: 'LIVE',
    goal: 'GOAL',
    fulltime: 'FULL TIME',
  };
  el.phase.textContent = labels[match.phase] || '';
  el.message.textContent =
    match.phase === 'title' ? 'Press any key — WASD move · mouse aim · J pass · hold K shoot · Shift sprint' :
    match.phase === 'fulltime' ? 'Press R for a rematch' : '';
}

function handleEvents() {
  for (const ev of match.drainEvents()) {
    if (ev.type === 'goal') {
      effects.burst(ev.x, ev.y, ['#fbbf24', '#22d3ee', '#f471b5', '#f8fafc'], 110, 380);
      sound.cheer();
    } else if (ev.type === 'save') {
      effects.burst(ev.x, ev.y, ['#f8fafc', '#a3e635'], 26, 200);
      sound.groan();
    } else if (ev.type === 'whistle') {
      sound.whistle(ev.times || 1);
    } else if (ev.type === 'kick') {
      sound.kick(ev.power || 0.5);
    } else if (ev.type === 'bounce') {
      sound.bounce();
    }
  }
}

// --- Screenshot scenes: deterministic set-ups the maker renders for the entry.
function arrangeShotScene() {
  const P = { cx: 640, cy: 390 };
  if (shotMode === 'play') {
    match.phase = 'play';
    match.clock = 63;
    match.score = [1, 0];
    const home = match.teams[0];
    const away = match.teams[1];
    // Home forward carries the ball up the right channel; a mate makes a run.
    const fw = home[4];
    fw.x = 830; fw.y = 350; fw.faceX = 1; fw.faceY = -0.2; fw.stamina = 72;
    match.ball.owner = fw;
    match.ball.x = fw.x + 17; match.ball.y = fw.y - 3;
    home[3].x = 700; home[3].y = 500; home[3].stamina = 88; // midfielder support
    home[1].x = 350; home[1].y = 250;
    home[2].x = 330; home[2].y = 540;
    home[0].x = 118; home[0].y = 380;
    // Away: two pressing, keeper set on his line.
    away[3].x = 905; away[3].y = 300; away[3].faceX = -1;
    away[4].x = 950; away[4].y = 430; away[4].faceX = -1;
    away[1].x = 1010; away[1].y = 250;
    away[2].x = 1000; away[2].y = 560;
    away[0].x = 1170; away[0].y = 360;
    void P;
  } else if (shotMode === 'goal') {
    match.phase = 'goal';
    match.phaseT = 2.6;
    match.clock = 121;
    match.score = [2, 1];
    match.lastScorer = 0;
    match.ball.reset(1215, 385);
    const scorer = match.teams[0][4];
    scorer.x = 1120; scorer.y = 350; scorer.faceX = 1;
    match.teams[0][3].x = 1010; match.teams[0][3].y = 430;
    match.teams[1][0].x = 1150; match.teams[1][0].y = 470; match.teams[1][0].diveT = 0.4;
    effects.burst(1200, 380, ['#fbbf24', '#22d3ee', '#f8fafc', '#f471b5'], 130, 400);
    effects.burst(1080, 300, ['#22d3ee', '#fbbf24'], 60, 300);
  } else if (shotMode === 'end') {
    match.phase = 'fulltime';
    match.clock = MATCH_SECONDS;
    match.score = [2, 1];
  }
  // 'start' keeps the title phase the constructor set up.
}

if (shotMode) arrangeShotScene();

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
  last = now;
  elapsed += dt;
  if (!shotMode) {
    match.update(dt, input);
    handleEvents();
  }
  effects.update(dt);
  drawScene(g, match, effects, elapsed);
  syncHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
