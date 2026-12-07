// Golden Boot Derby — tuning numbers and palette.
// Every magic number in the game lives here so the sim, the AI and the
// renderer all agree on the same pitch, speeds and colours.
export const VIEW = { width: 1280, height: 720 };

export const PITCH = { x: 60, y: 78, width: 1160, height: 564 };
export const PITCH_CX = PITCH.x + PITCH.width / 2; // 640
export const PITCH_CY = PITCH.y + PITCH.height / 2; // 360

export const STEP = 1 / 60;
export const MATCH_SECONDS = 120; // real seconds = 90 football minutes
export const FOOTBALL_MINUTES = 90;

export const GOAL = { mouth: 180, depth: 34 };
export const GOAL_TOP = PITCH_CY - GOAL.mouth / 2; // 270
export const GOAL_BOTTOM = PITCH_CY + GOAL.mouth / 2; // 450

export const PLAYER = {
  radius: 13,
  accel: 900,
  maxSpeed: 250,
  maxSpeedFW: 265,
  maxSpeedDF: 240,
  maxSpeedGK: 210,
  sprintMul: 1.35,
  staminaDrain: 30, // per second while sprinting
  staminaRegen: 15, // per second while not sprinting
  damping: 0.86, // velocity retained per second
  tackleRange: 24,
  tackleCooldown: 0.7,
  passSpeed: 520,
  shotBase: 560,
  shotMax: 900,
  chargeRate: 1.6, // per second, 0..1
};

export const BALL = {
  radius: 8,
  friction: 0.55, // velocity retained per second while rolling
  possessRange: 26,
  dribbleOffset: 18,
  maxSpeed: 980,
  gravity: 520, // shot height falls back at this rate
};

export const AI = {
  redReaction: 0.25, // red re-decides only this often: sluggish by design
  redShotErrorDeg: 10,
  redShootRange: 260,
  blueShootRange: 320,
  gkDiveRange: 300,
  gkDiveSpeed: 520,
  gkDiveAccel: 900, // dives accelerate like a run; the burst on dive start is the edge
  gkHoldSeconds: 0.5, // keeper holds the ball this long, then clears it
  pressDistance: 45, // red passes when a blue shirt gets this close
};

export const PALETTE = {
  stripeA: '#279a5c',
  stripeB: '#238a4f',
  line: '#f8fafc',
  blue: '#2563eb',
  blueLight: '#60a5fa',
  red: '#dc2626',
  redLight: '#f87171',
  gold: '#fbbf24',
  ball: '#f8fafc',
  hudBg: 'rgba(8,14,28,0.82)',
  hudBorder: 'rgba(125,211,252,0.35)',
  text: '#e8f1ff',
  muted: '#8fa3c0',
  accent: '#7dd3fc',
  green: '#4ade80',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const SCREENS = { TITLE: 0, PLAY: 1, PAUSED: 2, FULLTIME: 3 };

export const EVENTS = {
  GOAL: 1,
  SAVE: 2,
  TACKLE: 4,
  OUT: 8,
  KICKOFF: 16,
  FULLTIME: 32,
  SHOT: 64,
};
