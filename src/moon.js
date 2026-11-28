'use strict';
// Lunar arithmetic and the moon drawing used across the site.
const SYNODIC = 29.530588853; // days from new moon to new moon
const KNOWN_NEW = Date.UTC(2000, 0, 6, 18, 14); // a new moon, 6 Jan 2000 18:14 UTC

/** Fraction of the lunar cycle at `date`: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
function phaseAt(date = new Date()) {
  const days = (date.getTime() - KNOWN_NEW) / 86400000;
  const p = (days % SYNODIC) / SYNODIC;
  return p < 0 ? p + 1 : p;
}

/** Share of the disc that is lit, 0..1. */
const illumination = (p) => (1 - Math.cos(2 * Math.PI * p)) / 2;

function phaseName(p) {
  if (p < 0.03 || p >= 0.97) return 'new moon';
  if (p < 0.22) return 'waxing crescent';
  if (p < 0.28) return 'first quarter';
  if (p < 0.47) return 'waxing gibbous';
  if (p < 0.53) return 'full moon';
  if (p < 0.72) return 'waning gibbous';
  if (p < 0.78) return 'last quarter';
  return 'waning crescent';
}

/** Path for the lit part of a moon of radius r centred on 0,0 (northern-hemisphere view). */
function litPath(p, r) {
  const waning = p > 0.5;
  const w = waning ? 1 - p : p; // fold onto the waxing half
  const rx = Math.abs(Math.cos(2 * Math.PI * w)) * r;
  const sweep = w < 0.25 ? 0 : 1;
  const d = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx.toFixed(3)} ${r} 0 0 ${sweep} 0 ${-r}Z`;
  return { d, mirror: waning };
}

let uid = 0;
/**
 * Inline SVG moon. Colours come from CSS custom properties so every theme re-tints it.
 * opts.detail: draw maria (the grey seas) and a soft limb shadow. Off for small glyphs.
 * opts.eclipse: draw a total eclipse (dark disc, corona) regardless of phase.
 */
function moonSVG(p, opts = {}) {
  const { size = 120, detail = false, eclipse = false, cls = '', label } = opts;
  const id = 'm' + (++uid).toString(36);
  const r = 50;
  const title = label || (eclipse ? 'The moon in eclipse' : `The moon: ${phaseName(p)}`);
  const head = `<svg class="moon ${cls}" width="${size}" height="${size}" viewBox="-60 -60 120 120" role="img" aria-label="${title}">`;
  if (eclipse) {
    return head +
      `<defs><radialGradient id="${id}c"><stop offset=".78" stop-color="var(--moon)" stop-opacity=".95"/><stop offset=".86" stop-color="var(--moon)" stop-opacity=".35"/><stop offset="1" stop-color="var(--moon)" stop-opacity="0"/></radialGradient></defs>` +
      `<circle r="60" fill="url(#${id}c)"/><circle r="${r - 3}" fill="var(--moon-dark)"/>` +
      `<circle r="${r - 3}" fill="none" stroke="var(--moon)" stroke-width=".8" opacity=".9"/></svg>`;
  }
  const { d, mirror } = litPath(p, r);
  const flip = mirror ? ' transform="scale(-1 1)"' : '';
  let out = head + `<circle r="${r}" fill="var(--moon-dark)"/>`;
  if (detail) {
    out +=
      `<defs><clipPath id="${id}l"><path d="${d}"${flip}/></clipPath>` +
      `<radialGradient id="${id}g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient></defs>` +
      `<path d="${d}"${flip} fill="var(--moon)"/>` +
      `<g clip-path="url(#${id}l)"><g fill="var(--moon-sea)">` +
      // maria, loosely where the real ones sit
      `<ellipse cx="-17" cy="-20" rx="15" ry="12" opacity=".5"/><ellipse cx="6" cy="-26" rx="10" ry="8" opacity=".42"/>` +
      `<ellipse cx="20" cy="-12" rx="9" ry="10" opacity=".4"/><ellipse cx="-24" cy="6" rx="12" ry="15" opacity=".38"/>` +
      `<ellipse cx="14" cy="8" rx="8" ry="7" opacity=".3"/><ellipse cx="-6" cy="27" rx="9" ry="6" opacity=".22"/>` +
      `<circle cx="29" cy="-27" r="4.5" opacity=".4"/></g>` +
      `<g fill="none" stroke="var(--moon-sea)" stroke-width=".7" opacity=".45"><circle cx="-9" cy="36" r="3.2"/><circle cx="24" cy="26" r="2.2"/><circle cx="33" cy="6" r="1.6"/></g>` +
      `<circle r="${r}" fill="url(#${id}g)"/></g>`;
  } else {
    out += `<path d="${d}"${flip} fill="var(--moon)"/>`;
  }
  return out + '</svg>';
}

module.exports = { phaseAt, illumination, phaseName, moonSVG, SYNODIC };
