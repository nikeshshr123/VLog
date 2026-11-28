'use strict';
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const settings = require('../src/settings');
const content = require('../src/content');
const images = require('../src/images');
const track = require('../src/track');
const { THEMES, FONTS, HEX } = require('../src/themes');
const moon = require('../src/moon');

const router = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024, files: 20 } });
const KINDS = { essay: 'Essay', poem: 'Poem', fragment: 'Fragment', picture: 'Picture' };

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex');
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(18).toString('base64url');
  res.locals.csrf = req.session.csrf;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  res.locals.adminUser = settings.get('_adminUser');
  res.locals.KINDS = KINDS;
  next();
});

const flash = (req, text, bad) => { req.session.flash = { text, bad: !!bad }; };

// Every form carries a token that only this site's own pages know.
function csrf(req, res, next) {
  const sent = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
  const want = req.session.csrf || '';
  const ok = sent.length === want.length && want.length > 0 && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(want));
  if (!ok) return next(Object.assign(new Error('This form expired. Go back, reload the page and try again.'), { status: 403 }));
  next();
}
function auth(req, res, next) {
  if (req.session.admin) return next();
  if (req.method !== 'GET' || req.path.endsWith('.json')) return res.status(401).json({ error: 'Sign in again to continue.' });
  res.redirect('/admin/login');
}

// ---------- sign in ----------
const attempts = new Map(); // ip -> { n, until }
router.get('/login', (req, res) => {
  if (req.session.admin) return res.redirect('/admin');
  res.render('admin/login', { title: 'Sign in', error: null, username: '' });
});
router.post('/login', csrf, wrap(async (req, res) => {
  const ip = req.ip;
  const a = attempts.get(ip) || { n: 0, until: 0 };
  const fail = (msg, code = 401) => res.status(code).render('admin/login', { title: 'Sign in', error: msg, username: String(req.body.username || '').slice(0, 60) });
  if (a.until > Date.now()) return fail(`Too many tries. Wait ${Math.ceil((a.until - Date.now()) / 60000)} minutes, then try again.`, 429);
  const user = String(req.body.username || '').trim();
  const pass = String(req.body.password || '');
  const okUser = user.toLowerCase() === String(settings.get('_adminUser')).toLowerCase();
  const okPass = await bcrypt.compare(pass, settings.get('_adminHash'));
  if (!okUser || !okPass) {
    a.n += 1;
    if (a.n >= 6) { a.until = Date.now() + 15 * 60000; a.n = 0; }
    attempts.set(ip, a);
    return fail('That username and password do not match.');
  }
  attempts.delete(ip);
  req.session.admin = true;
  req.session.csrf = crypto.randomBytes(18).toString('base64url');
  res.redirect('/admin');
}));
router.post('/logout', csrf, (req, res) => { req.session = null; res.redirect('/'); });

router.use(auth);

// ---------- dashboard ----------
router.get('/', wrap(async (req, res) => {
  const stats = await track.summary();
  const counts = await db.one(`select
      (select count(*)::int from posts where status='published') as published,
      (select count(*)::int from posts where status='draft') as drafts,
      (select count(*)::int from images) as pictures,
      (select coalesce(sum(bytes),0)::bigint from images) as bytes`);
  const recent = await db.q('select id, title, title_ne, status, slug, updated_at from posts order by updated_at desc limit 5');
  res.render('admin/dashboard', { title: 'Overview', stats, counts, recent, dbKind: db.kind() });
}));

// ---------- posts ----------
router.get('/posts', wrap(async (req, res) => {
  const posts = await db.q('select id, slug, title, title_ne, kind, status, views, published_at, updated_at from posts order by coalesce(published_at, updated_at) desc');
  res.render('admin/posts', { title: 'Writing', posts });
}));

const blank = () => ({ id: null, title_ne: '', excerpt_ne: '', body_ne: '', title: '', slug: '', kind: 'essay', excerpt: '', body: '', tags: '', cover_image_id: null, status: 'draft', published_at: null });
const library = () => db.q('select id, filename, alt from images order by id desc limit 80');

