// Solaris Cup — 2.5D ball physics.
// One job: the ball's position (x, y, height z), velocity, gravity, bounces,
// spin curve, and the motion trail that keeps it readable at speed.
import { BALL_AIR_DRAG, BALL_BOUNCE, BALL_ROLL_FRICTION, GRAVITY, clamp } from './config.js';

export function createBall(x, y) {
  return {
    x, y, z: 0, // z = height above the grass, in px
    vx: 0, vy: 0, vz: 0,
    spin: 0, // -1..1, bends the flight sideways
    trail: [], // last screen positions, for the motion trail
    lastTouch: null, // team key that last touched the ball
    restTimer: 0,
  };
}

// Kick the ball toward (tx, ty) with a speed, and an optional lob height.
export function kickBall(ball, tx, ty, speed, vz = 0, spin = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = vz;
  ball.spin = clamp(spin, -1, 1);
  ball.restTimer = 0;
}

export function stepBall(ball, dt) {
  // Spin bends the flight: a sideways push proportional to the spin.
  if (ball.spin !== 0 && (ball.vx !== 0 || ball.vy !== 0)) {
    const curve = ball.spin * 260 * dt;
    const sp = Math.hypot(ball.vx, ball.vy) || 1;
    ball.vx += (-ball.vy / sp) * curve;
    ball.vy += (ball.vx / sp) * curve;
  }
  // Height: gravity pulls z back down; the grass bounces it.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 70) {
        ball.vz = -ball.vz * BALL_BOUNCE;
        ball.vx *= 0.86;
        ball.vy *= 0.86;
      } else {
        ball.vz = 0;
      }
    }
  }
  // Horizontal drag: rolling friction on the grass, light drag in the air.
  const drag = ball.z > 0 ? BALL_AIR_DRAG : BALL_ROLL_FRICTION;
  const keep = Math.pow(1 - drag, dt * 2.2);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Motion trail: keep the last 9 spots so a fast ball reads at a glance.
  ball.trail.push({ x: ball.x, y: ball.y - ball.z, z: ball.z });
  if (ball.trail.length > 9) ball.trail.shift();

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 6 && ball.z === 0) ball.restTimer += dt;
  else ball.restTimer = 0;
}

// Draw the ball: shadow (separated from the ball while it flies), trail,
// then the white-and-black ball with a dark outline.
export function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    for (let i = 0; i < ball.trail.length; i++) {
      const p = ball.trail[i];
      const a = (i / ball.trail.length) * 0.4;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10 - (1 - i / ball.trail.length) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Dynamic shadow: shrinks and fades as the ball climbs.
  const shadowScale = clamp(1 - ball.z / 320, 0.45, 1);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 10 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Height guide: a thin line from the shadow up to the ball, so a rising
  // shot reads at a glance.
  if (ball.z > 25) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y + 2);
    ctx.lineTo(ball.x, ball.y - ball.z + 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Ball body, lifted by its height.
  const bx = ball.x;
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bx, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(bx - 2.5, by - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(bx + 3.5, by + 2.5, 2.2, 0, Math.PI * 2);
  ctx.arc(bx + 1, by - 4.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}
