// Solaris Cup — the broadcast HUD.
// One job: everything drawn over the game — the scoreboard, the clock, the
// stamina and shot-power bars, the banners, and the full-time screen.
import { MATCH_SECONDS, TEAMS } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(elapsed) {
  const s = Math.min(MATCH_SECONDS, Math.floor(elapsed));
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, G) {
  const cx = 640;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,24,0.88)';
  roundRect(ctx, cx - 210, 6, 420, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home chip + score + away chip.
  ctx.fillStyle = TEAMS.home.jersey;
  roundRect(ctx, cx - 198, 12, 96, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('SOLARIS', cx - 150, 23);
  ctx.fillStyle = TEAMS.away.jersey;
  roundRect(ctx, cx + 102, 12, 96, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('VERDANT', cx + 150, 23);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${G.score.home} - ${G.score.away}`, cx, 24);
  // Clock: elapsed time + the match minute it stands for (90' at full time).
  const minute = Math.min(90, Math.floor((G.clock / MATCH_SECONDS) * 90));
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${fmtClock(G.clock)}  •  ${minute}'`, cx, 43);
  ctx.restore();
}

export function drawStaminaBar(ctx, G) {
  const p = G.active;
  if (!p || G.state === 'fulltime') return;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,24,0.75)';
  roundRect(ctx, 16, 668, 230, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA  #${p.num}`, 26, 679);
  ctx.fillStyle = '#1f2937';
  roundRect(ctx, 26, 688, 210, 8, 4);
  ctx.fill();
  const w = (p.stamina / 100) * 210;
  ctx.fillStyle = p.stamina < 25 ? '#ef4444' : p.stamina < 55 ? '#f59e0b' : '#22c55e';
  if (w > 0) {
    roundRect(ctx, 26, 688, w, 8, 4);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPowerBar(ctx, G) {
  if (!G.controls.charging) return;
  const power = G.controls.charge;
  ctx.save();
  ctx.fillStyle = 'rgba(5,10,24,0.8)';
  roundRect(ctx, 490, 668, 300, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT POWER', 500, 679);
  ctx.fillStyle = '#1f2937';
  roundRect(ctx, 500, 688, 280, 8, 4);
  ctx.fill();
  const w = power * 280;
  const grad = ctx.createLinearGradient(500, 0, 780, 0);
  grad.addColorStop(0, '#22c55e');
  grad.addColorStop(0.6, '#f59e0b');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  if (w > 0) {
    roundRect(ctx, 500, 688, w, 8, 4);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBanner(ctx, G) {
  if (!G.bannerText || G.bannerT <= 0) return;
  const pop = G.bannerT > 2.4 ? (2.6 - G.bannerT) / 0.2 : 1;
  const scale = 0.7 + 0.3 * Math.min(1, pop);
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, G.bannerT);
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(G.bannerText, 0, 0);
  ctx.fillStyle = G.bannerColor || '#fbbf24';
  ctx.fillText(G.bannerText, 0, 0);
  if (G.bannerSub) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText(G.bannerSub, 0, 58);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(G.bannerSub, 0, 58);
  }
  ctx.restore();
}

export function drawToast(ctx, G) {
  if (!G.toastText || G.toastT <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, G.toastT);
  ctx.fillStyle = 'rgba(5,10,24,0.8)';
  roundRect(ctx, 540, 616, 200, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(G.toastText, 640, 630);
  ctx.restore();
}

function statRow(ctx, y, label, home, away) {
  ctx.fillStyle = '#9ca3af';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 640, y);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(home), 560, y);
  ctx.textAlign = 'left';
  ctx.fillText(String(away), 720, y);
}

export function drawFullTime(ctx, G) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,18,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#0b1220';
  roundRect(ctx, 380, 130, 520, 430, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${G.score.home}  -  ${G.score.away}`, 640, 250);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#93c5fd';
  ctx.fillText('SOLARIS FC', 500, 250);
  ctx.fillStyle = '#fca5a5';
  ctx.fillText('VERDANT UNITED', 780, 250);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.moveTo(430, 290);
  ctx.lineTo(850, 290);
  ctx.stroke();
  const possH = G.stats.possTicks.home + G.stats.possTicks.away;
  const possPct = possH > 0 ? Math.round((G.stats.possTicks.home / possH) * 100) : 50;
  statRow(ctx, 330, 'POSSESSION', `${possPct}%`, `${100 - possPct}%`);
  statRow(ctx, 362, 'SHOTS', G.stats.shots.home, G.stats.shots.away);
  statRow(ctx, 394, 'PASSES', G.stats.passes.home, G.stats.passes.away);
  statRow(ctx, 426, 'GOALS', G.score.home, G.score.away);
  // Rematch button (click it, or press R).
  ctx.fillStyle = '#fbbf24';
  roundRect(ctx, 520, 470, 240, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLAY AGAIN  (R)', 640, 493);
  ctx.restore();
}
