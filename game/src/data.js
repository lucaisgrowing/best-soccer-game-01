// Golden Boot Derby — fixed content: teams, players, log lines.
// All names are invented. No real clubs, no real players.
import { PITCH, PITCH_CX, PITCH_CY } from './config.js';

export const TEAMS = {
  blue: { name: 'Azure Comets', short: 'AZR', colour: '#2563eb', light: '#60a5fa' },
  red: { name: 'Crimson Foxes', short: 'CRF', colour: '#dc2626', light: '#f87171' },
};

// Formation, in absolute pitch coordinates. Blue defends the left goal and
// attacks right; red is the mirror image across the centre line.
const BLUE_HOME = {
  gk: [PITCH.x + 26, PITCH_CY],
  df1: [320, 200],
  df2: [320, 520],
  fw1: [560, 290],
  fw2: [560, 430],
};

function mirrorX(x) {
  return PITCH.x + PITCH.width - (x - PITCH.x);
}

// PLAYERS[0..4] are blue, [5..9] are red. Index order is stable: it is what
// the world, the renderer and the autopilot all use to find a player.
export const PLAYERS = [
  { team: 'blue', name: 'Bramble', number: 1, role: 'GK', homeX: BLUE_HOME.gk[0], homeY: BLUE_HOME.gk[1] },
  { team: 'blue', name: 'Ash', number: 4, role: 'DF', homeX: BLUE_HOME.df1[0], homeY: BLUE_HOME.df1[1] },
  { team: 'blue', name: 'Rowan', number: 5, role: 'DF', homeX: BLUE_HOME.df2[0], homeY: BLUE_HOME.df2[1] },
  { team: 'blue', name: 'Kite', number: 9, role: 'FW', homeX: BLUE_HOME.fw1[0], homeY: BLUE_HOME.fw1[1] },
  { team: 'blue', name: 'Vale', number: 10, role: 'FW', homeX: BLUE_HOME.fw2[0], homeY: BLUE_HOME.fw2[1] },
  { team: 'red', name: 'Ember', number: 1, role: 'GK', homeX: mirrorX(BLUE_HOME.gk[0]), homeY: BLUE_HOME.gk[1] },
  { team: 'red', name: 'Flint', number: 4, role: 'DF', homeX: mirrorX(BLUE_HOME.df1[0]), homeY: BLUE_HOME.df1[1] },
  { team: 'red', name: 'Sable', number: 5, role: 'DF', homeX: mirrorX(BLUE_HOME.df2[0]), homeY: BLUE_HOME.df2[1] },
  { team: 'red', name: 'Rust', number: 9, role: 'FW', homeX: mirrorX(BLUE_HOME.fw1[0]), homeY: BLUE_HOME.fw1[1] },
  { team: 'red', name: 'Cinder', number: 10, role: 'FW', homeX: mirrorX(BLUE_HOME.fw2[0]), homeY: BLUE_HOME.fw2[1] },
];

export const KICKOFF_SPOT = { x: PITCH_CX, y: PITCH_CY };

// Match-event log lines. The world keeps the last few on screen.
export const LOG_TEMPLATES = {
  goal: (scorer, minute) => `${scorer} scores! ${minute}'`,
  kickoff: (team) => `${team} kick off`,
  fulltime: (result) => `Full time — ${result}`,
  save: (keeper) => `${keeper} makes the save!`,
  throwIn: (team) => `Throw-in ${team}`,
  corner: (team) => `Corner ${team}`,
  goalKick: (team) => `Goal kick ${team}`,
};
