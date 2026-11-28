'use strict';
// Every theme is a moon. Colours are CSS custom properties applied on <html>.
const THEMES = {
  silver: {
    name: 'Silver Moon', mood: 'Indigo night, bone-white light. The default.',
    vars: { sky: '#0d1126', 'sky-2': '#161b3a', ink: '#e6e2d6', mute: '#9197b3', line: '#2a3056', moon: '#ece8dc', 'moon-sea': '#a9a79f', 'moon-dark': '#1a2044', accent: '#c9cfee', glow: '236,232,220' },
  },
  blood: {
    name: 'Blood Moon', mood: 'The eclipse hour. Rust, ember, old wine.',
    vars: { sky: '#190a0c', 'sky-2': '#2a1013', ink: '#ead9cf', mute: '#a98b84', line: '#47201f', moon: '#c9512f', 'moon-sea': '#7c2a1b', 'moon-dark': '#2c1112', accent: '#e58a62', glow: '201,81,47' },
  },
  harvest: {
    name: 'Harvest Moon', mood: 'Low on the horizon, heavy and gold.',
    vars: { sky: '#17120b', 'sky-2': '#251c10', ink: '#efe4cd', mute: '#a89a7c', line: '#40321c', moon: '#eaa94b', 'moon-sea': '#b0752a', 'moon-dark': '#2a2012', accent: '#f0c078', glow: '234,169,75' },
  },
  blue: {
    name: 'Blue Moon', mood: 'The rare one. Cold water, clear glass.',
    vars: { sky: '#061523', 'sky-2': '#0b2236', ink: '#dbe7f0', mute: '#7f9bb0', line: '#17364f', moon: '#a9cdea', 'moon-sea': '#6b93b4', 'moon-dark': '#0d2a42', accent: '#8fc3ee', glow: '169,205,234' },
  },
  newmoon: {
    name: 'New Moon', mood: 'Almost nothing. Dark sky, quiet type.',
    vars: { sky: '#08080a', 'sky-2': '#101014', ink: '#c9c8c4', mute: '#77767a', line: '#222226', moon: '#8d8c88', 'moon-sea': '#5f5e5b', 'moon-dark': '#141417', accent: '#b5b3ad', glow: '141,140,136' },
  },
  eclipse: {
    name: 'Eclipse', mood: 'A black disc wearing a ring of fire.', eclipse: true,
    vars: { sky: '#050505', 'sky-2': '#0f0d0a', ink: '#e9e3d5', mute: '#8f8778', line: '#2a251c', moon: '#f6dfa6', 'moon-sea': '#c9a961', 'moon-dark': '#000000', accent: '#f1cf86', glow: '246,223,166' },
  },
  cosmos: {
    name: 'Moons and Stars', mood: 'Everything at once: a crowded sky, constellations, orbiting moons, the whole month of phases.', cosmos: true,
    vars: { sky: '#0a0822', 'sky-2': '#23145a', ink: '#ece9ff', mute: '#a6a2d6', line: '#2f2868', moon: '#f4edcf', 'moon-sea': '#b3ab8d', 'moon-dark': '#191445', accent: '#ffd98a', glow: '255,217,138' },
  },
  dusk: {
    name: 'Twilight', mood: 'Neither day nor night. Violet going to rose, the first moon out early.',
    vars: { sky: '#3a3463', 'sky-2': '#8a5578', ink: '#f8efe9', mute: '#cdbdd3', line: '#5d5088', moon: '#ffeccf', 'moon-sea': '#d8b89c', 'moon-dark': '#4a4176', accent: '#ffc890', glow: '255,236,207' },
  },
  dawn: {
    name: 'Moon at Dawn', mood: 'A light theme. Rose paper sky, the moon still up after the night is over.', light: true,
    vars: { sky: '#f4e4de', 'sky-2': '#e8ccd0', ink: '#3a2431', mute: '#7c5d69', line: '#d8babd', moon: '#fffaf4', 'moon-sea': '#e2cdc8', 'moon-dark': '#ebd6d3', accent: '#a23d59', glow: '255,250,244' },
  },
  mist: {
    name: 'Moon in Mist', mood: 'A light theme. Grey-green morning fog, soft and plain.', light: true,
    vars: { sky: '#e4e9e4', 'sky-2': '#cbd5cf', ink: '#1f2a27', mute: '#5b6964', line: '#b6c2bc', moon: '#ffffff', 'moon-sea': '#c8d2cd', 'moon-dark': '#d4dcd7', accent: '#2c6455', glow: '255,255,255' },
  },
  daylight: {
    name: 'Daylight Moon', mood: 'A chalk moon in a morning sky. The light theme.', light: true,
    vars: { sky: '#dfe5ec', 'sky-2': '#cfd8e3', ink: '#1c2333', mute: '#5b667c', line: '#b4c0cf', moon: '#fbfcfd', 'moon-sea': '#c5cfdb', 'moon-dark': '#d3dbe5', accent: '#2f4a7a', glow: '255,255,255' },
  },
};