router.get('/posts/new', wrap(async (req, res) => {
  res.render('admin/editor', { title: 'New entry', post: blank(), library: await library(), error: null });
}));
router.get('/posts/:id', wrap(async (req, res, next) => {
  const post = await db.one('select * from posts where id = $1', [parseInt(req.params.id, 10) || 0]);
  if (!post) return next();
  res.render('admin/editor', { title: 'Edit entry', post, library: await library(), error: null });
}));

async function uniqueSlug(base, selfId) {
  let slug = base, i = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await db.one('select 1 as x from posts where slug = $1 and id <> $2', [slug, selfId || 0])) slug = `${base}-${i++}`;
  return slug;
}

async function savePost(req, res, existing) {
  const b = req.body;
  const post = {
    ...(existing || blank()),
    title: String(b.title || '').trim().slice(0, 200),
    title_ne: String(b.title_ne || '').trim().slice(0, 200),
    excerpt_ne: String(b.excerpt_ne || '').trim().slice(0, 400),
    body_ne: String(b.body_ne || '').replace(/\r\n/g, '\n'),
    kind: KINDS[b.kind] ? b.kind : 'essay',
    excerpt: String(b.excerpt || '').trim().slice(0, 400),
    body: String(b.body || '').replace(/\r\n/g, '\n'),
    tags: content.tagsOf(b.tags).join(', '),
    status: b.action === 'publish' ? 'published' : b.action === 'unpublish' ? 'draft' : (existing ? existing.status : 'draft'),
  };
  let cover = b.cover === 'none' || !b.cover ? null : parseInt(b.cover, 10) || null;
  const again = async (error) => res.status(400).render('admin/editor', {
    title: existing ? 'Edit entry' : 'New entry', post: { ...post, slug: b.slug || post.slug, cover_image_id: cover }, library: await library(), error,
  });
  if (!post.title && !post.title_ne) return again('Give the entry a title, in English or Nepali, before saving.');
  if (req.file) {
    try { cover = await images.save(req.file.buffer, req.file.originalname, post.title || post.title_ne); }
    catch (e) { return again(e.message); }
  }
  if (cover && !(await db.one('select 1 as x from images where id = $1', [cover]))) cover = null;
  if (post.kind === 'picture' && !cover) return again('A picture entry needs a picture. Choose one from the library or upload a new one.');
  // Devanagari cannot go in a web address, so a Nepali-only entry gets a short neutral one.
  let base = content.slugify(b.slug || post.title);
  if (base === 'untitled') base = existing ? existing.slug : 'lekh-' + Date.now().toString(36);
  const slug = await uniqueSlug(base, existing && existing.id);
  let when = existing ? existing.published_at : null;
  const asked = b.published_at_iso ? new Date(b.published_at_iso) : null;
  if (asked && !isNaN(asked)) when = asked;
  if (post.status === 'published' && !when) when = new Date();
  let id;
  if (existing) {
    id = existing.id;
    await db.run(`update posts set slug=$1, title=$2, kind=$3, excerpt=$4, body=$5, tags=$6, cover_image_id=$7, status=$8, published_at=$9, title_ne=$11, excerpt_ne=$12, body_ne=$13, updated_at=now() where id=$10`,
      [slug, post.title, post.kind, post.excerpt, post.body, post.tags, cover, post.status, when, id, post.title_ne, post.excerpt_ne, post.body_ne]);
  } else {
    id = (await db.one(`insert into posts (slug, title, kind, excerpt, body, tags, cover_image_id, status, published_at, title_ne, excerpt_ne, body_ne) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
      [slug, post.title, post.kind, post.excerpt, post.body, post.tags, cover, post.status, when, post.title_ne, post.excerpt_ne, post.body_ne])).id;
  }
  const scheduled = post.status === 'published' && when > new Date();
  flash(req, b.action === 'publish' ? (scheduled ? 'Scheduled. It appears on the site at the date you set.' : 'Published.') : b.action === 'unpublish' ? 'Moved back to drafts.' : 'Saved.');
  res.redirect(`/admin/posts/${id}`);
}

router.post('/posts', upload.single('cover_file'), csrf, wrap((req, res) => savePost(req, res, null)));
router.post('/posts/:id', upload.single('cover_file'), csrf, wrap(async (req, res, next) => {
  const existing = await db.one('select * from posts where id = $1', [parseInt(req.params.id, 10) || 0]);
  if (!existing) return next();
  return savePost(req, res, existing);
}));
router.post('/posts/:id/delete', csrf, wrap(async (req, res) => {
  await db.run('delete from posts where id = $1', [parseInt(req.params.id, 10) || 0]);
  flash(req, 'Entry deleted.');
  res.redirect('/admin/posts');
}));
router.post('/preview.json', csrf, (req, res) => {
  res.json({ html: content.render(String(req.body.body || '').slice(0, 200000), req.body.kind) });
});

// ---------- pictures ----------
router.get('/media', wrap(async (req, res) => {
  const pics = await db.q(`select i.id, i.filename, i.alt, i.width, i.height, i.bytes, i.created_at,
      (select count(*)::int from posts p where p.cover_image_id = i.id) as covers from images i order by i.id desc`);
  res.render('admin/media', { title: 'Pictures', pics });
}));
router.post('/media', upload.array('files', 20), csrf, wrap(async (req, res) => {
  const files = req.files || [];
  if (!files.length) { flash(req, 'Choose at least one picture to upload.', true); return res.redirect('/admin/media'); }
  let ok = 0; const bad = [];
  for (const f of files) {
    try { await images.save(f.buffer, f.originalname); ok += 1; } catch { bad.push(f.originalname); }
  }
  flash(req, `${ok} picture${ok === 1 ? '' : 's'} uploaded.` + (bad.length ? ` Skipped (not a supported picture): ${bad.join(', ')}.` : ''), ok === 0);
  res.redirect('/admin/media');
}));
router.post('/media/upload.json', upload.single('file'), csrf, wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No picture arrived. Try again.' });
  try {
    const id = await images.save(req.file.buffer, req.file.originalname);
    res.json({ id, url: `/media/${id}`, name: req.file.originalname.replace(/\.[^.]+$/, '') });
  } catch (e) { res.status(400).json({ error: e.message }); }
}));
router.post('/media/:id/alt', csrf, wrap(async (req, res) => {
  await db.run('update images set alt = $1 where id = $2', [String(req.body.alt || '').slice(0, 300), parseInt(req.params.id, 10) || 0]);
  flash(req, 'Description saved.');
  res.redirect('/admin/media');
}));
router.post('/media/:id/delete', csrf, wrap(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  await db.run('delete from images where id = $1', [id]);
  if (settings.get('aboutImageId') === String(id)) await settings.set('aboutImageId', '');
  flash(req, 'Picture deleted.');
  res.redirect('/admin/media');
}));

// ---------- appearance ----------
const PHASES = [
  ['0', 'New moon'], ['0.125', 'Waxing crescent'], ['0.25', 'First quarter'], ['0.375', 'Waxing gibbous'],
  ['0.5', 'Full moon'], ['0.625', 'Waning gibbous'], ['0.75', 'Last quarter'], ['0.875', 'Waning crescent'],
];
router.get('/appearance', (req, res) => {
  res.render('admin/appearance', { title: 'Appearance', THEMES, FONTS, PHASES, glyph: (p) => moon.moonSVG(p, { size: 34 }) });
});
router.post('/appearance', csrf, wrap(async (req, res) => {
  const b = req.body;
  const pick = (v, allowed, d) => (allowed.includes(v) ? v : d);
  const on = (v) => (v === '1' ? '1' : '0');
  await settings.setMany({
    theme: pick(b.theme, Object.keys(THEMES), 'silver'),
    fontPairing: pick(b.fontPairing, Object.keys(FONTS), 'inscription'),
    textSize: String(Math.min(22, Math.max(15, parseInt(b.textSize, 10) || 18))),
    moonMode: pick(b.moonMode, ['live', 'fixed'], 'live'),
    fixedPhase: pick(b.fixedPhase, PHASES.map((p) => p[0]), '0.5'),
    hemisphere: pick(b.hemisphere, ['north', 'south'], 'north'),
    showStars: on(b.showStars),
    starDensity: pick(b.starDensity, ['sparse', 'medium', 'dense'], 'medium'),
    motion: on(b.motion),
    accentOverride: b.useAccent === '1' && HEX.test(b.accentOverride || '') ? b.accentOverride : '',
    moonOverride: b.useMoon === '1' && HEX.test(b.moonOverride || '') ? b.moonOverride : '',
  });
  flash(req, 'Appearance saved. The site is already wearing it.');
  res.redirect('/admin/appearance');
}));

// ---------- site text & behaviour ----------
router.get('/settings', wrap(async (req, res) => {
  res.render('admin/settings', { title: 'Site text', library: await library() });
}));
router.post('/settings', csrf, wrap(async (req, res) => {
  const b = req.body;
  const t = (v, n) => String(v || '').trim().slice(0, n);
  const on = (v) => (v === '1' ? '1' : '0');
  let tz = t(b.timezone, 60) || 'UTC';
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch { tz = settings.get('timezone'); }
  const about = parseInt(b.aboutImageId, 10);
  await settings.setMany({
    siteTitle: t(b.siteTitle, 80) || settings.DEFAULTS.siteTitle,
    siteTitle_ne: t(b.siteTitle_ne, 80), tagline_ne: t(b.tagline_ne, 200), epigraph_ne: t(b.epigraph_ne, 400), epigraphBy_ne: t(b.epigraphBy_ne, 120),
    homeIntro_ne: t(b.homeIntro_ne, 1200), listHeading_ne: t(b.listHeading_ne, 60), aboutTitle_ne: t(b.aboutTitle_ne, 120),
    aboutBody_ne: String(b.aboutBody_ne || '').slice(0, 20000), footerNote_ne: t(b.footerNote_ne, 200), metaDescription_ne: t(b.metaDescription_ne, 300),
    madeBy: t(b.madeBy, 80), madeBy_ne: t(b.madeBy_ne, 80), defaultLang: b.defaultLang === 'ne' ? 'ne' : 'en',
    tagline: t(b.tagline, 200), authorName: t(b.authorName, 80), metaDescription: t(b.metaDescription, 300),
    epigraph: t(b.epigraph, 400), epigraphBy: t(b.epigraphBy, 120), homeIntro: t(b.homeIntro, 1200),
    listHeading: t(b.listHeading, 60) || 'Lately',
    aboutTitle: t(b.aboutTitle, 120) || 'About', aboutBody: String(b.aboutBody || '').slice(0, 20000),
    aboutImageId: about ? String(about) : '',
    footerNote: t(b.footerNote, 200), socials: String(b.socials || '').slice(0, 1500),
    postsPerPage: String(Math.min(30, Math.max(1, parseInt(b.postsPerPage, 10) || 7))),
    showViews: on(b.showViews), showPhaseOnPosts: on(b.showPhaseOnPosts),
    showGallery: on(b.showGallery), showAbout: on(b.showAbout), trackVisits: on(b.trackVisits), timezone: tz,
  });
  flash(req, 'Saved.');
  res.redirect('/admin/settings');
}));
router.post('/visits/reset', csrf, wrap(async (req, res) => {
  if (req.body.confirm !== 'RESET') { flash(req, 'Type RESET in the box to clear the visitor counts.', true); return res.redirect('/admin/settings#danger'); }
  await db.run('delete from visits');
  await db.run('update posts set views = 0');
  flash(req, 'Visitor counts cleared.');
  res.redirect('/admin');
}));

// ---------- account ----------
router.get('/account', (req, res) => res.render('admin/account', { title: 'Account', error: null }));
router.post('/account', csrf, wrap(async (req, res) => {
  const b = req.body;
  const fail = (error) => res.status(400).render('admin/account', { title: 'Account', error });
  if (!(await bcrypt.compare(String(b.current || ''), settings.get('_adminHash')))) return fail('The current password is not right.');
  const user = String(b.username || '').trim().slice(0, 60);
  if (user.length < 3) return fail('Use a username of at least 3 characters.');
  const next = String(b.password || '');
  if (next) {
    if (next.length < 10) return fail('Use a new password of at least 10 characters.');
    if (next !== String(b.again || '')) return fail('The two new passwords are not the same.');
    await settings.set('_adminHash', await bcrypt.hash(next, 12));
  }
  await settings.set('_adminUser', user);
  flash(req, next ? 'Username and password saved.' : 'Username saved.');
  res.redirect('/admin/account');
}));

module.exports = router;
