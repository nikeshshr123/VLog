'use strict';
const express = require('express');
const db = require('../src/db');
const settings = require('../src/settings');
const content = require('../src/content');
const track = require('../src/track');
const i18n = require('../src/i18n');

const router = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const KINDS = { essay: 'Essay', poem: 'Poem', fragment: 'Fragment', picture: 'Picture' };
const LIST = `select id, slug, title, title_ne, kind, excerpt, excerpt_ne, body, body_ne, tags, cover_image_id, views, published_at
                from posts where status = 'published' and published_at <= now()`;

// Fold a row down to the reader's language (falling back to the other one when a side is empty).
const decorate = (res) => (p) => {
  const { lang, t } = res.locals;
  const title = i18n.pick(p, 'title', lang), body = i18n.pick(p, 'body', lang), excerpt = i18n.pick(p, 'excerpt', lang);
  return {
    ...p, title, body, excerpt, kindName: t.kind(p.kind), tagList: content.tagsOf(p.tags),
    summary: content.excerptOf({ excerpt, body }), minutes: content.readingMinutes(body),
  };
};

router.get('/', wrap(async (req, res) => {
  const per = Math.min(30, Math.max(1, parseInt(settings.get('postsPerPage'), 10) || 7));
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const total = (await db.one(`select count(*)::int as n from posts where status='published' and published_at <= now()`)).n;
  const posts = (await db.q(`${LIST} order by published_at desc limit $1 offset $2`, [per, (page - 1) * per])).map(decorate(res));
  if (page > 1 && !posts.length) return res.redirect('/');
  track.record(req);
  res.render('home', { title: null, posts, page, pages: Math.max(1, Math.ceil(total / per)), total });
}));

router.get('/writing', wrap(async (req, res) => {
  const kind = KINDS[req.query.kind] ? req.query.kind : '';
  const tag = String(req.query.tag || '').trim().toLowerCase().slice(0, 40);
  let posts = (await db.q(`${LIST} order by published_at desc`)).map(decorate(res));
  const tags = {};
  posts.forEach((p) => p.tagList.forEach((t) => { tags[t] = (tags[t] || 0) + 1; }));
  if (kind) posts = posts.filter((p) => p.kind === kind);
  if (tag) posts = posts.filter((p) => p.tagList.includes(tag));
  const years = [];
  for (const p of posts) {
    const y = new Date(p.published_at).getFullYear();
    if (!years.length || years[years.length - 1].year !== y) years.push({ year: y, posts: [] });
    years[years.length - 1].posts.push(p);
  }
  track.record(req);
  res.render('archive', {
    title: res.locals.t('allWriting'), years, kind, tag, KINDS, count: posts.length,
    tags: Object.entries(tags).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 24),
  });
}));

router.get('/writing/:slug', wrap(async (req, res, next) => {
  const admin = !!(req.session && req.session.admin);
  const row = await db.one('select * from posts where slug = $1', [req.params.slug]);
  const live = row && row.status === 'published' && new Date(row.published_at) <= new Date();
  if (!row || (!live && !admin)) return next();
  const post = decorate(res)(row);
  post.html = content.render(post.body, row.kind);
  let newer = null, older = null;
  if (live) {
    newer = await db.one(`select slug, title, title_ne from posts where status='published' and published_at <= now() and published_at > $1 order by published_at asc limit 1`, [row.published_at]);
    older = await db.one(`select slug, title, title_ne from posts where status='published' and published_at < $1 order by published_at desc limit 1`, [row.published_at]);
    track.record(req, row.id);
  }
  res.render('post', { title: post.title, post, newer, older, draft: !live, description: post.summary });
}));

router.get('/gallery', wrap(async (req, res, next) => {
  if (settings.get('showGallery') !== '1') return next();
  const posts = (await db.q(`${LIST} and cover_image_id is not null order by (kind = 'picture') desc, published_at desc limit 120`)).map(decorate(res));
  track.record(req);
  res.render('gallery', { title: res.locals.t('navPictures'), posts });
}));

router.get('/about', wrap(async (req, res, next) => {
  if (settings.get('showAbout') !== '1') return next();
  track.record(req);
  res.render('about', { title: res.locals.S('aboutTitle'), html: content.render(res.locals.S('aboutBody'), 'essay') });
}));

router.get('/media/:id', wrap(async (req, res, next) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return next();
  const thumb = req.query.size === 'thumb';
  const img = await db.one(`select mime, ${thumb ? 'coalesce(thumb, data)' : 'data'} as data, (thumb is not null) as has_thumb from images where id = $1`, [id]);
  if (!img) return next();
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('X-Content-Type-Options', 'nosniff');
  res.type(thumb && img.has_thumb ? 'image/webp' : img.mime).send(Buffer.from(img.data));
}));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const origin = (req) => (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

router.get('/feed.xml', wrap(async (req, res) => {
  const base = origin(req);
  const posts = await db.q(`${LIST} order by published_at desc limit 30`);
  const s = settings.all();
  const items = posts.map((p) => `<item><title>${esc(i18n.pick(p, 'title', 'en'))}</title><link>${base}/writing/${p.slug}</link><guid>${base}/writing/${p.slug}</guid><pubDate>${new Date(p.published_at).toUTCString()}</pubDate><description>${esc(content.render(i18n.pick(p, 'body', 'en'), p.kind))}</description></item>`).join('');
  res.type('application/rss+xml').send(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(s.siteTitle)}</title><link>${base}/</link><description>${esc(s.tagline)}</description>${items}</channel></rss>`);
}));

router.get('/sitemap.xml', wrap(async (req, res) => {
  const base = origin(req);
  const posts = await db.q(`select slug, updated_at from posts where status='published' and published_at <= now() order by published_at desc`);
  const urls = ['/', '/writing', '/gallery', '/about'].map((u) => `<url><loc>${base}${u}</loc></url>`)
    .concat(posts.map((p) => `<url><loc>${base}/writing/${p.slug}</loc><lastmod>${new Date(p.updated_at).toISOString().slice(0, 10)}</lastmod></url>`));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
}));

router.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /admin\nSitemap: ${origin(req)}/sitemap.xml\n`));

module.exports = router;
module.exports.KINDS = KINDS;
