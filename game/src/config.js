// Solaris Cup — shared tuning constants.
// One job: every number the game balances on, in one place.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Pitch rectangle (goal lines at x = 70 and x = 1210, centre y = 360).
export const PITCH = { x: 70, y: 84, w: 1140, h: 552 };
export const PITCH_CX = PITCH.x + PITCH.w / 2; // 640
export const PITCH_CY = PITCH.y + PITCH.h / 2; // 360
export const GOAL = { halfHeight: 70, depth: 26 }; // mouth: y 290..430

// A match lasts 2:00 of real time, shown on the clock as a full 90 minutes.
export const MATCH_SECONDS = 120;

// Ball physics tuning.
export const GRAVITY = 980; // px/s^2, pulls the ball's height (z) back down
export const BALL_RADIUS = 9;
export const BALL_BOUNCE = 0.55; // vertical speed kept after a bounce
export const BALL_ROLL_FRICTION = 0.55; // horizontal speed kept per second on the ground
export const BALL_AIR_DRAG = 0.12;

// Players.
export const PLAYER_RADIUS = 13;
export const TEAM_SIZE = 5; // 5v5: GK + 2 DEF + 1 MID + 1 FWD
export const SPEEDS = { GK: 195, DEF: 210, MID: 224, FWD: 240 };
export const STAMINA = {
  drainSprint: 22, // per second while sprinting
  drainPress: 14, // per second while pressing without the ball
  regenJog: 11, // per second while jogging
  minSpeedFactor: 0.72, // slowest a gassed player moves
};

export const SHOT = {
  minSpeed: 380,
  maxSpeed: 800,
  lobVz: 320, // height speed of a fully charged rising shot
  chargeTime: 0.9, // seconds holding shoot to reach full power
};
export const PASS = { speed: 560, hopVz: 70 };

// Fictional teams. No real club, no commercial game is copied.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'SOLARIS FC',
    short: 'SOL',
    jersey: '#2563eb', // royal blue
    jerseyTrim: '#fbbf24', // gold
    shorts: '#1e3a8a',
    socks: '#fbbf24',
    numberColor: '#ffffff',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'VERDANT UNITED',
    short: 'VER',
    jersey: '#dc2626', // red
    jerseyTrim: '#ffffff', // white
    shorts: '#7f1d1d',
    socks: '#ffffff',
    numberColor: '#ffffff',
    attacksRight: false,
  },
};

// Seeded RNG (mulberry32) so staged screenshots are deterministic.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
