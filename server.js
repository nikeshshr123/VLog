'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieSession = require('cookie-session');
const bcrypt = require('bcryptjs');

const db = require('./src/db');
const settings = require('./src/settings');
const seed = require('./src/seed');
const { THEMES, FONTS, themeCSS, DEVA_HREF } = require('./src/themes');
const i18n = require('./src/i18n');
const moon = require('./src/moon');

// A local .env file (never committed) can hold ADMIN_PASSWORD and friends.
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* no .env: fine */ }

const PROD = process.env.NODE_ENV === 'production' || !!process.env.RENDER;

async function firstRun() {
  // A signing secret that survives restarts. SESSION_SECRET wins if you set one.
  if (!settings.get('_secret')) await settings.set('_secret', crypto.randomBytes(32).toString('hex'));
  // The admin account is created once, from ADMIN_USERNAME / ADMIN_PASSWORD.
  if (!settings.get('_adminHash')) {
    const user = (process.env.ADMIN_USERNAME || 'Admin001').trim();
    let pass = process.env.ADMIN_PASSWORD;
    let made = false;
    if (!pass || pass.length < 8) { pass = crypto.randomBytes(9).toString('base64url'); made = true; }
    await settings.set('_adminUser', user);
    await settings.set('_adminHash', await bcrypt.hash(pass, 12));
    if (made) {
      console.log('\n================ FIRST RUN ================');
      console.log(' Admin username: ' + user);
      console.log(' Admin password: ' + pass);
      console.log(' (ADMIN_PASSWORD was not set or was under 8 characters, so this one was generated.');
      console.log('  Sign in at /admin and change it under Account.)');
      console.log('===========================================\n');
    }
  }
  // Lost the password? Set RESET_ADMIN_PASSWORD, deploy once, sign in, then remove the variable.
  const reset = process.env.RESET_ADMIN_PASSWORD;
  if (reset && reset.length >= 8) {
    await settings.set('_adminHash', await bcrypt.hash(reset, 12));
    if (process.env.ADMIN_USERNAME) await settings.set('_adminUser', process.env.ADMIN_USERNAME.trim());
    console.log('[auth] admin password reset from RESET_ADMIN_PASSWORD. Remove that variable now.');
  }
  if (await seed.run()) console.log('[seed] wrote the first entries');
}

async function main() {
  const kind = await db.connect();
  await settings.load();
  await firstRun();

  const app = express();
  app.set('trust proxy', 1);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.disable('x-powered-by');

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: PROD ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(compression());
  app.use(express.static(path.join(__dirname, 'public'), { maxAge: PROD ? '7d' : 0 }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieSession({
    name: 'ledger',
    keys: [process.env.SESSION_SECRET || settings.get('_secret')],
    httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 14 * 24 * 3600 * 1000,
  }));

  // Values every page needs.
  app.use((req, res, next) => {
    const s = settings.all();
    // Language: an explicit ?lang= choice is remembered; otherwise the site default.
    if (i18n.LANGS.includes(req.query.lang)) {
      req.session.lang = req.query.lang;
      if (req.method === 'GET' && !req.path.startsWith('/admin')) {
        const rest = new URLSearchParams(req.query); rest.delete('lang');
        const qs = rest.toString();
        return res.redirect(req.path + (qs ? '?' + qs : ''));
      }
    }
    const lang = i18n.LANGS.includes(req.session.lang) ? req.session.lang : (s.defaultLang === 'ne' ? 'ne' : 'en');
    const t = i18n.make(lang);
    const theme = THEMES[s.theme] || THEMES.silver;
    const south = s.hemisphere === 'south';
    const livePhase = moon.phaseAt(new Date());
    const phase = s.moonMode === 'fixed' ? Math.min(0.999, Math.max(0, Number(s.fixedPhase) || 0)) : livePhase;
    Object.assign(res.locals, {
      s, theme, lang, t, DEVA_HREF,
      S: (key) => i18n.pick(s, key, lang),
      P: (obj, key) => i18n.pick(obj, key, lang), themeKey: THEMES[s.theme] ? s.theme : 'silver',
      font: FONTS[s.fontPairing] || FONTS.inscription,
      themeCSS: themeCSS(s),
      phase, livePhase,
      phaseName: t.phase(moon.phaseName(phase)),
      lit: t.num(Math.round(moon.illumination(phase) * 100)),
      // the southern hemisphere sees the moon the other way round
      moonSVG: (p, o = {}) => moon.moonSVG(south ? (1 - p) % 1 : p, { eclipse: !!theme.eclipse && o.hero, ...o, label: o.label || t.phase(moon.phaseName(p)) }),
      phaseOf: (d) => moon.phaseAt(new Date(d)),
      nameOf: (p) => t.phase(moon.phaseName(p)),
      isAdmin: !!(req.session && req.session.admin),
      path: req.path,
      year: new Date().getFullYear(),
      fmtDate: (d, long) => new Intl.DateTimeFormat(lang === 'ne' ? 'ne-NP' : 'en-GB', {
        day: 'numeric', month: long ? 'long' : 'short', year: 'numeric', timeZone: safeTz(s.timezone),
      }).format(new Date(d)),
    });
    next();
  });

  app.get('/healthz', (req, res) => res.type('text').send('ok'));
  app.use('/admin', require('./routes/admin'));
  app.use('/', require('./routes/public'));

  app.use((req, res) => res.status(404).render('message', {
    title: res.locals.t('lostTitle'), heading: res.locals.t('lostTitle'), text: res.locals.t('lostText'),
  }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') err = Object.assign(new Error('That picture is over 12 MB. Export a smaller copy and upload again.'), { status: 413 });
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    if (req.path.endsWith('.json') || req.xhr) return res.status(status).json({ error: status >= 500 ? 'Something failed on the server.' : err.message });
    const t = res.locals.t || i18n.make('en');
    res.status(status).render('message', {
      title: t('errorTitle'), heading: status >= 500 ? t('errorTitle') : t('failTitle'),
      text: status >= 500 ? t('errorText') : err.message,
    });
  });

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => console.log(`[ledger] listening on :${port} (${kind})`));
}

function safeTz(tz) {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return 'UTC'; }
}

main().catch((e) => { console.error('\n[startup failed] ' + e.message + '\n'); process.exit(1); });
