// Solaris Cup — the crowd.
// One job: the stands full of colourful fans who bounce along, jump and
// throw confetti when a goal goes in.
import { makeRng } from './config.js';

const COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#a78bfa', '#facc15', '#ffffff', '#fb923c', '#2dd4bf'];
let fans = [];
let confetti = [];

export function initCrowd(seed = 7) {
  const rng = makeRng(seed);
  fans = [];
  for (const y0 of [14, 30, 46, 60]) {
    for (let x = 16; x < 1264; x += 13) {
      fans.push({ x: x + rng() * 8, y: y0 + rng() * 6, c: COLORS[(rng() * COLORS.length) | 0], ph: rng() * 6.28, sp: 2 + rng() * 2 });
    }
  }
  for (const y0 of [664, 680, 696, 710]) {
    for (let x = 16; x < 1264; x += 13) {
      fans.push({ x: x + rng() * 8, y: y0 + rng() * 6, c: COLORS[(rng() * COLORS.length) | 0], ph: rng() * 6.28, sp: 2 + rng() * 2 });
    }
  }
  confetti = [];
}

export function spawnConfetti(x, y, n = 140) {
  for (let i = 0; i < n; i++) {
    confetti.push({
      x: x + (Math.random() - 0.5) * 220,
      y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 90,
      vy: 40 + Math.random() * 90,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 9,
      c: COLORS[(Math.random() * COLORS.length) | 0],
      life: 2.2 + Math.random(),
    });
  }
}

export function stepConfetti(dt) {
  for (const p of confetti) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
  }
  confetti = confetti.filter((p) => p.life > 0 && p.y < 730);
}

// Fans bounce gently while the game flows and jump when it gets loud.
export function drawCrowd(ctx, time, excitement) {
  for (const f of fans) {
    const jump = (1 + excitement * 7) * Math.abs(Math.sin(time * f.sp + f.ph));
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x - 2.5, f.y - 5 - jump, 5, 7);
    ctx.beginPath();
    ctx.arc(f.x, f.y - 7 - jump, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.c;
    ctx.fillRect(-3, -2, 6, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
