// Solaris Cup — the main loop.
// One job: wire every module together, run the fixed-timestep loop, draw the
// frame, and stage the four deterministic screenshots (?shot=…&seed=…).
import { CANVAS_H, CANVAS_W, GOAL, MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY, makeRng } from './config.js';
import { createBall, drawBall, kickBall, stepBall } from './ballPhysics.js';
import { drawPitch, shakeNet } from './pitch.js';
import { createGame, resetKickoff, resetMatch, stepMatch } from './matchEngine.js';
import { applyControls, createControls } from './controls.js';
import { drawPlayers, stepPlayers } from './players.js';
import { stepTeamAI } from './teamAI.js';
import { drawCrowd, initCrowd, spawnConfetti, stepConfetti } from './crowd.js';
import { drawBanner, drawFullTime, drawPowerBar, drawScoreboard, drawStaminaBar, drawToast } from './hud.js';
import { playCheer, playKick, playPost, playWhistle, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot'); // kickoff | attack | goal | fulltime
const auto = params.get('auto') === '1' || shot !== null;

const G = createGame();
G.controls = createControls(canvas);
G.autoPilot = auto;
G.audioKick = (p) => playKick(p);
window.__game = G;

canvas.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);
initCrowd(seed);
resetKickoff(G, false);
G.bannerText = 'KICK OFF';
G.bannerSub = 'SOLARIS FC  vs  VERDANT UNITED';
G.bannerT = 1.4;

function consumeEvents() {
  for (const ev of G.events) {
    if (ev === 'goal') {
      playCheer();
      playWhistle('goal');
      spawnConfetti(PITCH_CX, 200, 160);
    } else if (ev === 'post') {
      playPost();
    } else if (ev === 'whistle-fulltime') {
      playWhistle('fulltime');
    }
  }
  G.events.length = 0;
}

// Simulate `seconds` of autopilot play at fixed steps (deterministic staging).
function simulate(seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    stepMatch(G, 1 / 60);
    stepTeamAI(G, 1 / 60);
    stepPlayers(G, 1 / 60);
    stepBall(G.ball, 1 / 60);
    consumeEvents();
  }
}

