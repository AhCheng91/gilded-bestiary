// Every number, rectangle and colour of the game in one place. The playfield is a fixed
// 1280x720 logical area (FIELD); the scene module scales the canvas to the window at the
// devicePixelRatio, so no rule below depends on the screen size. Palette: a printed bestiary —
// parchment faces, ink lines, oxblood seals and seal gold, never neon.

export const FIELD = { width: 1280, height: 720 };

/** The two acts' names and the beasts each act holds (see beasts.js). */
export const ACTS = [
  { name: 'HOLLOW WOOD', act: 1 },
  { name: 'MIREFEN', act: 2 },
];

export const PALETTE = {
  parchment: '#f3e6c9',
  parchmentEdge: '#e2cfa6',
  ink: '#1b1620',
  inkSoft: '#3a3341',
  oxblood: '#8c2f28',
  oxbloodDark: '#6b201b',
  sealGold: '#d8a13a',
  teal: '#2c6e6a',
  plumTable: '#241a2e',
  plum: '#3a2f47',
  fog: '#4a3b58',
  fogLight: '#6d5c7a',
  faint: '#8d8177',
  bone: '#f0e6cf',
  lifeGreen: '#5a7d4a',
  lifeGreenDark: '#45623a',
  goldCoin: '#e2b73c',
  white: '#fff8e8',
};

/** The two typefaces: display serif for names and titles, system sans for numbers. */
export const FONT_DISPLAY = "Georgia, 'Times New Roman', serif";
export const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Seconds per combat turn animation tick; the loop catches up on slow frames, drops long stalls. */
export const STEP = 1 / 30;
export const MAX_FRAME = 0.25;

// ---------------------------------------------------------------- run numbers

/** Run start: Keeper HP, base max HP, starting gold, the room reward bands and the initial deck. */
export const RUN = {
  maxHp: 60,
  startHp: 60,
  startGold: 40,
  acts: 2,
  floorsPerAct: 8,
  handSize: 5,
  startEnergy: 3,
};

/** Reward tuning: gold per room kind and the shop prices. */
export const REWARDS = {
  skirmishGoldMin: 12,
  skirmishGoldMax: 18,
  huntGold: 30,
  vaultGold: 20,
  charterCardPrices: [40, 50, 55, 60],
  charterCardPriceMax: 70,
  charterRelicPrice: 90,
  bandagePrice: 30,
  bandageHeal: 15,
  studyHeal: 0.2,
  cardOffer: 3,
};

// ---------------------------------------------------------------- layout

/** The top strip: act/floor text, renown, gold + deck sizes, and the END TURN button. */
export const TOP = {
  height: 64,
  endTurn: { x: 1048, y: 8, width: 200, height: 56 },
  ribbonY: 92,
};

/** The Keeper's medallion and HP bar (left third of the combat field). */
export const KEEPER = {
  centreX: 250,
  centreY: 360,
  radius: 78,
  hpBar: { x: 130, y: 470, width: 240, height: 22 },
  blockBadge: 44,
  badgeX: 96,
  badgeY: 460,
};

/** Beasts: laid out evenly across x 620–1180 at y 330, from 200 to 300 px tall. */
export const BEASTS = {
  laneMin: 620,
  laneMax: 1180,
  top: 330,
  minH: 200,
  maxH: 300,
  hpBar: { width: 190, height: 18 },
  hpGap: 8,
  intentIcon: 46,
  nameFont: 18,
};

/** Hand cards: 150x210 fanned across the bottom centre, hover lifted 20 px. */
export const HAND = {
  width: 150,
  height: 210,
  y: 508,
  xStart: 272,
  xStep: 96,
  hoverLift: 20,
};

export const ENERGY = { x: 76, y: 620, size: 96 };
export const PILES = { x: 272, y: 726, discardX: 1038, stepY: 24, top: 2 };

/** The energy counter's ink level: the empty fraction the well's ink draws down to. */
export const ENERGY_INK = { still: 0.9, min: 0.18 };

/** Damage numbers: floating text above the struck target. */
export const DMG = {
  popY: -34,
  rise: 44,
  seconds: 0.9,
  font: 26,
  shake: { heavy: 14, light: 8, seconds: 0.3 },
};

/** Cards on the reward screen and in the study's upgrade panel. */
export const OFFER_CARD = { width: 190, height: 266, gap: 26, top: 208 };

/** Screen-space rects shared by the room screens (study, charter, vault). */
export const PANEL = { x: 340, y: 110, width: 600, height: 500 };

// ---------------------------------------------------------------- map

/** The chart: eight floor columns from x 120 to 1160, lanes down y 200–560. */
export const MAP = {
  xStart: 120,
  xEnd: 1160,
  yTop: 200,
  yBottom: 560,
  medallion: 56,
  gateSize: 74,
  stamp: 44,
  leftColumn: { x: 44, y: 200, width: 240 },
};

// ---------------------------------------------------------------- statuses

/** A status's metadata for drawing and label text. */
export const STATUS_META = {
  mark: { color: '#b1553f', short: 'MARK', isKindled: false },
  kindle: { color: '#c96a45', short: 'KINDLE', isKindled: true },
  chill: { color: '#44818a', short: 'CHILL', isKindled: false },
  strength: { color: '#b0352e', short: 'STR', isKindled: false },
};