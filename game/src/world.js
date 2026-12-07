// Golden Boot Derby — pure simulation, no browser APIs.
// createWorld(random) returns a match you can step at a fixed dt. The only
// randomness is the seeded stream, so the same seed always plays the same
// match. No offside, no fouls: arcade rules only.
import {
  PITCH, PITCH_CX, PITCH_CY, STEP, MATCH_SECONDS, FOOTBALL_MINUTES,
  GOAL, GOAL_TOP, GOAL_BOTTOM, PLAYER, BALL, AI, EVENTS,
} from './config.js';
import { PLAYERS, TEAMS, KICKOFF_SPOT, LOG_TEMPLATES } from './data.js';

const BLUE_GOAL_X = PITCH.x; // left goal line, defended by blue
const RED_GOAL_X = PITCH.x + PITCH.width; // right goal line, defended by red
const BLUE = 0;
const RED = 1;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function teamOf(index) {
  return index < 5 ? BLUE : RED;
}
function teamName(team) {
  return team === BLUE ? TEAMS.blue.name : TEAMS.red.name;
}
function goalXFor(team) {
  // The goal the team attacks.
  return team === BLUE ? RED_GOAL_X : BLUE_GOAL_X;
}
function ownGoalXFor(team) {
  return team === BLUE ? BLUE_GOAL_X : RED_GOAL_X;
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: KICKOFF_SPOT.x, y: KICKOFF_SPOT.y, z: 0, vz: 0, vx: 0, vy: 0, owner: -1, lastTouch: BLUE, ignore: -1, ignoreTimer: 0, trail: [], shot: false, lockTimer: 0, passTarget: -1 },
    score: { blue: 0, red: 0 },
    elapsed: 0,
    phase: 'kickoff',
    phaseTimer: 0.6,
    goalScorer: null,
    goalTeam: null,
    log: [],
    stats: { shotsBlue: 0, shotsRed: 0, savesBlue: 0, savesRed: 0, possessionBlue: 0 },
    result: null,
    winner: null,
    charge: 0,
    lastShooter: -1,
    kickoffTeam: BLUE,
    restart: null, // { kind: 'throw'|'corner'|'goalkick', team, x, y }
  };

  function freshPlayers() {
    return PLAYERS.map((p) => ({
      team: p.team, name: p.name, number: p.number, role: p.role,
      x: p.homeX, y: p.homeY, vx: 0, vy: 0,
      homeX: p.homeX, homeY: p.homeY,
      fx: teamOf(PLAYERS.indexOf(p)) === BLUE ? 1 : -1, fy: 0,
      hasBall: false, tackleCooldown: 0, aiTimer: 0,
      aiX: p.homeX, aiY: p.homeY, stamina: 100, gkHold: 0, diving: false, windup: 0,
    }));
  }

  function addLog(line) {
    state.log.push(line);
    if (state.log.length > 40) state.log.shift();
  }

  function placeKickoff(kickingTeam) {
    state.players = freshPlayers();
    const kicker = kickingTeam === BLUE ? 3 : 8; // the no. 9 takes it
    const partner = kickingTeam === BLUE ? 4 : 9;
    const dir = kickingTeam === BLUE ? 1 : -1;
    state.players[kicker].x = KICKOFF_SPOT.x - dir * 14;
    state.players[kicker].y = KICKOFF_SPOT.y;
    state.players[partner].x = KICKOFF_SPOT.x + dir * 30;
    state.players[partner].y = KICKOFF_SPOT.y - dir * 42;
    // The other team's forwards wait outside the centre circle.
    const otherFw1 = kickingTeam === BLUE ? 8 : 3;
    const otherFw2 = kickingTeam === BLUE ? 9 : 4;
    state.players[otherFw1].x = KICKOFF_SPOT.x - dir * 110;
    state.players[otherFw1].y = KICKOFF_SPOT.y - 70;
    state.players[otherFw2].x = KICKOFF_SPOT.x - dir * 110;
    state.players[otherFw2].y = KICKOFF_SPOT.y + 70;
    state.ball.x = KICKOFF_SPOT.x;
    state.ball.y = KICKOFF_SPOT.y;
    state.ball.z = 0; state.ball.vz = 0;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.owner = kicker;
    state.ball.lastTouch = kickingTeam;
    state.ball.ignore = -1; state.ball.ignoreTimer = 0;
    state.ball.shot = false; state.ball.lockTimer = 0; state.ball.passTarget = -1;
    state.ball.trail = [];
    state.players.forEach((p) => { p.hasBall = false; p.vx = 0; p.vy = 0; });
    state.players[kicker].hasBall = true;
    state.charge = 0;
    state.phase = 'kickoff';
    state.phaseTimer = 0.6;
    state.goalScorer = null;
    state.goalTeam = null;
  }

  function reset() {
    state.score.blue = 0;
    state.score.red = 0;
    state.elapsed = 0;
    state.stats = { shotsBlue: 0, shotsRed: 0, savesBlue: 0, savesRed: 0, possessionBlue: 0 };
    state.result = null;
    state.winner = null;
    state.log = [];
    state.kickoffTeam = BLUE;
    placeKickoff(BLUE);
    addLog(LOG_TEMPLATES.kickoff(teamName(BLUE)));
  }

  function startMatch() {
    reset();
    state.phase = 'play';
    state.phaseTimer = 0;
  }

  function restart() {
    reset();
  }

  function minute() {
    return Math.floor((state.elapsed / MATCH_SECONDS) * FOOTBALL_MINUTES);
  }

  function half() {
    return minute() < 45 ? '1ST' : '2ND';
  }

  function controlledIndex() {
    // Nearest blue outfielder to the ball. If a blue outfielder owns the
    // ball, that is who you are.
    if (state.ball.owner >= 0 && state.ball.owner < 5 && state.players[state.ball.owner].role !== 'GK') {
      return state.ball.owner;
    }
    let best = 1;
    let bestD = Infinity;
    for (let i = 1; i < 5; i += 1) {
      const d = dist(state.players[i].x, state.players[i].y, state.ball.x, state.ball.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function nearestPlayerToBall(team) {
    const lo = team === BLUE ? 0 : 5;
    let best = lo;
    let bestD = Infinity;
    for (let i = lo; i < lo + 5; i += 1) {
      const d = dist(state.players[i].x, state.players[i].y, state.ball.x, state.ball.y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function maxSpeedFor(p) {
    if (p.role === 'GK') return PLAYER.maxSpeedGK;
    if (p.role === 'FW') return PLAYER.maxSpeedFW;
    return PLAYER.maxSpeedDF;
  }

  function applyMove(p, ax, ay, dt, sprint, capMul, accelMul) {
    const len = Math.hypot(ax, ay);
    let mx = 0;
    let my = 0;
    if (len > 0.01) { mx = ax / len; my = ay / len; }
    let cap = maxSpeedFor(p) * (capMul || 1);
    if (sprint && p.stamina > 1) {
      cap *= PLAYER.sprintMul;
      p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    }
    const accel = PLAYER.accel * (accelMul || 1);
    p.vx += mx * accel * dt;
    p.vy += my * accel * dt;
    const damp = Math.pow(PLAYER.damping, dt);
    p.vx *= damp;
    p.vy *= damp;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > cap) {
      p.vx = (p.vx / speed) * cap;
      p.vy = (p.vy / speed) * cap;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - 30, RED_GOAL_X + 30);
    p.y = clamp(p.y, PITCH.y - 30, PITCH.y + PITCH.height + 30);
    if (speed > 20) {
      p.fx = p.vx / speed;
      p.fy = p.vy / speed;
    }
  }

  function moveToward(p, tx, ty, dt, capMul, accelMul) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) {
      applyMove(p, 0, 0, dt, false);
      return;
    }
    applyMove(p, dx / d, dy / d, dt, false, capMul, accelMul);
  }

  // --- AI targets ---------------------------------------------------------
  function gkTarget(p, team) {
    const gx = ownGoalXFor(team);
    const edge = team === BLUE ? gx + 18 : gx - 18;
    const ty = clamp(state.ball.y, GOAL_TOP + 12, GOAL_BOTTOM - 12);
    // Step out a little when the ball is far away, hug the line when close.
    const ballDist = Math.abs(state.ball.x - gx);
    const stepOut = clamp((500 - ballDist) / 500, 0, 1) * 26;
    return { x: edge + (team === BLUE ? stepOut : -stepOut), y: ty };
  }

  function redDecide(p, dt) {
    // Red re-decides only every AI.redReaction seconds: a beat slow.
    p.aiTimer -= dt;
    if (p.aiTimer > 0) return;
    p.aiTimer = AI.redReaction;
    const ball = state.ball;
    const gx = goalXFor(RED);
    if (ball.owner === state.players.indexOf(p)) {
      // I have it: dribble at the blue goal, shoot in range.
      p.aiX = gx;
      p.aiY = PITCH_CY;
      return;
    }
    if (ball.owner < 0 && state.ball.passTarget === state.players.indexOf(p)) {
      // A pass is coming to me: move to meet it, leading the ball.
      p.aiX = ball.x + ball.vx * 0.3;
      p.aiY = ball.y + ball.vy * 0.3;
      return;
    }
    if (teamOf(ball.owner) === RED && ball.owner >= 0) {
      // A teammate has it: spread goal-side, forwards make runs.
      if (p.role === 'FW') {
        p.aiX = clamp(p.homeX - 260, PITCH.x + 40, RED_GOAL_X - 40);
        p.aiY = p.homeY + (ball.y - PITCH_CY) * 0.3;
      } else {
        p.aiX = p.homeX + (ball.x - p.homeX) * 0.25;
        p.aiY = p.homeY + (ball.y - p.homeY) * 0.25;
      }
      return;
    }
    // Nobody has it or blue has it: nearest chases, rest hold shape.
    const nearest = nearestPlayerToBall(RED);
    if (state.players.indexOf(p) === nearest) {
      p.aiX = ball.x;
      p.aiY = ball.y;
    } else if (p.role === 'DF') {
      p.aiX = p.homeX + (ball.x - p.homeX) * 0.3;
      p.aiY = p.homeY + (ball.y - p.homeY) * 0.3;
    } else {
      p.aiX = clamp(p.homeX - 120, PITCH.x + 40, RED_GOAL_X - 40);
      p.aiY = p.homeY;
    }
  }

  function blueSupportTarget(p) {
    const ball = state.ball;
    if (ball.owner < 0 && state.ball.passTarget === state.players.indexOf(p)) {
      // A pass is coming to me: move to meet it, leading the ball.
      return { x: ball.x + ball.vx * 0.3, y: ball.y + ball.vy * 0.3 };
    }
    if (p.role === 'FW' && teamOf(ball.owner) === BLUE) {
      // Make a run toward the red goal, off the ball.
      return { x: clamp(p.homeX + 320, PITCH.x + 40, RED_GOAL_X - 30), y: clamp(ball.y + (p.homeY - PITCH_CY) * 0.6, PITCH.y + 30, PITCH.y + PITCH.height - 30) };
    }
    // Hold a spread shape, leaning toward the ball.
    return {
      x: clamp(p.homeX + (ball.x - p.homeX) * 0.35, PITCH.x + 20, RED_GOAL_X - 20),
      y: clamp(p.homeY + (ball.y - p.homeY) * 0.35, PITCH.y + 20, PITCH.y + PITCH.height - 20),
    };
  }

  function redShoot(p) {
    const gx = goalXFor(RED);
    const dx = gx - state.ball.x;
    const dy = PITCH_CY - state.ball.y;
    const base = Math.atan2(dy, dx);
    const err = ((random() * 2 - 1) * AI.redShotErrorDeg * Math.PI) / 180;
    const speed = 640 + random() * 160;
    state.ball.vx = Math.cos(base + err) * speed;
    state.ball.vy = Math.sin(base + err) * speed;
    state.ball.vz = 70 + random() * 90;
    state.ball.shot = true;
    state.ball.lockTimer = 0.2;
    state.ball.passTarget = -1;
    state.ball.owner = -1;
    state.ball.ignore = state.players.indexOf(p);
    state.ball.ignoreTimer = 0.3;
    state.ball.lastTouch = RED;
    state.lastShooter = state.players.indexOf(p);
    p.hasBall = false;
    state.stats.shotsRed += 1;
  }

  function redPass(p) {
    // Pass to the red teammate furthest upfield with the most space.
    const me = state.players.indexOf(p);
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 5; i < 10; i += 1) {
      if (i === me || state.players[i].role === 'GK') continue;
      const t = state.players[i];
      const forward = PITCH_CX - t.x; // positive = further upfield for red
      let nearestBlue = Infinity;
      for (let j = 0; j < 5; j += 1) {
        nearestBlue = Math.min(nearestBlue, dist(t.x, t.y, state.players[j].x, state.players[j].y));
      }
      const score = forward * 0.7 + nearestBlue;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) return false;
    const t = state.players[best];
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * PLAYER.passSpeed;
    state.ball.vy = (dy / d) * PLAYER.passSpeed;
    state.ball.vz = 0;
    state.ball.shot = false;
    // The pass belongs to its receiver for the first 0.35 s: nobody
    // standing next to the passer can snatch it off the boot.
    state.ball.lockTimer = 0.35;
    state.ball.passTarget = best;
    state.ball.owner = -1;
    state.ball.ignore = me;
    state.ball.ignoreTimer = 0.25;
    state.ball.lastTouch = RED;
    p.hasBall = false;
    return true;
  }

  function gkClear(p) {
    // Keeper clears upfield to the furthest-forward teammate.
    const team = teamOf(state.players.indexOf(p));
    const lo = team === BLUE ? 0 : 5;
    let best = lo + 3;
    let bestX = team === BLUE ? -Infinity : Infinity;
    for (let i = lo; i < lo + 5; i += 1) {
      if (state.players[i].role === 'GK') continue;
      const x = state.players[i].x;
      if ((team === BLUE && x > bestX) || (team === RED && x < bestX)) { bestX = x; best = i; }
    }
    const t = state.players[best];
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * 560;
    state.ball.vy = (dy / d) * 560;
    state.ball.vz = 40;
    state.ball.shot = false;
    state.ball.lockTimer = 0.2;
    state.ball.passTarget = -1;
    state.ball.owner = -1;
    state.ball.ignore = state.players.indexOf(p);
    state.ball.ignoreTimer = 0.3;
    state.ball.lastTouch = team;
    p.hasBall = false;
    p.gkHold = 0;
  }

  function takePossession(index) {
    const p = state.players[index];
    state.ball.owner = index;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.z = 0;
    state.ball.shot = false;
    state.ball.lockTimer = 0;
    state.ball.passTarget = -1;
    state.ball.lastTouch = teamOf(index);
    state.players.forEach((q) => { q.hasBall = false; });
    p.hasBall = true;
    p.gkHold = 0;
  }

  function doGoal(scoringTeam) {
    if (scoringTeam === BLUE) state.score.blue += 1;
    else state.score.red += 1;
    state.goalTeam = scoringTeam;
    const shooter = state.lastShooter;
    state.goalScorer = shooter >= 0 && teamOf(shooter) === scoringTeam
      ? state.players[shooter].name
      : teamName(scoringTeam);
    addLog(LOG_TEMPLATES.goal(state.goalScorer, minute()));
    state.phase = 'goal';
    state.phaseTimer = 2.0;
    state.ball.owner = -1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.kickoffTeam = scoringTeam === BLUE ? RED : BLUE;
    return EVENTS.GOAL;
  }

  function doOut(kind, takingTeam, x, y, label) {
    state.restart = { kind, team: takingTeam, x, y };
    state.phase = 'deadball';
    state.phaseTimer = 1.0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    addLog(label);
    return EVENTS.OUT;
  }

  function applyRestart() {
    const r = state.restart;
    if (!r) { state.phase = 'play'; return; }
    state.restart = null;
    let taker = -1;
    if (r.kind === 'goalkick') {
      taker = r.team === BLUE ? 0 : 5;
    } else if (r.kind === 'corner') {
      taker = r.team === BLUE ? 3 : 8;
    } else {
      // Throw-in: nearest outfielder of the taking team.
      const lo = r.team === BLUE ? 1 : 6;
      let bestD = Infinity;
      for (let i = lo; i < lo + 4; i += 1) {
        const d = dist(state.players[i].x, state.players[i].y, r.x, r.y);
        if (d < bestD) { bestD = d; taker = i; }
      }
    }
    const p = state.players[taker];
    p.x = r.x;
    p.y = r.y;
    p.vx = 0;
    p.vy = 0;
    state.ball.x = r.x;
    state.ball.y = r.y;
    state.ball.z = 0; state.ball.vz = 0;
    state.ball.vx = 0; state.ball.vy = 0;
    takePossession(taker);
    state.phase = 'play';
  }

  function checkGoalAndOut() {
    const b = state.ball;
    const speed = Math.hypot(b.vx, b.vy);
    // Goal: crossed the line inside the mouth, moving into the goal. The
    // direction matters: a keeper's clearance starting behind his own
    // line, rolling back into play, is not an own goal.
    if (b.x - BALL.radius <= BLUE_GOAL_X && b.vx < 0 && b.y > GOAL_TOP && b.y < GOAL_BOTTOM) {
      return doGoal(RED);
    }
    if (b.x + BALL.radius >= RED_GOAL_X && b.vx > 0 && b.y > GOAL_TOP && b.y < GOAL_BOTTOM) {
      return doGoal(BLUE);
    }
    // Behind the goal, outside the mouth: goal kick or corner — but only
    // once the ball is actually leaving, is deep in the net, or has died.
    // A ball rolling back into play stays in play.
    if (b.x < BLUE_GOAL_X || b.x > RED_GOAL_X) {
      const movingOut = (b.x < BLUE_GOAL_X && b.vx < 0) || (b.x > RED_GOAL_X && b.vx > 0);
      const deep = b.x < BLUE_GOAL_X - GOAL.depth || b.x > RED_GOAL_X + GOAL.depth;
      if (!movingOut && !deep && speed >= 30) return 0;
      const attackingLeft = b.x < BLUE_GOAL_X; // red attacks left
      const attackingTeam = attackingLeft ? RED : BLUE;
      const defendingTeam = attackingLeft ? BLUE : RED;
      const gx = attackingLeft ? BLUE_GOAL_X : RED_GOAL_X;
      const cy = b.y < PITCH_CY ? PITCH.y + 20 : PITCH.y + PITCH.height - 20;
      if (b.lastTouch === attackingTeam) {
        // Attacker touched it last: goal kick for the defenders.
        const gkx = defendingTeam === BLUE ? BLUE_GOAL_X + 60 : RED_GOAL_X - 60;
        return doOut('goalkick', defendingTeam, gkx, PITCH_CY, LOG_TEMPLATES.goalKick(teamName(defendingTeam)));
      }
      // Defender touched it last: corner for the attackers.
      return doOut('corner', attackingTeam, gx + (attackingLeft ? 24 : -24), cy, LOG_TEMPLATES.corner(teamName(attackingTeam)));
    }
    // Touchline: throw-in to the team that did not touch it last.
    if (b.y < PITCH.y || b.y > PITCH.y + PITCH.height) {
      const taking = b.lastTouch === BLUE ? RED : BLUE;
      const ty = b.y < PITCH.y ? PITCH.y + 2 : PITCH.y + PITCH.height - 2;
      const tx = clamp(b.x, PITCH.x + 20, RED_GOAL_X - 20);
      return doOut('throw', taking, tx, ty, LOG_TEMPLATES.throwIn(teamName(taking)));
    }
    return 0;
  }

  function step(dt, ctl) {
    if (state.phase === 'fulltime') return 0;
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        placeKickoff(state.kickoffTeam);
        addLog(LOG_TEMPLATES.kickoff(teamName(state.kickoffTeam)));
        return EVENTS.KICKOFF;
      }
      return 0;
    }
    if (state.phase === 'deadball') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) applyRestart();
      return 0;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        return EVENTS.KICKOFF;
      }
      return 0;
    }

    // --- play -------------------------------------------------------------
    let events = 0;
    state.elapsed += dt;
    if (state.elapsed >= MATCH_SECONDS) {
      state.elapsed = MATCH_SECONDS;
      state.phase = 'fulltime';
      state.result = state.score.blue > state.score.red ? 'win'
        : state.score.blue < state.score.red ? 'loss' : 'draw';
      state.winner = state.result === 'win' ? 'blue' : state.result === 'loss' ? 'red' : null;
      addLog(LOG_TEMPLATES.fulltime(
        state.result === 'win' ? 'Comets win' : state.result === 'loss' ? 'Foxes win' : 'Draw',
      ));
      return EVENTS.FULLTIME;
    }

    const ball = state.ball;
    if (ball.ignoreTimer > 0) ball.ignoreTimer -= dt;
    if (ball.lockTimer > 0) ball.lockTimer -= dt;

    const ctrl = controlledIndex();

    // --- controlled player (human / autopilot) ---------------------------
    const cp = state.players[ctrl];
    const hasBall = ball.owner === ctrl;
    if (hasBall && ctl.shoot) {
      // Plant the feet the moment the shot starts charging: a shooter
      // stops dead instead of gliding on into the keeper's arms.
      if (state.charge === 0) { cp.vx = 0; cp.vy = 0; }
      state.charge = Math.min(1, state.charge + PLAYER.chargeRate * dt);
    }
    if (hasBall && ctl.shootRelease && state.charge > 0.05) {
      const gx = goalXFor(BLUE);
      const aimY = PITCH_CY + (ctl.ay || 0) * 70;
      const dx = gx - ball.x;
      const dy = aimY - ball.y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = PLAYER.shotBase + state.charge * (PLAYER.shotMax - PLAYER.shotBase);
      ball.vx = (dx / d) * speed;
      ball.vy = (dy / d) * speed;
      ball.vz = 60 + state.charge * 160;
      ball.shot = true;
      ball.lockTimer = 0.2;
      ball.passTarget = -1;
      ball.owner = -1;
      ball.ignore = ctrl;
      ball.ignoreTimer = 0.3;
      ball.lastTouch = BLUE;
      state.lastShooter = ctrl;
      cp.hasBall = false;
      state.stats.shotsBlue += 1;
      state.charge = 0;
      events |= EVENTS.SHOT;
    } else if (hasBall && ctl.passX != null && ctl.passY != null) {
      // Pass to the teammate nearest the click direction.
      const dx = ctl.passX - cp.x;
      const dy = ctl.passY - cp.y;
      const dl = Math.hypot(dx, dy) || 1;
      let best = -1;
      let bestDot = -Infinity;
      for (let i = 1; i < 5; i += 1) {
        if (i === ctrl) continue;
        const t = state.players[i];
        const tx = t.x - cp.x;
        const ty = t.y - cp.y;
        const tl = Math.hypot(tx, ty) || 1;
        const dot = (tx / tl) * (dx / dl) + (ty / tl) * (dy / dl);
        if (dot > bestDot) { bestDot = dot; best = i; }
      }
      if (best >= 0 && bestDot > -0.5) {
        const t = state.players[best];
        const tx = t.x + t.vx * 0.2 - cp.x;
        const ty = t.y + t.vy * 0.2 - cp.y;
        const tl = Math.hypot(tx, ty) || 1;
        ball.vx = (tx / tl) * PLAYER.passSpeed;
        ball.vy = (ty / tl) * PLAYER.passSpeed;
        ball.vz = 0;
        ball.shot = false;
        ball.lockTimer = 0.35;
        ball.passTarget = best;
        ball.owner = -1;
        ball.ignore = ctrl;
        ball.ignoreTimer = 0.25;
        ball.lastTouch = BLUE;
        cp.hasBall = false;
        state.charge = 0;
      }
    }
    if (!hasBall) state.charge = 0;
    applyMove(cp, ctl.ax || 0, ctl.ay || 0, dt, !!ctl.sprint);

    // --- everyone else ----------------------------------------------------
    for (let i = 0; i < 10; i += 1) {
      if (i === ctrl) continue;
      const p = state.players[i];
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      const team = teamOf(i);
      if (p.role === 'GK') {
        if (p.hasBall) {
          p.gkHold += dt;
          applyMove(p, 0, 0, dt, false);
          if (p.gkHold >= AI.gkHoldSeconds) gkClear(p);
          continue;
        }
        // Dive when the ball comes in hot toward my goal: go to where it
        // will cross my line, not where it is now.
        const gx = ownGoalXFor(team);
        const towardMe = team === BLUE ? ball.vx < -80 : ball.vx > 80;
        const inRange = dist(p.x, p.y, ball.x, ball.y) < AI.gkDiveRange;
        if (ball.owner < 0 && towardMe && inRange && ball.z < 40) {
          // A dive is an explosive change of direction: kill the tracking
          // momentum the moment the dive starts, then lunge at the
          // intercept point.
          if (!p.diving) { p.vx = 0; p.vy = 0; p.diving = true; }
          const flight = ball.vx !== 0 ? (gx - ball.x) / ball.vx : 0;
          const crossY = clamp(ball.y + ball.vy * Math.max(0, flight), GOAL_TOP + 8, GOAL_BOTTOM - 8);
          const diveX = team === BLUE ? gx + 14 : gx - 14;
          moveToward(p, diveX, crossY, dt, AI.gkDiveSpeed / maxSpeedFor(p), AI.gkDiveAccel / PLAYER.accel);
        } else {
          p.diving = false;
          const t = gkTarget(p, team);
          moveToward(p, t.x, t.y, dt, 1);
        }
        continue;
      }
      if (team === RED) {
        redDecide(p, dt);
        if (p.hasBall) {
          const gx = goalXFor(RED);
          const goalDist = dist(ball.x, ball.y, gx, PITCH_CY);
          const nearestBlue = dist(p.x, p.y, state.players[nearestPlayerToBall(BLUE)].x, state.players[nearestPlayerToBall(BLUE)].y);
          if (goalDist < AI.redShootRange) {
            // Wind up like a human shooter: plant, 0.3 s, then strike.
            // The pause is the keeper's chance, mirroring the blue charge.
            if (p.windup === 0) { p.vx = 0; p.vy = 0; }
            if (p.windup < 0.3) {
              p.windup += dt;
              applyMove(p, 0, 0, dt, false);
            } else {
              p.windup = 0;
              redShoot(p);
            }
          } else if (nearestBlue < AI.pressDistance) {
            p.windup = 0;
            redPass(p);
          } else {
            p.windup = 0;
            moveToward(p, p.aiX, p.aiY, dt, 1);
          }
        } else {
          moveToward(p, p.aiX, p.aiY, dt, 1);
        }
      } else {
        // Blue support players.
        const t = blueSupportTarget(p);
        moveToward(p, t.x, t.y, dt, 1);
      }
    }
    cp.tackleCooldown = Math.max(0, cp.tackleCooldown - dt);

    // --- ball -------------------------------------------------------------
    if (ball.owner >= 0) {
      const owner = state.players[ball.owner];
      ball.x = owner.x + owner.fx * BALL.dribbleOffset;
      ball.y = owner.y + owner.fy * BALL.dribbleOffset;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      if (teamOf(ball.owner) === BLUE) state.stats.possessionBlue += dt;
      // Tackle: an opponent close to the owner, cooldown ready, steals it.
      // Both players take the cooldown, so the ball cannot ping-pong
      // between two shirts standing next to each other. A keeper who has
      // just claimed the ball is protected until he clears it.
      const ownerP = state.players[ball.owner];
      const keeperProtected = ownerP.role === 'GK' && ownerP.gkHold < 0.6;
      for (let i = 0; i < 10 && !keeperProtected; i += 1) {
        if (teamOf(i) === teamOf(ball.owner)) continue;
        const t = state.players[i];
        if (t.tackleCooldown > 0) continue;
        if (dist(t.x, t.y, owner.x, owner.y) < PLAYER.tackleRange) {
          const victim = ball.owner;
          takePossession(i);
          t.tackleCooldown = PLAYER.tackleCooldown;
          state.players[victim].tackleCooldown = PLAYER.tackleCooldown;
          events |= EVENTS.TACKLE;
          break;
        }
      }
    } else {
      const fric = Math.pow(BALL.friction, dt);
      ball.vx *= fric;
      ball.vy *= fric;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > BALL.maxSpeed) {
        ball.vx = (ball.vx / speed) * BALL.maxSpeed;
        ball.vy = (ball.vy / speed) * BALL.maxSpeed;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // Shot height: rises, then falls back to the ground.
      if (ball.z > 0 || ball.vz !== 0) {
        ball.z += ball.vz * dt;
        ball.vz -= BALL.gravity * dt;
        if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
      }
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 6) ball.trail.pop();

      // Goal / out of bounds.
      events |= checkGoalAndOut();
      if (state.phase !== 'play') return events;

      // Possession: nearest player in range claims a loose, low ball.
      // A keeper can claim a ball up to chest height; outfielders need it
      // on the ground, so a rising shot cannot be trapped by a defender.
      // While a kick is locked, only its intended receiver may claim it.
      if (ball.z < 40) {
        let best = -1;
        let bestD = BALL.possessRange;
        for (let i = 0; i < 10; i += 1) {
          if (i === ball.ignore && ball.ignoreTimer > 0) continue;
          if (ball.lockTimer > 0 && i !== ball.passTarget) continue;
          const p = state.players[i];
          if (p.role !== 'GK' && ball.z >= 10) continue;
          const d = dist(p.x, p.y, ball.x, ball.y);
          if (d < bestD) { bestD = d; best = i; }
        }
        if (best >= 0) {
          const p = state.players[best];
          // A save is a keeper claiming a shot that was flying at his goal.
          const flyingAtGoal = teamOf(best) === BLUE ? ball.vx < -400 : ball.vx > 400;
          if (p.role === 'GK' && ball.shot && flyingAtGoal) {
            if (teamOf(best) === BLUE) state.stats.savesBlue += 1;
            else state.stats.savesRed += 1;
            addLog(LOG_TEMPLATES.save(p.name));
            events |= EVENTS.SAVE;
          }
          takePossession(best);
        }
      }
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    startMatch,
    restart,
    step,
    minute,
    half,
    controlledIndex,
    nearestPlayerToBall,
    EVENTS,
    STEP,
  };
}