const FONTS = {
  inscription: {
    name: 'Inscription', note: 'Marcellus over Spectral. Carved capitals, bookish text.',
    display: "'Marcellus', 'Cormorant Garamond', Georgia, serif", body: "'Spectral', Georgia, serif",
    href: 'https://fonts.googleapis.com/css2?family=Marcellus&family=Spectral:ital,wght@0,300;0,400;0,600;1,300;1,400&display=swap',
  },
  manuscript: {
    name: 'Manuscript', note: 'Cormorant Garamond over EB Garamond. Fine, old, quiet.',
    display: "'Cormorant Garamond', Georgia, serif", body: "'EB Garamond', Georgia, serif",
    href: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=EB+Garamond:ital,wght@0,400;0,600;1,400&display=swap',
    scale: 1.08,
  },
  almanac: {
    name: 'Almanac', note: 'Fraunces over Literata. Warm, a little eccentric.',
    display: "'Fraunces', Georgia, serif", body: "'Literata', Georgia, serif",
    href: 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;1,9..144,300&family=Literata:ital,opsz,wght@0,7..72,300;0,7..72,400;0,7..72,600;1,7..72,400&display=swap',
    scale: 0.96,
  },
  typewriter: {
    name: 'Typewriter', note: 'Special Elite over Courier Prime. Written at 3 a.m.',
    display: "'Special Elite', 'Courier New', monospace", body: "'Courier Prime', 'Courier New', monospace",
    href: 'https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Special+Elite&display=swap',
    scale: 0.94,
  },
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Inline <style> text for the active theme, with the admin's optional colour overrides. */
function themeCSS(s) {
  const t = THEMES[s.theme] || THEMES.silver;
  const f = FONTS[s.fontPairing] || FONTS.inscription;
  const v = { ...t.vars };
  if (HEX.test(s.accentOverride || '')) v.accent = s.accentOverride;
  if (HEX.test(s.moonOverride || '')) {
    v.moon = s.moonOverride;
    const n = parseInt(s.moonOverride.slice(1), 16);
    v.glow = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
  }
  const size = Math.min(22, Math.max(15, Number(s.textSize) || 18)) * (f.scale || 1);
  const lines = Object.entries(v).map(([k, val]) => `--${k}:${val}`);
  const deva = ", 'Noto Serif Devanagari'";
  const withDeva = (stack) => stack.replace(/, (Georgia|'Courier New')/, deva + ', $1');
  lines.push(`--display:${withDeva(f.display)}`, `--body:${withDeva(f.body)}`, `--text:${size.toFixed(2)}px`);
  return `:root{${lines.join(';')}}`;
}

const DEVA_HREF = 'https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@300;400;600&display=swap';

module.exports = { THEMES, FONTS, themeCSS, HEX, DEVA_HREF };
