'use strict';
const crypto = require('crypto');
const db = require('./db');
const settings = require('./settings');

const BOT = /bot|crawl|spider|slurp|preview|monitor|uptime|curl|wget|python|headless|lighthouse|facebookexternalhit|render/i;

function dayKey(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: settings.get('timezone') || 'UTC' }).format(date);
  } catch { return date.toISOString().slice(0, 10); }
}

function device(ua) {
  if (/ipad|tablet/i.test(ua)) return 'tablet';
  if (/mobi|android|iphone/i.test(ua)) return 'phone';
  return 'computer';
}

/**
 * Count one page view. No IP address is stored: a visitor is a salted hash of
 * address + browser that changes every day, so nobody can be followed across days.
 */
function record(req, postId = null) {
  if (settings.get('trackVisits') !== '1') return;
  if (req.session && req.session.admin) return; // do not count yourself
  const ua = String(req.get('user-agent') || '');
  if (!ua || BOT.test(ua)) return;
  const day = dayKey();
  const visitor = crypto.createHash('sha256')
    .update([settings.get('_secret'), day, req.ip, ua].join('|')).digest('hex').slice(0, 20);
  let ref = '';
  try {
    const h = new URL(req.get('referer') || '').hostname.replace(/^www\./, '');
    if (h && h !== req.hostname.replace(/^www\./, '')) ref = h.slice(0, 120);
  } catch { /* no referrer */ }
  db.run('insert into visits (day, path, post_id, visitor, referrer, device) values ($1,$2,$3,$4,$5,$6)',
    [day, req.path.slice(0, 200), postId, visitor, ref, device(ua)])
    .catch((e) => console.error('[visits]', e.message));
  if (postId) db.run('update posts set views = views + 1 where id = $1', [postId]).catch(() => {});
}

function lastDays(n) {
  const out = [];
  const now = Date.now();
  for (let i = n - 1; i >= 0; i--) out.push(dayKey(new Date(now - i * 86400000)));
  return [...new Set(out)];
}

async function summary() {
  const days = lastDays(30);
  const today = days[days.length - 1];
  const d7 = days[Math.max(0, days.length - 7)];
  const d30 = days[0];
  const perDay = await db.q(
    'select day, count(*)::int as views, count(distinct visitor)::int as visitors from visits where day >= $1 group by day', [d30]);
  const map = Object.fromEntries(perDay.map((r) => [r.day, r]));
  const series = days.map((d) => ({ day: d, views: map[d]?.views || 0, visitors: map[d]?.visitors || 0 }));
  const sum = (from, k) => series.filter((s) => s.day >= from).reduce((a, s) => a + s[k], 0);
  const total = await db.one(
    'select count(*)::int as views, count(distinct visitor)::int as visitors, min(day) as since from visits');
  const topPosts = await db.q(
    `select p.id, p.title, p.title_ne, p.slug, count(*)::int as views, count(distinct v.visitor)::int as visitors
       from visits v join posts p on p.id = v.post_id where v.day >= $1
      group by p.id, p.title, p.title_ne, p.slug order by views desc limit 8`, [d30]);
  const refs = await db.q(
    `select referrer, count(*)::int as views from visits where day >= $1 and referrer <> ''
      group by referrer order by views desc limit 8`, [d30]);
  const devices = await db.q(
    'select device, count(*)::int as views from visits where day >= $1 group by device order by views desc', [d30]);
  return {
    series, topPosts, refs, devices, total,
    today: { views: sum(today, 'views'), visitors: sum(today, 'visitors') },
    week: { views: sum(d7, 'views'), visitors: sum(d7, 'visitors') },
    month: { views: sum(d30, 'views'), visitors: sum(d30, 'visitors') },
  };
}

module.exports = { record, summary, dayKey };
