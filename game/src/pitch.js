// Solaris Cup — the pitch.
// One job: draw the striped grass, the white markings, the goals with their
// nets, and the stadium frame the crowd sits in.
import { GOAL, PITCH, PITCH_CX, PITCH_CY } from './config.js';

let netShake = 0; // 0..1, how hard the net is still wobbling
export function shakeNet(amount = 1) {
  netShake = Math.max(netShake, amount);
}

// Mowed stripes: alternating light and dark green bands.
function drawGrass(ctx) {
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  // Soft vignette so the middle reads brighter than the edges.
  const g = ctx.createRadialGradient(
    PITCH_CX, PITCH_CY, 120, PITCH_CX, PITCH_CY, 720,
  );
  g.addColorStop(0, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
}

function drawMarkings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [-1, 1]) {
    const bx = side === -1 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === -1 ? 1 : -1;
    ctx.strokeRect(
      side === -1 ? bx : bx - 168, PITCH.y + 108, 168, PITCH.h - 216,
    );
    ctx.strokeRect(
      side === -1 ? bx : bx - 64, PITCH.y + 198, 64, PITCH.h - 396,
    );
    ctx.beginPath();
    ctx.arc(bx + dir * 118, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + dir * 118, PITCH_CY, 78, side === -1 ? -0.9 : Math.PI - 0.9, side === -1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(bx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side, time) {
  // side -1 = left goal (home defends), +1 = right goal.
  const gx = side === -1 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
  const gy = PITCH_CY - GOAL.halfHeight;
  const wobble = netShake * Math.sin(time * 34) * 4;
  // Net: light mesh with a wobble while it settles after a goal.
  ctx.save();
  ctx.translate(wobble, 0);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(gx, gy, GOAL.depth, GOAL.halfHeight * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const x = gx + (GOAL.depth / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy + GOAL.halfHeight * 2);
    ctx.stroke();
  }
  for (let j = 0; j <= 7; j++) {
    const y = gy + ((GOAL.halfHeight * 2) / 7) * j;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + GOAL.depth, y);
    ctx.stroke();
  }
  ctx.restore();
  // Posts + crossbar, white with a dark edge.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx + (side === -1 ? GOAL.depth : 0), gy);
  ctx.lineTo(gx + (side === -1 ? GOAL.depth : 0), gy + GOAL.halfHeight * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + GOAL.depth, gy);
  ctx.moveTo(gx, gy + GOAL.halfHeight * 2);
  ctx.lineTo(gx + GOAL.depth, gy + GOAL.halfHeight * 2);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

// Dark stadium frame around the pitch (the stands sit on it).
function drawStadiumFrame(ctx) {
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#111a2e';
  ctx.fillRect(0, 0, 1280, 72);
  ctx.fillRect(0, 648, 1280, 72);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 70, 1280, 2);
  ctx.fillRect(0, 648, 1280, 2);
}

export function drawPitch(ctx, time, dt) {
  netShake = Math.max(0, netShake - dt * 0.9);
  drawStadiumFrame(ctx);
  drawGrass(ctx);
  drawMarkings(ctx);
  drawGoal(ctx, -1, time);
  drawGoal(ctx, 1, time);
}
