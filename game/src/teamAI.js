// Solaris Cup — tactical team AI.
// One job: where every non-user player runs — formation positioning,
// coordinated pressing (one presses, one contains, the rest hold shape),
// off-the-ball runs while attacking, and keeper reflexes.
import { GOAL, PITCH, PITCH_CX, PITCH_CY, clamp, dist } from './config.js';
import { kickBall } from './ballPhysics.js';
import { SHOT, PASS } from './config.js';
import { otherTeam, teamPlayers } from './players.js';

function goalTarget(team) {
  // The goal the team attacks.
  return team === 'home'
    ? { x: PITCH.x + PITCH.w, y: PITCH_CY }
    : { x: PITCH.x, y: PITCH_CY };
}
function ownGoal(team) {
  return team === 'home'
    ? { x: PITCH.x, y: PITCH_CY }
    : { x: PITCH.x + PITCH.w, y: PITCH_CY };
}

// Shift a formation spot toward the ball's side so the shape stays compact.
function shapeSpot(p, ball) {
  const dir = p.team === 'home' ? 1 : -1;
  const shiftX = clamp((ball.x - PITCH_CX) * 0.28, -130, 130);
  const shiftY = clamp((ball.y - PITCH_CY) * 0.22, -90, 90);
  return { x: clamp(p.homeX + shiftX, PITCH.x + 20, PITCH.x + PITCH.w - 20), y: clamp(p.homeY + shiftY, PITCH.y + 20, PITCH.y + PITCH.h - 20) };
}

function bestPassTarget(G, carrier) {
  const mates = teamPlayers(G.players, carrier.team).filter((m) => m !== carrier);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const fwd = carrier.team === 'home' ? m.x - carrier.x : carrier.x - m.x;
    const open = Math.min(...teamPlayers(G.players, otherTeam(carrier.team)).map((o) => dist(o.x, o.y, m.x, m.y)));
    const score = fwd * 0.9 + open * 1.4 + (m.role === 'FWD' ? 40 : 0);
    if (score > bestScore) { best = m; bestScore = score; }
  }
  return best;
}

