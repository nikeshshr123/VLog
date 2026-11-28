'use strict';
const db = require('./db');
let sharp = null;
try { sharp = require('sharp'); } catch { console.warn('[images] sharp unavailable; pictures are stored as uploaded'); }

const ALLOWED = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/gif': 1, 'image/avif': 1 };

// Trust the bytes, not the browser's claim about them.
function sniff(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.slice(0, 4).toString() === 'GIF8') return 'image/gif';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.slice(4, 8).toString() === 'ftyp' && /avif|avis/.test(buf.slice(8, 12).toString())) return 'image/avif';
  return null;
}

/** Shrink, convert to WebP, make a thumbnail, store in the database. Returns the new id. */
async function save(buffer, filename, alt = '') {
  const mime = sniff(buffer);
  if (!mime || !ALLOWED[mime]) throw new Error('That file is not a JPEG, PNG, WebP, GIF or AVIF picture.');
  let data = buffer, outMime = mime, width = null, height = null, thumb = null;
  if (sharp) {
    try {
      const meta = await sharp(buffer).metadata();
      const animated = (meta.pages || 1) > 1;
      if (!animated) {
        const r = await sharp(buffer).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
        data = r.data; outMime = 'image/webp'; width = r.info.width; height = r.info.height;
      } else { width = meta.width; height = meta.pageHeight || meta.height; }
      thumb = await sharp(buffer).rotate().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 72 }).toBuffer();
    } catch (e) { console.warn('[images] could not process, storing original:', e.message); }
  }
  const row = await db.one(
    `insert into images (filename, mime, data, thumb, width, height, bytes, alt)
     values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [String(filename || 'picture').slice(0, 160), outMime, data, thumb, width, height, data.length, String(alt).slice(0, 300)]);
  return row.id;
}

module.exports = { save, sniff };
