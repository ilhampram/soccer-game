// Solaris Cup — the players.
// One job: the two 5v5 teams, their stamina, their running and tackling,
// and how the ball is carried, passed between feet, and won back.
import {
  GOAL, PITCH, PITCH_CX, PITCH_CY, PLAYER_RADIUS, SPEEDS, STAMINA, TEAMS,
  clamp, dist,
} from './config.js';

const ROLES = ['GK', 'DEF', 'DEF', 'MID', 'FWD'];
const NUMBERS = { GK: 1, DEF: 4, MID: 8, FWD: 9 };

function formationSpot(team, role, index) {
  const dir = team.attacksRight ? 1 : -1;
  const left = team.attacksRight ? PITCH.x : PITCH.x + PITCH.w;
  switch (role) {
    case 'GK': return { x: left + dir * 30, y: PITCH_CY };
    case 'DEF': return { x: left + dir * 200, y: PITCH_CY + (index === 1 ? -140 : 140) };
    case 'MID': return { x: PITCH_CX - dir * 130, y: PITCH_CY };
    case 'FWD': return { x: PITCH_CX + dir * 170, y: PITCH_CY };
    default: return { x: PITCH_CX, y: PITCH_CY };
  }
}

export function createTeams() {
  const players = [];
  for (const key of ['home', 'away']) {
    const team = TEAMS[key];
    ROLES.forEach((role, i) => {
      const spot = formationSpot(team, role, i);
      players.push({
        team: key,
        role,
        num: role === 'DEF' ? (i === 1 ? 2 : 5) : NUMBERS[role],
        x: spot.x, y: spot.y,
        homeX: spot.x, homeY: spot.y,
        vx: 0, vy: 0,
        tx: spot.x, ty: spot.y, // movement target, set by controls / AI
        sprint: false,
        stamina: 100,
        runPhase: Math.random() * 6,
        tackleCd: 0,
        grace: 0, // seconds after gaining the ball during which nobody can tackle
        think: 0, // AI decision timer
      });
    });
  }
  return players;
}

export function teamPlayers(players, team) {
  return players.filter((p) => p.team === team);
}
export function otherTeam(team) {
  return team === 'home' ? 'away' : 'home';
}

// The carrier is the one player holding the ball (null while it is loose).
export function carrierOf(G) {
  return G.carrier;
}

function speedFactor(p) {
  return STAMINA.minSpeedFactor + (0.28 * p.stamina) / 100;
}

// Move every player toward its target; drain or recover stamina;
// keep the ball glued to the carrier's feet while dribbling.
export function stepPlayers(G, dt) {
  const ball = G.ball;
  for (const p of G.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.grace = Math.max(0, p.grace - dt);
    p.think = Math.max(0, p.think - dt);
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    const want = d > 6 ? 1 : 0;
    const base = SPEEDS[p.role] * (p.sprint ? 1.35 : 1) * speedFactor(p);
    if (want) {
      p.vx = (dx / d) * base;
      p.vy = (dy / d) * base;
      p.runPhase += dt * (p.sprint ? 16 : 10);
    } else {
      p.vx *= 0.8;
      p.vy *= 0.8;
    }
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 6, PITCH.y + PITCH.h + 6);
    // Keepers stay near their own goal.
    if (p.role === 'GK') {
      const gx = p.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
      p.x = clamp(p.x, Math.min(gx, gx + (p.team === 'home' ? 90 : -90)), Math.max(gx, gx + (p.team === 'home' ? 90 : -90)));
    }
    // Stamina: sprinting and pressing drain it, jogging recovers it.
    if (p.sprint && want) p.stamina = Math.max(0, p.stamina - STAMINA.drainSprint * dt);
    else if (p.pressing) p.stamina = Math.max(0, p.stamina - STAMINA.drainPress * dt);
    else p.stamina = Math.min(100, p.stamina + STAMINA.regenJog * dt);

    // Dribbling: the ball rides just ahead of the carrier.
    if (G.carrier === p) {
      const face = p.vx !== 0 || p.vy !== 0
        ? Math.atan2(p.vy, p.vx)
        : (p.team === 'home' ? 0 : Math.PI);
      ball.x = p.x + Math.cos(face) * 15;
      ball.y = p.y + Math.sin(face) * 15;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
    }
  }

  // Pickups: a loose ball is won by the first player close enough to it.
  if (!G.carrier && ball.z < 26) {
    let best = null;
    let bestD = 17;
    for (const p of G.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (best) {
      G.carrier = best;
      best.grace = 0.35;
      ball.lastTouch = best.team;
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
    }
  }

  // Tackles: an opponent tight on the carrier can win it back.
  if (G.carrier && G.carrier.grace <= 0 && ball.z < 20) {
    for (const p of G.players) {
      if (p.team === G.carrier.team || p.tackleCd > 0) continue;
      if (dist(p.x, p.y, G.carrier.x, G.carrier.y) < 17) {
        const chance = 0.3 + (100 - G.carrier.stamina) / 400;
        if (Math.random() < chance * dt * 3.0) {
          p.tackleCd = 0.6;
          G.carrier = null;
          ball.vx = (Math.random() - 0.5) * 160;
          ball.vy = (Math.random() - 0.5) * 160;
          ball.vz = 40;
          break;
        }
      }
    }
  }
}

// Draw every player: shadow, jersey with trim and number, run-cycle legs,
// the gold ring on the active player and the white ring on the pass target.
export function drawPlayers(ctx, G) {
  for (const p of G.players) {
    const team = TEAMS[p.team];
    const bob = Math.abs(Math.sin(p.runPhase)) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs: two ticks alternating with the run cycle.
    const legSwing = Math.sin(p.runPhase) * 5;
    ctx.strokeStyle = team.shorts;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y + 6);
    ctx.lineTo(p.x - 4 + legSwing * 0.4, p.y + 13);
    ctx.moveTo(p.x + 4, p.y + 6);
    ctx.lineTo(p.x + 4 - legSwing * 0.4, p.y + 13);
    ctx.stroke();
    // Body.
    ctx.fillStyle = team.jersey;
    ctx.strokeStyle = team.jerseyTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head.
    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(p.x, p.y - bob - 12, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = team.numberColor;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y - bob + 1);
    // Active-player ring + arrow.
    if (G.active === p) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y - bob, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - bob - 26);
      ctx.lineTo(p.x - 6, p.y - bob - 34);
      ctx.lineTo(p.x + 6, p.y - bob - 34);
      ctx.closePath();
      ctx.fill();
    }
    // Pass-target ring.
    if (G.passTarget === p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y - bob, PLAYER_RADIUS + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Gassed players show a small stamina warning.
    if (p.stamina < 25) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('!', p.x + 13, p.y - bob - 12);
    }
  }
}
