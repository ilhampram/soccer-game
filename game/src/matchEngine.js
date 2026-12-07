// Solaris Cup — the match engine.
// One job: the state machine (kickoff, playing, goal celebration, full time),
// goal detection, throw-ins, corners and goal kicks, and the match clock.
import {
  GOAL, MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY, clamp,
} from './config.js';
import { createBall } from './ballPhysics.js';
import { createTeams } from './players.js';
import { shakeNet } from './pitch.js';

export function createGame() {
  return {
    state: 'kickoff', // kickoff | playing | goal | fulltime
    stateT: 0,
    clock: 0,
    score: { home: 0, away: 0 },
    stats: {
      possTicks: { home: 0, away: 0 },
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
    },
    players: createTeams(),
    ball: createBall(PITCH_CX, PITCH_CY),
    carrier: null,
    active: null,
    passTarget: null,
    controls: null, // wired by main.js
    autoPilot: false,
    shotFrozen: false, // staged screenshots freeze the match after setup
    bannerText: 'KICK OFF',
    bannerSub: 'SOLARIS FC  vs  VERDANT UNITED',
    bannerColor: '#fbbf24',
    bannerT: 1.4,
    toastText: null,
    toastT: 0,
    crowdExcitement: 0,
    audioKick: () => {},
    events: [], // consumed by main.js each step: 'goal', 'post', 'whistle'
  };
}

export function resetKickoff(G, banner = true) {
  G.players = createTeams();
  G.ball = createBall(PITCH_CX, PITCH_CY);
  G.carrier = null;
  G.active = G.players.find((p) => p.team === 'home' && p.role === 'MID');
  G.passTarget = null;
  G.state = 'kickoff';
  G.stateT = 0;
  if (banner) {
    G.bannerText = 'KICK OFF';
    G.bannerSub = 'SOLARIS FC  vs  VERDANT UNITED';
    G.bannerColor = '#fbbf24';
    G.bannerT = 1.4;
  }
}

export function resetMatch(G) {
  G.score = { home: 0, away: 0 };
  G.clock = 0;
  G.stats = {
    possTicks: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
  };
  G.crowdExcitement = 0;
  resetKickoff(G);
}

function setToast(G, text) {
  G.toastText = text;
  G.toastT = 1.6;
}