function stageShot(kind) {
  const rng = makeRng(seed);
  if (kind === 'action') {
    // A clean cover frame, staged by hand: SOLARIS builds an attack, the
    // ball is mid-pass from the midfielder to the forward, both teams in
    // shape, 0-0 at 00:24. No simulation luck involved.
    resetKickoff(G, false);
    G.state = 'playing';
    G.stateT = 0;
    G.clock = 24;
    G.bannerText = null;
    const place = (team, role, x, y) => {
      const p = G.players.find((q) => q.team === team && q.role === role && (role !== 'DEF' || q.num === (y < 360 ? 2 : 5)));
      p.x = x; p.y = y; p.tx = x; p.ty = y;
      return p;
    };
    place('home', 'GK', 100, 360);
    place('home', 'DEF', 300, 230);
    place('home', 'DEF', 300, 490);
    const mid = place('home', 'MID', 620, 360);
    const fwd = place('home', 'FWD', 900, 330);
    place('away', 'GK', 1180, 360);
    place('away', 'DEF', 980, 250);
    place('away', 'DEF', 980, 470);
    place('away', 'MID', 760, 430);
    place('away', 'FWD', 520, 300);
    G.active = mid;
    G.passTarget = fwd;
    G.carrier = null;
    G.ball.x = 620; G.ball.y = 360; G.ball.z = 0;
    kickBall(G.ball, 900, 330, 560, 70);
    for (let i = 0; i < 12; i++) stepBall(G.ball, 1 / 60);
    G.crowdExcitement = 0.15;
  } else if (kind === 'attack') {
    // A rising shot: SOLARIS forward drives at goal and lets fly.
    simulate(6);
    const fwd = G.players.find((p) => p.team === 'home' && p.role === 'FWD');
    const gk = G.players.find((p) => p.team === 'away' && p.role === 'GK');
    fwd.x = 850; fwd.y = 330; fwd.tx = 850; fwd.ty = 330;
    G.ball.x = 862; G.ball.y = 332; G.ball.z = 0;
    G.carrier = null;
    G.ball.lastTouch = 'home';
    kickBall(G.ball, PITCH.x + PITCH.w, PITCH_CY + 45, 700, 340, 0.1);
    G.stats.shots.home += 1;
    gk.x = PITCH.x + PITCH.w - 16;
    gk.y = PITCH_CY;
    gk.tx = PITCH.x + PITCH.w - 16;
    gk.ty = PITCH_CY + 45; // keeper dives at the bottom corner
    gk.sprint = true;
    G.controls.charging = true;
    G.controls.charge = 0.85; // the power bar shows in the shot
    for (let i = 0; i < 12; i++) {
      stepBall(G.ball, 1 / 60);
      stepPlayers(G, 1 / 60);
    }
    G.controls.charging = true;
    G.controls.charge = 0.85;
  } else if (kind === 'goal') {
    // Right after the ball crossed the line: net shaking, crowd up, GOAL!
    simulate(5);
    G.score.home = 1;
    G.score.away = 0;
    G.clock = 41; // a goal in the 30th minute reads like a real match
    G.ball.x = PITCH.x + PITCH.w + 12;
    G.ball.y = PITCH_CY - 20;
    G.ball.z = 0;
    G.ball.vx = 0; G.ball.vy = 0; G.ball.vz = 0;
    G.ball.trail.length = 0;
    G.carrier = null;
    G.state = 'goal';
    G.stateT = 1.4;
    G.bannerText = 'GOAL!';
    G.bannerSub = 'SOLARIS FC';
    G.bannerColor = '#fbbf24';
    G.bannerT = 2.6;
    G.crowdExcitement = 1;
    shakeNet(1);
    spawnConfetti(PITCH_CX, 200, 160);
    // Celebrating players near the box.
    const fwd = G.players.find((p) => p.team === 'home' && p.role === 'FWD');
    fwd.x = PITCH.x + PITCH.w - 120; fwd.y = PITCH_CY - 40;
    const mid = G.players.find((p) => p.team === 'home' && p.role === 'MID');
    mid.x = PITCH.x + PITCH.w - 190; mid.y = PITCH_CY + 50;
  } else if (kind === 'fulltime') {
    // The final whistle has gone: 2-1, stats filled in, Play Again showing.
    simulate(4);
    G.clock = MATCH_SECONDS;
    G.score.home = 2;
    G.score.away = 1;
    G.stats.possTicks = { home: 3240, away: 2760 };
    G.stats.shots = { home: 8, away: 5 };
    G.stats.passes = { home: 34, away: 29 };
    G.state = 'fulltime';
    G.stateT = 0;
    G.bannerText = null;
  }
  G.shotFrozen = true; // hold the staged frame steady for the screenshot
  window.__shotReady = true;
}

if (shot) {
  try {
    stageShot(shot);
  } catch (err) {
    window.__errors.push(`stageShot ${shot}: ${err.message}`);
  }
} else {
  window.__shotReady = true;
}

// Rematch: R key or a click on the Play Again button.
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'r' && G.state === 'fulltime') resetMatch(G);
});
canvas.addEventListener('click', (e) => {
  if (G.state !== 'fulltime') return;
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * CANVAS_W;
  const y = ((e.clientY - r.top) / r.height) * CANVAS_H;
  if (x >= 520 && x <= 760 && y >= 470 && y <= 514) resetMatch(G);
});

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let time = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  time += dt;
  if (!G.shotFrozen) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      stepMatch(G, STEP);
      applyControls(G, STEP);
      stepTeamAI(G, STEP);
      stepPlayers(G, STEP);
      stepBall(G.ball, STEP);
      stepConfetti(STEP);
      consumeEvents();
      acc -= STEP;
      n++;
    }
  } else {
    stepConfetti(dt);
  }
  // Draw the frame.
  drawPitch(ctx, time, dt);
  drawCrowd(ctx, time, G.crowdExcitement);
  drawPlayers(ctx, G);
  drawBall(ctx, G.ball);
  drawScoreboard(ctx, G);
  drawStaminaBar(ctx, G);
  drawPowerBar(ctx, G);
  drawToast(ctx, G);
  drawBanner(ctx, G);
  if (G.state === 'fulltime') drawFullTime(ctx, G);
}

requestAnimationFrame(frame);
