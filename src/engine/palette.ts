// Strict visual bible color tokens matching the 8 reference stills.
// Red (#c8202a) is the ONLY accent color allowed on the evidence board.

export const PALETTE = {
  board: '#1f3634',
  boardLight: '#2c4a47',
  boardDark: '#142422',
  mapLine: '#5f8a86',
  mapLabel: '#8fb3ae',
  paper: '#ebe4d0',
  paperShadow: '#c9bfa5',
  paperRule: '#d6ccb2',
  ink: '#1d1b18',
  red: '#c8202a',
  redDark: '#7e1219',
  tagBg: 'rgba(14, 20, 19, 0.88)',
  tagBgHex: '#0e1413',
  tagText: '#e9e6dc',
  titleWhite: '#f2eee3',
  sepiaLight: '#cfc2a0',
  sepiaMid: '#a99976',
  sepiaDark: '#8c7d5c',
  sepiaInk: '#1c1813',
  intertitleBg: '#0d0c0b',
} as const;

export const FONTS = {
  serif: '"Source Serif 4", "Libre Caslon Text", Georgia, serif',
  mono: '"IBM Plex Mono", "Courier Prime", ui-monospace, monospace',
  mapSans: '"Barlow Condensed", "Arial Narrow", sans-serif',
} as const;

export const FRAME_WIDTH = 1080;
export const FRAME_HEIGHT = 1920;
export const TARGET_FPS = 60;