// The ball left the pitch: work out who gets it and put it back in play.
function handleOutOfBounds(G) {
  const b = G.ball;
  const last = b.lastTouch || 'home';
  const other = last === 'home' ? 'away' : 'home';
  const nearestOf = (team) => G.players
    .filter((p) => p.team === team && p.role !== 'GK')
    .reduce((a, p) => {
      const da = Math.hypot(a.x - b.x, a.y - b.y);
      const dp = Math.hypot(p.x - b.x, p.y - b.y);
      return dp < da ? p : a;
    });
  const giveTo = (team, x, y) => {
    b.x = clamp(x, PITCH.x + 4, PITCH.x + PITCH.w - 4);
    b.y = clamp(y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    b.trail.length = 0;
    const taker = nearestOf(team);
    G.carrier = taker;
    taker.grace = 0.5;
    b.lastTouch = team;
  };
  if (b.y < PITCH.y || b.y > PITCH.y + PITCH.h) {
    // Throw-in, taken by the team that did not touch it last.
    giveTo(other, b.x, b.y < PITCH.y ? PITCH.y + 10 : PITCH.y + PITCH.h - 10);
    setToast(G, 'THROW-IN');
    return;
  }
  const leftGoal = b.x < PITCH.x;
  const inMouth = Math.abs(b.y - PITCH_CY) < GOAL.halfHeight;
  const underBar = b.z < 70;
  if (leftGoal || b.x > PITCH.x + PITCH.w) {
    // Behind the goal line: inside the mouth but over the bar counts as
    // behind the goal too (a goal needs the ball under the bar).
    const attacking = leftGoal ? 'away' : 'home'; // who attacks that goal
    const defending = leftGoal ? 'home' : 'away';
    if (last === attacking) {
      // Attacker touched it last: goal kick for the defence.
      const gk = G.players.find((p) => p.team === defending && p.role === 'GK');
      b.x = defending === 'home' ? PITCH.x + 60 : PITCH.x + PITCH.w - 60;
      b.y = PITCH_CY + (b.y < PITCH_CY ? -60 : 60);
      b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
      b.trail.length = 0;
      G.carrier = gk;
      gk.grace = 0.5;
      b.lastTouch = defending;
      setToast(G, 'GOAL KICK');
    } else {
      // Defender touched it last: corner for the attack.
      giveTo(attacking, leftGoal ? PITCH.x + 14 : PITCH.x + PITCH.w - 14,
        b.y < PITCH_CY ? PITCH.y + 14 : PITCH.y + PITCH.h - 14);
      setToast(G, 'CORNER');
    }
  }
}

function checkGoal(G) {
  const b = G.ball;
  const inMouth = Math.abs(b.y - PITCH_CY) < GOAL.halfHeight - 2;
  const underBar = b.z < 70;
  if (b.x < PITCH.x - 2 && inMouth && underBar) return 'away'; // into the home goal
  if (b.x > PITCH.x + PITCH.w + 2 && inMouth && underBar) return 'home';
  return null;
}

function checkPosts(G) {
  const b = G.ball;
  if (b.z > 60 || !b.postCd) b.postCd = 0;
  if (b.postCd > 0) return;
  const posts = [
    { x: PITCH.x, y: PITCH_CY - GOAL.halfHeight },
    { x: PITCH.x, y: PITCH_CY + GOAL.halfHeight },
    { x: PITCH.x + PITCH.w, y: PITCH_CY - GOAL.halfHeight },
    { x: PITCH.x + PITCH.w, y: PITCH_CY + GOAL.halfHeight },
  ];
  for (const post of posts) {
    const d = Math.hypot(b.x - post.x, b.y - post.y);
    if (d < 12 && Math.abs(b.vx) + Math.abs(b.vy) > 200) {
      b.vx = -b.vx * 0.55;
      b.vy = -b.vy * 0.55 + (Math.random() - 0.5) * 120;
      b.postCd = 0.5;
      G.events.push('post');
      shakeNet(0.5);
      break;
    }
  }
}

// One fixed step of the match. Returns nothing; events land in G.events.
export function stepMatch(G, dt) {
  if (G.shotFrozen) return;
  G.bannerT = Math.max(0, G.bannerT - dt);
  G.toastT = Math.max(0, G.toastT - dt);
  G.crowdExcitement = Math.max(0, G.crowdExcitement - dt * 0.12);
  if (G.ball.postCd > 0) G.ball.postCd -= dt;

  if (G.state === 'kickoff') {
    G.stateT += dt;
    if (G.stateT >= 1.2) {
      G.state = 'playing';
      G.stateT = 0;
      G.bannerText = null;
    }
    return;
  }
  if (G.state === 'goal') {
    G.stateT += dt;
    // Hold the ball still in the net while the crowd celebrates.
    G.ball.vx = 0; G.ball.vy = 0; G.ball.vz = 0;
    if (G.stateT >= 2.8) resetKickoff(G);
    return;
  }
  if (G.state === 'fulltime') return;

  // Playing.
  G.clock += dt;
  if (G.carrier) G.stats.possTicks[G.carrier.team] += 1;
  checkPosts(G);

  const scorer = checkGoal(G);
  if (scorer) {
    G.score[scorer] += 1;
    G.state = 'goal';
    G.stateT = 0;
    // The ball stays in the net: kill its speed so it cannot fly out the back.
    G.ball.vx = 0; G.ball.vy = 0; G.ball.vz = 0;
    G.ball.x = scorer === 'home' ? PITCH.x + PITCH.w + 8 : PITCH.x - 8;
    G.ball.trail.length = 0;
    G.carrier = null;
    G.bannerText = 'GOAL!';
    G.bannerSub = scorer === 'home' ? 'SOLARIS FC' : 'VERDANT UNITED';
    G.bannerColor = scorer === 'home' ? '#fbbf24' : '#f87171';
    G.bannerT = 2.6;
    G.crowdExcitement = 1;
    G.events.push('goal');
    shakeNet(1);
    return;
  }

  const b = G.ball;
  if (!G.carrier && (b.y < PITCH.y || b.y > PITCH.y + PITCH.h || b.x < PITCH.x || b.x > PITCH.x + PITCH.w)) {
    handleOutOfBounds(G);
  }

  if (G.clock >= MATCH_SECONDS) {
    G.state = 'fulltime';
    G.stateT = 0;
    G.bannerText = null;
    G.events.push('whistle-fulltime');
  }
}
