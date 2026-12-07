// Golden Boot Derby — autopilot: plays the real rules through world.step.
// It steers the controlled blue player only; the other blue shirts are the
// world's own support AI. Strong enough that the seeded match ends in a
// blue win: red is a beat slow (0.25 s re-decisions) and its shots carry
// error, while this pilot shoots early and passes under pressure.
//
// ctlFor(world) takes the world object from createWorld: world.state plus
// world.controlledIndex().
import { PITCH, PITCH_CY, AI } from './config.js';

const RED_GOAL_X = PITCH.x + PITCH.width;

export function createAutopilot() {
  let charging = false;
  let chargeTime = 0;
  let aimSide = 1; // alternate corners: +1 low, -1 high
  let shotCount = 0;

  function ctlFor(world) {
    const state = world.state;
    const ball = state.ball;
    const players = state.players;
    const ctrl = world.controlledIndex();
    const me = players[ctrl];
    const owner = ball.owner;
    const iOwnIt = owner === ctrl;
    const blueOwns = owner >= 0 && owner < 5;

    // With the ball: dribble at the red goal, shoot in range, pass when
    // a red shirt closes in.
    if (iOwnIt) {
      const goalDist = Math.hypot(RED_GOAL_X - ball.x, PITCH_CY - ball.y);
      let nearestRed = Infinity;
      for (let i = 5; i < 10; i += 1) {
        nearestRed = Math.min(nearestRed, Math.hypot(players[i].x - me.x, players[i].y - me.y));
      }
      if (nearestRed < AI.pressDistance) {
        // Pass to the forward furthest upfield.
        const fw = players[3].x > players[4].x ? players[3] : players[4];
        const target = fw === me ? (players[3] === me ? players[4] : players[3]) : fw;
        charging = false;
        chargeTime = 0;
        return { ax: 0, ay: 0, shoot: false, shootRelease: false, passX: target.x, passY: target.y, sprint: false };
      }
      if (goalDist < AI.blueShootRange) {
        if (!charging) { charging = true; chargeTime = 0; }
        chargeTime += 1 / 60;
        if (chargeTime >= 0.45) {
          // ~0.72 charge: a firm shot, not a wild one. Aim at a corner,
          // not at the keeper: the aim key steers the shot off-centre.
          charging = false;
          chargeTime = 0;
          shotCount += 1;
          aimSide = shotCount % 2 === 0 ? 1 : -1;
          return { ax: 0, ay: aimSide, shoot: false, shootRelease: true, passX: null, passY: null, sprint: false };
        }
        // Plant and shoot: stop dribbling while the shot charges, so the
        // strike comes from range and the keeper has a chance to reach it.
        return { ax: 0, ay: 0, shoot: true, shootRelease: false, passX: null, passY: null, sprint: false };
      }
      charging = false;
      chargeTime = 0;
      const dx = RED_GOAL_X - me.x;
      const dy = PITCH_CY - me.y;
      const d = Math.hypot(dx, dy) || 1;
      const far = d > 240;
      return { ax: dx / d, ay: dy / d, shoot: false, shootRelease: false, passX: null, passY: null, sprint: far };
    }

    // Blue owns it but I am not the carrier: get open upfield.
    if (blueOwns) {
      const dx = RED_GOAL_X - me.x;
      const dy = (me.homeY - PITCH_CY) * 0.5 + PITCH_CY - me.y;
      const d = Math.hypot(dx, dy) || 1;
      return { ax: dx / d, ay: dy / d, shoot: false, shootRelease: false, passX: null, passY: null, sprint: false };
    }

    // Nobody owns it or red owns it: chase the ball, sprint only if it is
    // a long way off, so the press is not relentless.
    charging = false;
    chargeTime = 0;
    const dx = ball.x - me.x;
    const dy = ball.y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    return { ax: dx / d, ay: dy / d, shoot: false, shootRelease: false, passX: null, passY: null, sprint: d > 400 };
  }

  return { ctlFor };
}

// A ctl that does nothing — used for the title shot's idle minute.
export function idleCtl() {
  return { ax: 0, ay: 0, shoot: false, shootRelease: false, passX: null, passY: null, sprint: false };
}
