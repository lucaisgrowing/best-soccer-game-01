// Golden Boot Derby — boot, fixed-step loop, screens, ?shot= / ?selftest=1.
// Play it: open game/index.html in a desktop browser. Kick off with Space
// or a click; the ringed player is yours.
import { STEP, SCREENS, EVENTS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput, ACTIONS } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot, shotSummary } from './shots.js';

const BEST_KEY = 'goldenboot.best';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : 1;
const shotName = params.get('shot');
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function freshWorld() {
  return createWorld(createRandom(seed));
}

function paint(world, screen, best) {
  renderer.draw(world.state, screen, best, world.controlledIndex());
}

function runShot(name) {
  const world = freshWorld();
  const staged = stageShot(name, world);
  paint(world, staged.screen, staged.best);
  requestAnimationFrame(() => {
    paint(world, staged.screen, staged.best);
    window.__shotReady = true;
  });
}

function runSelftest() {
  const started = performance.now();
  const results = {};
  for (const name of ['title', 'play', 'goal', 'fulltime']) {
    const world = freshWorld();
    const t0 = performance.now();
    const staged = stageShot(name, world);
    const summary = shotSummary(world);
    summary.screen = staged.screen;
    summary.stageMs = Math.round(performance.now() - t0);
    results[name] = summary;
  }
  // Determinism: stage the full match twice from the same seed and compare.
  const a = freshWorld();
  stageShot('fulltime', a);
  const b = freshWorld();
  stageShot('fulltime', b);
  const key = (w) => JSON.stringify([
    w.state.score.blue, w.state.score.red, w.minute(), w.state.result,
    w.state.stats.shotsBlue, w.state.stats.shotsRed,
    w.state.stats.savesBlue, w.state.stats.savesRed,
    Math.round(w.state.stats.possessionBlue),
  ]);
  const deterministic = key(a) === key(b);
  const won = a.state.result === 'win';
  const report = {
    passed: deterministic && won && results.goal.scoreBlue >= 1 && results.goal.phase === 'goal'
      && results.play.ballX > 760 && results.play.phase === 'play',
    deterministic,
    won,
    seed,
    ms: Math.round(performance.now() - started),
    shots: results,
  };
  const pre = document.getElementById('selftest');
  if (pre) pre.textContent = JSON.stringify(report, null, 2);
  window.__shotReady = true;
}

function runGame() {
  let world = freshWorld();
  let screen = SCREENS.TITLE;
  let best = null;
  try { best = window.localStorage.getItem(BEST_KEY); } catch { best = null; }
  let accumulator = 0;
  let last = performance.now();
  let paused = false;

  function startGame() {
    world = freshWorld();
    world.startMatch();
    screen = SCREENS.PLAY;
    accumulator = 0;
    audio.unlock();
    audio.click();
    status.textContent = 'Match started. Azure Comets versus Crimson Foxes.';
  }

  function playAgain() {
    startGame();
  }

  function handleEvents(events) {
    if (events & EVENTS.GOAL) {
      audio.goalCheer();
      audio.whistle(false);
      status.textContent = `Goal! ${world.state.goalScorer} scores.`;
    }
    if (events & EVENTS.SHOT) audio.kick();
    if (events & EVENTS.SAVE) audio.save();
    if (events & EVENTS.TACKLE) audio.bounce();
    if (events & EVENTS.FULLTIME) {
      audio.whistle(true);
      const s = world.state;
      const label = s.result === 'win' ? `W ${s.score.blue}-${s.score.red}`
        : s.result === 'loss' ? `L ${s.score.blue}-${s.score.red}`
        : `D ${s.score.blue}-${s.score.red}`;
      try { window.localStorage.setItem(BEST_KEY, label); } catch { /* private mode */ }
      best = label;
      status.textContent = `Full time: Azure Comets ${s.score.blue}, Crimson Foxes ${s.score.red}.`;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTIONS.MUTE) audio.toggleMute();
    if (actions & ACTIONS.PAUSE && screen === SCREENS.PLAY) {
      screen = SCREENS.PAUSED;
      paused = true;
    } else if (actions & ACTIONS.PAUSE && screen === SCREENS.PAUSED) {
      screen = SCREENS.PLAY;
      paused = false;
    }
    if (screen === SCREENS.TITLE && (actions & ACTIONS.CONFIRM)) startGame();
    else if (screen === SCREENS.FULLTIME && (actions & ACTIONS.CONFIRM)) playAgain();

    if (screen === SCREENS.PLAY && !paused) {
      accumulator += frameDt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const axes = input.axes();
        const pass = input.takePass();
        const ctl = {
          ax: axes.ax,
          ay: axes.ay,
          shoot: input.shooting(),
          shootRelease: input.takeShootRelease(),
          passX: pass ? pass.x : null,
          passY: pass ? pass.y : null,
          sprint: input.sprinting(),
        };
        const events = world.step(STEP, ctl);
        handleEvents(events);
        if (world.state.phase === 'fulltime') screen = SCREENS.FULLTIME;
      }
    }
    paint(world, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREENS.PLAY) {
      screen = SCREENS.PAUSED;
      paused = true;
    }
  });

  requestAnimationFrame(frame);
}

if (selftest) {
  runSelftest();
} else if (shotName) {
  runShot(shotName);
} else {
  runGame();
}
