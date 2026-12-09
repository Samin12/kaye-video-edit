// Colours, type and motion constants measured from the kaye.creatives reference
// (reference/STYLE_BIBLE.md, reference/style_spec.json). Do not eyeball new values in components.

export const C = {
  coral: '#DA7656', // signature: text on footage
  coralBlock: '#D26E50', // solid blocks: hero box, header chip, bars
  coralOnWhite: '#C8623B', // coral text on white
  coralDeep: '#B14B38', // freshly filled table cell
  coralOutline: '#C06546', // active comparison plate
  coralPale: '#EA8F84', // dot-matrix globe
  coralEyebrow: '#CC7E60', // mono eyebrow
  white: '#FFFFFD', // typed line under titles
  ink: '#0F0E0E', // serif headlines
  inkSoft: '#1D1B19', // sans labels
  textSecondary: '#585854',
  cream: '#F7F7F0', // showcase canvas
  offWhite: '#FAFAF8', // comparison canvas
  ground: '#FFFFFF', // diagram ground
  panel: '#FEFEFB', // boxes, table
  plate: '#F3F0EF', // video plate
  rule: '#E3E3E1',
  ascii: '#999992',
  sage: '#C5CAB2',
  barTrack: '#CECEC1',
  barDark: '#6C6D65',
  paper: '#ECE1D3',
  paperTag: '#F0AE8F',
  paperBar: '#F2E3D0',
  paperHighlight: '#EBB392',
  paperInk: '#23201C',
  selection: '#B4D7FE',
  uiBg: '#FCFCFC',
  uiText: '#252625',
  darkPage: '#0B0B0C',
  redX: '#B40A0A',
  // roadmap (light editorial, on the white diagram ground)
  roadInk: '#1C1A19', // roadmap headline and card titles
  roadEyebrow: '#B67B67', // roadmap eyebrow: muted coral caps
  roadCard: '#FAF8F3', // settled (completed) step card
  roadHairline: '#E6E0D5', // card edge, future level pill, empty rail
  roadMuted: '#8C857B', // future level pill text
  roadSlot: '#D6CEC1', // dashed mystery slot and its faint number
} as const;

// Motion, in SECONDS. The reference was measured on a 24 fps timeline (5-frame word rise, 4-frame
// stagger, typing from frame 17, 4-frame exit, 8-frame face circle); we render at 30 fps, so every
// timing is kept in seconds and converted to frames at the last moment. That keeps her feel exactly.
export const M = {
  titleDelay: 2 / 24, // title starts 2 frames after the cut
  wordRise: 5 / 24, // each word rises over 5 frames
  wordStagger: 4 / 24, // next word starts 4 frames later
  typeDelay: 17 / 24, // typed line starts 17 frames after the cut
  typeCps: 24, // one character per frame at 24 fps
  exitDur: 4 / 24, // slide down + fade
  exitGap: 0.1, // the exit ends this long before the cut (2-3 frames)
  faceDelay: 0.15, // face circle starts 0.15 s after the cut
  faceIn: 8 / 24, // fades and scales up over 8 frames
  glide: 0.45, // screen-recording camera move
  duckFade: 0.35, // music dip
} as const;

export const FRAME_W = 1920;
export const FRAME_H = 1080;
