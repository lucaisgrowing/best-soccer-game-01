# Golden Boot Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lucaisgrowing/best-soccer-game-01/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lucaisgrowing/best-soccer-game-01/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

Five-a-side arcade football, top-down. You are the **Azure Comets**; the
**Crimson Foxes** are the AI. Ninety football minutes in 120 real seconds —
most goals at the whistle wins, and a draw is a result, not a dead end.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). Press Space or click to kick off.

- **WASD / arrows** — move the ringed player (the game switches it for you
  as the ball moves)
- **Shift** — sprint (stamina drains, then comes back)
- **Space** — shoot: hold to charge the power bar, release to fire; steer
  the aim with the movement keys while you charge
- **Click** — pass toward the teammate nearest where you clicked
- **P / Esc** — pause · **M** — mute

Kickoff at centre after every goal; the conceding team kicks off. Out over
the touchline is a throw-in to the other team; out behind the goal is a goal
kick or a corner, decided by who touched it last. At 90' the whistle blows
and the full-time screen shows the score, shots, saves and possession.

## The other team

Red is fully AI and deliberately a beat slow: it re-decides every quarter
of a second and its shots carry a few degrees of error, so a good move
beats it. Its forwards dribble at your goal and shoot inside 300 px; its
keeper tracks the ball along the goal line and dives when the ball comes in
hot. Your own keeper does the same for you, and your other blue shirts
spread into open space instead of chasing the ball.

## Under the hood

Vanilla JS + canvas 2D, no libraries, no network, no audio files — every
pixel is drawn in code and every sound is WebAudio synthesis. The match is
deterministic: mulberry32, seed 1, and the autopilot plays the real rules
through `world.step` only, so the same seed always plays the same match.
`?selftest=1` stages all four shots and plays a full match twice to prove
it. `?shot=title|play|goal|fulltime&seed=1` stages a screenshot frame.

Entry for the make.fun competition
[best-soccer-game-20261207-1600](https://make.fun/c/best-soccer-game-20261207-1600).
MIT licensed.