export function stepTeamAI(G, dt) {
  const ball = G.ball;
  const carrier = G.carrier;
  const ballTeam = carrier ? carrier.team : null;
  // Loose ball: the nearest two players of each team chase it.
  const loose = !carrier;

  for (const p of G.players) {
    if (G.active === p && p.team === 'home' && !G.autoPilot) continue; // user-controlled
    p.pressing = false;
    if (p.think > 0) continue;
    p.think = 0.22 + Math.random() * 0.1;

    if (p.role === 'GK') {
      // Keeper: track the ball along the goal line, dive on a fast shot.
      const gx = ownGoal(p.team).x;
      const mouth = GOAL.halfHeight - 8;
      let ty = clamp(ball.y, PITCH_CY - mouth, PITCH_CY + mouth);
      const diving = ball.z < 60 && Math.abs(ball.vx) > 430 &&
        ((p.team === 'home' && ball.vx < 0 && ball.x < PITCH.x + 240) ||
         (p.team === 'away' && ball.vx > 0 && ball.x > PITCH.x + PITCH.w - 240));
      if (diving) {
        // The keeper reads the shot late and guesses: the dive target is
        // the predicted crossing point plus a human error.
        const t = (gx - ball.x) / (ball.vx || 1);
        ty = clamp(ball.y + ball.vy * Math.max(0, t) + (Math.random() - 0.5) * 50, PITCH_CY - GOAL.halfHeight, PITCH_CY + GOAL.halfHeight);
        p.sprint = true;
      } else {
        p.sprint = false;
      }
      p.tx = gx + (p.team === 'home' ? 16 : -16);
      p.ty = ty;
      continue;
    }

    if (loose) {
      const mates = teamPlayers(G.players, p.team);
      const d = dist(p.x, p.y, ball.x, ball.y);
      const nearest = mates.reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
      if (p === nearest) {
        p.tx = ball.x; p.ty = ball.y; p.sprint = d > 120;
      } else {
        const s = shapeSpot(p, ball);
        p.tx = s.x; p.ty = s.y; p.sprint = false;
      }
      continue;
    }

    if (ballTeam === p.team) {
      // My team has it.
      if (carrier === p) {
        // A keeper never dribbles out: distribute to a defender at once.
        if (p.role === 'GK') {
          const target = bestPassTarget(G, p);
          if (target) {
            kickBall(ball, target.x, target.y, PASS.speed, PASS.hopVz);
            G.carrier = null;
            G.stats.passes[p.team] += 1;
            G.audioKick(0.4);
          }
          p.tx = p.homeX; p.ty = p.homeY; p.sprint = false;
        } else {
        // Dribble at the goal; shoot when close, pass when pressed.
        const goal = goalTarget(p.team);
        const dGoal = dist(p.x, p.y, goal.x, goal.y);
        const presser = teamPlayers(G.players, otherTeam(p.team))
          .reduce((a, b) => (dist(a.x, a.y, p.x, p.y) < dist(b.x, b.y, p.x, p.y) ? a : b));
        const pressed = dist(presser.x, presser.y, p.x, p.y) < 46;
        if (dGoal < 300 && Math.random() < 0.5) {
          // Shoot at the corner away from the keeper, hard and rising.
          const keeper = teamPlayers(G.players, otherTeam(p.team)).find((q) => q.role === 'GK');
          const farSide = keeper && keeper.y > PITCH_CY ? -1 : 1;
          const corner = PITCH_CY + farSide * (GOAL.halfHeight - 16);
          kickBall(ball, goal.x, corner, 680 + Math.random() * 140, 140 + Math.random() * 160, (Math.random() - 0.5) * 0.5);
          G.carrier = null;
          G.stats.shots[p.team] += 1;
          G.audioKick(0.8);
        } else if (pressed || (dGoal > 420 && Math.random() < 0.35)) {
          const target = bestPassTarget(G, p);
          if (target) {
            kickBall(ball, target.x, target.y, PASS.speed, PASS.hopVz);
            G.carrier = null;
            G.stats.passes[p.team] += 1;
            G.audioKick(0.4);
          }
        }
        p.tx = goal.x + (p.team === 'home' ? -30 : 30);
        p.ty = PITCH_CY + (Math.random() - 0.5) * 60;
        p.sprint = dGoal > 200;
        }
      } else {
        // Off-the-ball runs: push up, one runner goes beyond the defence.
        const s = shapeSpot(p, ball);
        const attackShift = p.team === 'home' ? 150 : -150;
        const isRunner = p.role === 'FWD' || (p.role === 'MID' && ball.x > PITCH_CX === (p.team === 'home'));
        p.tx = clamp(s.x + (isRunner ? attackShift * 0.9 : attackShift * 0.4), PITCH.x + 20, PITCH.x + PITCH.w - 20);
        p.ty = clamp(s.y + (isRunner ? (Math.random() - 0.5) * 120 : 0), PITCH.y + 20, PITCH.y + PITCH.h - 20);
        p.sprint = isRunner && Math.random() < 0.3;
      }
    } else {
      // Opponent has it: one presses, one contains, the rest hold shape.
      const foes = teamPlayers(G.players, p.team).filter((m) => m.role !== 'GK');
      const sorted = [...foes].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
      if (sorted[0] === p) {
        // Press on an intercept course, not at the carrier's heels.
        p.tx = carrier.x + carrier.vx * 0.25;
        p.ty = carrier.y + carrier.vy * 0.25;
        p.sprint = true; p.pressing = true;
      } else if (sorted[1] === p) {
        const g = ownGoal(p.team);
        p.tx = (carrier.x + g.x) / 2;
        p.ty = (carrier.y + g.y) / 2;
        p.sprint = false;
      } else {
        const s = shapeSpot(p, ball);
        p.tx = s.x; p.ty = s.y; p.sprint = false;
      }
    }
  }
}
