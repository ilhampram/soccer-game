// Solaris Cup — keyboard + mouse controls.
// One job: read the player's hands and turn them into moves — WASD/arrows to
// run, Shift to sprint, hold Space / left click to charge a rising shot,
// right click / E to pass toward the cursor, Q to switch players.
import { GOAL, PITCH, PITCH_CY, SHOT, PASS, clamp, dist } from './config.js';
import { kickBall } from './ballPhysics.js';
import { otherTeam, teamPlayers } from './players.js';

export function createControls(canvas) {
  const c = {
    keys: new Set(),
    mouse: { x: 640, y: 360, left: false, right: false, movedAt: 0 },
    charge: 0, // 0..1 shot power while held
    charging: false,
    time: 0,
  };
  const key = (e) => e.key.toLowerCase();
  window.addEventListener('keydown', (e) => {
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key(e))) e.preventDefault();
    c.keys.add(key(e));
    c.onKey?.(key(e));
  });
  window.addEventListener('keyup', (e) => c.keys.delete(key(e)));
  window.addEventListener('blur', () => c.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    c.mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    c.mouse.y = ((e.clientY - r.top) / r.height) * 720;
    c.mouse.movedAt = c.time;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) c.mouse.left = true;
    if (e.button === 2) c.mouse.right = true;
    c.onPress?.();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) c.mouse.left = false;
    if (e.button === 2) c.mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return c;
}

// Pick the teammate whose direction from the carrier best matches the cursor.
function pickPassTarget(G, carrier) {
  const mates = teamPlayers(G.players, carrier.team).filter((m) => m !== carrier);
  const cx = G.controls.mouse.x;
  const cy = G.controls.mouse.y;
  const aim = Math.atan2(cy - carrier.y, cx - carrier.x);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const ang = Math.atan2(m.y - carrier.y, m.x - carrier.x);
    let diff = Math.abs(ang - aim);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const fwd = carrier.team === 'home' ? m.x - carrier.x : carrier.x - m.x;
    const open = Math.min(...teamPlayers(G.players, otherTeam(carrier.team)).map((o) => dist(o.x, o.y, m.x, m.y)));
    const score = -diff * 220 + fwd * 0.5 + open * 0.8;
    if (score > bestScore) { best = m; bestScore = score; }
  }
  return best;
}

function shootAtGoal(G, power) {
  const carrier = G.carrier;
  if (!carrier) return;
  const goalX = carrier.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  // Aim at the far corner from the keeper, nudged toward the cursor.
  const keeper = teamPlayers(G.players, otherTeam(carrier.team)).find((p) => p.role === 'GK');
  const farSide = keeper && keeper.y > PITCH_CY ? -1 : 1;
  let aimY = PITCH_CY + farSide * (GOAL.halfHeight - 18);
  if (G.controls.time - G.controls.mouse.movedAt < 2.5) {
    aimY = clamp(G.controls.mouse.y, PITCH_CY - GOAL.halfHeight + 10, PITCH_CY + GOAL.halfHeight - 10);
  }
  const speed = SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * power;
  const vz = SHOT.lobVz * (0.35 + power * 0.65);
  kickBall(G.ball, goalX, aimY, speed, vz, (Math.random() - 0.5) * 0.4);
  G.carrier = null;
  G.stats.shots[carrier.team] += 1;
  G.audioKick(0.5 + power * 0.5);
}

export function applyControls(G, dt) {
  const c = G.controls;
  c.time += dt;
  if (G.state !== 'playing' || G.autoPilot) return;
  const active = G.active;
  if (!active) return;

  // Movement: WASD or arrows; Shift sprints (stamina drains in players.js).
  let mx = 0;
  let my = 0;
  if (c.keys.has('a') || c.keys.has('arrowleft')) mx -= 1;
  if (c.keys.has('d') || c.keys.has('arrowright')) mx += 1;
  if (c.keys.has('w') || c.keys.has('arrowup')) my -= 1;
  if (c.keys.has('s') || c.keys.has('arrowdown')) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    active.tx = active.x + (mx / len) * 160;
    active.ty = active.y + (my / len) * 160;
  } else {
    active.tx = active.x;
    active.ty = active.y;
  }
  active.sprint = c.keys.has('shift');

  // Switch player: Q cycles to the next-nearest home outfield player.
  if (c.keys.has('q') && !c.qUsed) {
    c.qUsed = true;
    const mates = teamPlayers(G.players, 'home')
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, G.ball.x, G.ball.y) - dist(b.x, b.y, G.ball.x, G.ball.y));
    const i = mates.indexOf(active);
    G.active = mates[(i + 1) % mates.length];
  }
  if (!c.keys.has('q')) c.qUsed = false;

  // Pass: E or right click, toward the cursor.
  const wantPass = c.keys.has('e') || c.mouse.right;
  if (wantPass && !c.passUsed && G.carrier === active) {
    c.passUsed = true;
    const target = pickPassTarget(G, active);
    if (target) {
      G.passTarget = target;
      kickBall(G.ball, target.x, target.y, PASS.speed, PASS.hopVz);
      G.carrier = null;
      G.stats.passes.home += 1;
      G.audioKick(0.4);
      setTimeout(() => { if (G.passTarget === target) G.passTarget = null; }, 600);
    }
  }
  if (!wantPass) c.passUsed = false;

  // Charged shot: hold Space or left mouse, release to shoot.
  const wantCharge = c.keys.has(' ') || c.mouse.left;
  if (wantCharge && G.carrier === active) {
    c.charging = true;
    c.charge = Math.min(1, c.charge + dt / SHOT.chargeTime);
  } else if (c.charging) {
    if (c.charge > 0.12) shootAtGoal(G, c.charge);
    c.charging = false;
    c.charge = 0;
  }

  // Active player follows the ball: auto-switch when the ball is loose or
  // another home player is clearly closer to it.
  if (!G.carrier || G.carrier.team !== 'home') {
    const mates = teamPlayers(G.players, 'home').filter((p) => p.role !== 'GK');
    const nearest = mates.reduce((a, b) => (dist(a.x, a.y, G.ball.x, G.ball.y) < dist(b.x, b.y, G.ball.x, G.ball.y) ? a : b));
    if (nearest !== G.active && dist(nearest.x, nearest.y, G.ball.x, G.ball.y) < dist(G.active.x, G.active.y, G.ball.x, G.ball.y) - 40) {
      G.active = nearest;
    }
  } else if (G.carrier.team === 'home') {
    G.active = G.carrier;
  }
}
