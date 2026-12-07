// Golden Boot Derby — all drawing: pitch, players, ball, HUD, screens.
// Canvas backing store is fixed 1280x720; CSS scales it to the window.
import { VIEW, PITCH, PITCH_CX, PITCH_CY, GOAL, GOAL_TOP, GOAL_BOTTOM, BALL, PALETTE, FONT, SCREENS } from './config.js';
import { TEAMS } from './data.js';

const RED_GOAL_X = PITCH.x + PITCH.width;
const BLUE_GOAL_X = PITCH.x;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawGoals() {
    // White frames + net cross-hatch, both ends, outside the pitch.
    for (const [gx, dir] of [[BLUE_GOAL_X, -1], [RED_GOAL_X, 1]]) {
      const x0 = dir < 0 ? gx - GOAL.depth : gx;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x0, GOAL_TOP, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const y = GOAL_TOP + (GOAL.mouth / 4) * i;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + GOAL.depth, y); ctx.stroke();
      }
      for (let i = 0; i <= 3; i += 1) {
        const x = x0 + (GOAL.depth / 3) * i;
        ctx.beginPath(); ctx.moveTo(x, GOAL_TOP); ctx.lineTo(x, GOAL_BOTTOM); ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.line;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx, GOAL_TOP);
      ctx.lineTo(x0 + (dir < 0 ? 0 : GOAL.depth), GOAL_TOP);
      ctx.moveTo(gx, GOAL_BOTTOM);
      ctx.lineTo(x0 + (dir < 0 ? 0 : GOAL.depth), GOAL_BOTTOM);
      ctx.moveTo(x0 + (dir < 0 ? 0 : GOAL.depth), GOAL_TOP);
      ctx.lineTo(x0 + (dir < 0 ? 0 : GOAL.depth), GOAL_BOTTOM);
      ctx.stroke();
    }
  }

  function drawPitch() {
    // Striped mowing: 10 vertical bands.
    const band = PITCH.width / 10;
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
      ctx.fillRect(PITCH.x + band * i, PITCH.y, band + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line, centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.y);
    ctx.lineTo(PITCH_CX, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes + goal boxes + arcs, both ends.
    for (const [gx, dir] of [[BLUE_GOAL_X, 1], [RED_GOAL_X, -1]]) {
      const bx = dir > 0 ? gx : gx - 150;
      ctx.strokeRect(bx, PITCH_CY - 150, 150, 300);
      const gbx = dir > 0 ? gx : gx - 60;
      ctx.strokeRect(gbx, PITCH_CY - 90, 60, 180);
      ctx.beginPath();
      ctx.arc(gx + dir * 105, PITCH_CY, 55, dir > 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, dir > 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx + dir * 105, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    drawGoals();
    // Subtle vignette so the middle reads brighter than the edges.
    const grad = ctx.createRadialGradient(PITCH_CX, PITCH_CY, 300, PITCH_CX, PITCH_CY, 800);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawPlayer(p, controlled, isControlled) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      // Arrow above the controlled player.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 34);
      ctx.lineTo(p.x - 7, p.y - 24);
      ctx.lineTo(p.x + 7, p.y - 24);
      ctx.closePath();
      ctx.fill();
    }
    const team = TEAMS[p.team];
    // Keepers wear gold shirts so the keeper reads at a glance.
    const shirt = p.role === 'GK' ? PALETTE.gold : team.colour;
    ctx.fillStyle = shirt;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (p.role === 'GK') {
      ctx.fillStyle = team.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    if (p.hasBall) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 16, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(ball) {
    // Motion trail, fading.
    ball.trail.forEach((pos, i) => {
      ctx.fillStyle = `rgba(248,250,252,${0.20 - i * 0.03})`;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, BALL.radius - i, 0, Math.PI * 2);
      ctx.fill();
    });
    // Shadow on the ground, then the ball itself, lifted by its height.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const lift = ball.z || 0;
    const r = BALL.radius + lift * 0.03;
    ctx.fillStyle = PALETTE.ball;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(state, screen) {
    // Top scoreboard bar.
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(330, 8, 620, 52, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    const score = `${TEAMS.blue.short} ${state.score.blue} — ${state.score.red} ${TEAMS.red.short}`;
    ctx.fillText(score, 640, 26);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    const clock = screen === SCREENS.TITLE ? "0'  1ST" : `${state.elapsed === 0 ? 0 : Math.floor((state.elapsed / 120) * 90)}'  ${state.elapsed < 60 ? '1ST' : '2ND'}`;
    ctx.fillText(`${clock}   ·   GOLDEN BOOT DERBY`, 640, 50);
    // Bottom hint bar.
    ctx.fillStyle = PALETTE.hudBg;
    roundRect(230, 684, 820, 28, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('WASD / arrows move · Shift sprint · Space hold to shoot, release to fire · Click to pass · P pause · M mute', 640, 698);
    // Event log, last 4 lines, bottom left.
    const lines = state.log.slice(-4);
    ctx.textAlign = 'left';
    ctx.font = `13px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(line, 84, 652 - (lines.length - 1 - i) * 18);
    });
    ctx.textAlign = 'center';
  }

  function drawChargeBar(state, ctrlIndex) {
    if (!state.charge || state.charge <= 0.02) return;
    const p = state.players[ctrlIndex];
    const w = 46;
    const x = p.x - w / 2;
    const y = p.y - 52;
    ctx.fillStyle = 'rgba(8,14,28,0.8)';
    roundRect(x - 2, y - 2, w + 4, 10, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    roundRect(x, y, w * state.charge, 6, 3);
    ctx.fill();
  }

  function drawStaminaBar(state, ctrlIndex) {
    const p = state.players[ctrlIndex];
    if (p.stamina > 99) return;
    const w = 34;
    const x = p.x - w / 2;
    const y = p.y + 24;
    ctx.fillStyle = 'rgba(8,14,28,0.8)';
    roundRect(x - 1, y - 1, w + 2, 6, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.green;
    roundRect(x, y, w * (p.stamina / 100), 4, 2);
    ctx.fill();
  }

  function drawGoalBanner(state) {
    ctx.fillStyle = 'rgba(5,10,25,0.45)';
    ctx.fillRect(0, 250, VIEW.width, 180);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('GOAL!', 640, 320);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`${state.goalScorer}  ·  ${TEAMS.blue.short} ${state.score.blue} — ${state.score.red} ${TEAMS.red.short}`, 640, 372);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5,10,25,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('FIVE-A-SIDE  ·  NINETY MINUTES  ·  ONE GOLDEN BOOT', 640, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 76px ${FONT}`;
    ctx.fillText('GOLDEN BOOT', 640, 258);
    ctx.fillText('DERBY', 640, 336);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('You are the Azure Comets. The Crimson Foxes are waiting.', 640, 396);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO KICK OFF', 640, 470);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('WASD / arrows move · Shift sprint · Space shoot (hold to charge) · Click to pass', 640, 512);
    ctx.fillText('Control the ringed player — the game switches it for you as the ball moves.', 640, 540);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(`Best result: ${best}`, 640, 588);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Azure Comets vs Crimson Foxes — an original arcade football game', 640, 620);
  }

  function drawFulltime(state) {
    ctx.fillStyle = 'rgba(5,10,25,0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    const word = state.result === 'win' ? 'COMETS WIN!' : state.result === 'loss' ? 'FOXES WIN' : 'DRAW';
    ctx.fillStyle = state.result === 'win' ? PALETTE.gold : PALETTE.text;
    ctx.font = `900 72px ${FONT}`;
    ctx.fillText(word, 640, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(`${TEAMS.blue.short} ${state.score.blue} — ${state.score.red} ${TEAMS.red.short}`, 640, 330);
    const s = state.stats;
    const poss = Math.round((s.possessionBlue / 120) * 100);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`Shots ${s.shotsBlue} — ${s.shotsRed}   ·   Saves ${s.savesBlue} — ${s.savesRed}   ·   Possession ${poss}%`, 640, 392);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('PRESS SPACE TO PLAY AGAIN', 640, 470);
  }

  function draw(state, screen, best, ctrlIndex) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#123f2a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawPitch();
    const ctrl = ctrlIndex ?? 0;
    state.players.forEach((p, i) => drawPlayer(p, i === ctrl, screen !== SCREENS.TITLE && i === ctrl));
    drawBall(state.ball);
    if (screen === SCREENS.TITLE) {
      drawHud(state, screen);
      drawTitle(state, best);
      return;
    }
    if (state.phase === 'goal') drawGoalBanner(state);
    drawChargeBar(state, ctrl);
    drawStaminaBar(state, ctrl);
    drawHud(state, screen);
    if (screen === SCREENS.PAUSED) {
      ctx.fillStyle = 'rgba(5,10,25,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `900 56px ${FONT}`;
      ctx.fillText('PAUSED', 640, 340);
      ctx.font = `20px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Press P or Esc to resume', 640, 386);
    }
    if (screen === SCREENS.FULLTIME) {
      drawFulltime(state);
    }
  }

  return { draw };
}
