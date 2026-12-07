// Golden Boot Derby — staging for screenshots and the self-test.
// Every shot is produced by the autopilot playing the real rules through
// world.step only, from the same seed, so a shot is always the same frame.
import { STEP, SCREENS } from './config.js';
import { createAutopilot } from './autopilot.js';

function playSteps(world, pilot, seconds, until) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, pilot.ctlFor(world));
    if (until && until(world.state)) return true;
  }
  return false;
}

export function stageShot(name, world) {
  const pilot = createAutopilot();
  const state = world.state;

  if (name === 'title') {
    world.reset();
    // No steps: the title shows the exact kickoff formation.
    return { screen: SCREENS.TITLE, best: null };
  }

  if (name === 'play') {
    world.startMatch();
    playSteps(world, pilot, 90, (s) => s.ball.owner >= 0 && s.ball.owner < 5 && s.ball.x > 760);
    // One more second of play, unless a goal interrupts the picture or
    // the ball comes loose (a shot has just been taken).
    const before = state.score.blue;
    playSteps(world, pilot, 1, (s) => s.score.blue !== before || s.phase !== 'play' || s.ball.owner < 0);
    return { screen: SCREENS.PLAY, best: null };
  }

  if (name === 'goal') {
    world.startMatch();
    playSteps(world, pilot, 150, (s) => s.score.blue >= 1);
    // Step 0.8 s into the banner so GOAL! is on screen with the new score.
    for (let i = 0; i < 48; i += 1) world.step(STEP, pilot.ctlFor(world));
    return { screen: SCREENS.PLAY, best: null };
  }

  if (name === 'fulltime') {
    world.startMatch();
    playSteps(world, pilot, 300, (s) => s.phase === 'fulltime');
    const best = state.result === 'win'
      ? `W ${state.score.blue}-${state.score.red}`
      : state.result === 'loss'
        ? `L ${state.score.blue}-${state.score.red}`
        : `D ${state.score.blue}-${state.score.red}`;
    return { screen: SCREENS.FULLTIME, best };
  }

  throw new Error(`unknown shot: ${name}`);
}

// A short summary of a staged world, for the self-test report.
export function shotSummary(world) {
  const s = world.state;
  return {
    screen: null,
    elapsed: Math.round(s.elapsed * 100) / 100,
    minute: world.minute(),
    scoreBlue: s.score.blue,
    scoreRed: s.score.red,
    result: s.result,
    phase: s.phase,
    shotsBlue: s.stats.shotsBlue,
    shotsRed: s.stats.shotsRed,
    savesBlue: s.stats.savesBlue,
    savesRed: s.stats.savesRed,
    possessionBluePct: Math.round((s.stats.possessionBlue / 120) * 100),
    ballX: Math.round(s.ball.x),
    ballOwner: s.ball.owner,
  };
}
