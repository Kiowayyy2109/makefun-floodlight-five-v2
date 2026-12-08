// Floodlight Five — shared constants: pitch geometry, colours, match shape.
// One job: every other module reads its numbers from here.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Pitch rectangle inside the stadium bowl (pixels, canvas coordinates).
export const PITCH = {
  x: 90,
  y: 110,
  w: 1100,
  h: 560,
};
PITCH.right = PITCH.x + PITCH.w;
PITCH.bottom = PITCH.y + PITCH.h;
PITCH.cx = PITCH.x + PITCH.w / 2;
PITCH.cy = PITCH.y + PITCH.h / 2;

// Goal mouth height (along y) and depth (behind the line).
export const GOAL_H = 150;
export const GOAL_DEPTH = 26;

export const TEAM_SIZE = 5; // keeper + 4 outfield
export const MATCH_SECONDS = 150; // one flowing half, then full time
export const COUNTDOWN_SECONDS = 3;

export const COLORS = {
  night: '#070d1f',
  stand: '#0d1730',
  standSeatA: '#16224a',
  standSeatB: '#1b2a58',
  turfA: '#1d7a3f',
  turfB: '#176534',
  turfGlow: '#2c9e57',
  line: 'rgba(240,248,255,0.92)',
  home: '#22d3ee', // cyan kits
  homeDark: '#0e7490',
  away: '#f471b5', // magenta kits
  awayDark: '#be185d',
  keeperHome: '#facc15',
  keeperAway: '#a3e635',
  ball: '#f8fafc',
  flood: 'rgba(190,220,255,0.16)',
  gold: '#fbbf24',
  ink: '#e2e8f0',
};

export const HOME_NAME = 'CYAN COMETS';
export const AWAY_NAME = 'MAGENTA METEORS';

// Formation spots as fractions of the pitch (x from own goal, y across).
// Home defends the left goal and attacks right; away mirrors.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.46, y: 0.50 },
  { role: 'FW', x: 0.66, y: 0.42 },
];
