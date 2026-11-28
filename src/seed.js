'use strict';
// First-run content, so the site opens with something to read. Delete or rewrite it all from the admin.
const db = require('./db');
const images = require('./images');

const ago = (days) => new Date(Date.now() - days * 86400000);

function painting(kind) {
  if (kind === 'ridge') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1030"/><stop offset=".7" stop-color="#27305f"/><stop offset="1" stop-color="#5a4a6a"/></linearGradient>
<radialGradient id="h"><stop offset="0" stop-color="#f4ecd2" stop-opacity=".55"/><stop offset="1" stop-color="#f4ecd2" stop-opacity="0"/></radialGradient>
<filter id="b"><feGaussianBlur stdDeviation="1.2"/></filter></defs>
<rect width="1600" height="1000" fill="url(#s)"/>
${Array.from({ length: 140 }, (_, i) => { const x = (i * 9973) % 1600, y = (i * 6151) % 620, r = 0.6 + ((i * 31) % 10) / 9; return `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.25 + ((i * 17) % 10) / 16).toFixed(2)}"/>`; }).join('')}
<circle cx="1120" cy="430" r="330" fill="url(#h)"/><circle cx="1120" cy="430" r="120" fill="#f1e9d0" filter="url(#b)"/>
<ellipse cx="1085" cy="395" rx="34" ry="26" fill="#cfc6ab" opacity=".55"/><ellipse cx="1150" cy="455" rx="24" ry="20" fill="#cfc6ab" opacity=".45"/>
<path d="M0 760 L180 640 L330 720 L520 560 L700 700 L860 610 L1040 730 L1230 600 L1400 710 L1600 630 V1000 H0Z" fill="#161a3a"/>
<path d="M0 860 L220 760 L420 840 L640 740 L900 850 L1150 770 L1380 860 L1600 790 V1000 H0Z" fill="#0b0e22"/></svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a1c"/><stop offset="1" stop-color="#1a2348"/></linearGradient>
<radialGradient id="h"><stop offset="0" stop-color="#dfe8f5" stop-opacity=".5"/><stop offset="1" stop-color="#dfe8f5" stop-opacity="0"/></radialGradient></defs>
<rect width="1600" height="1000" fill="url(#s)"/>
<circle cx="800" cy="300" r="260" fill="url(#h)"/><circle cx="800" cy="300" r="84" fill="#e9eef6"/>
<rect y="560" width="1600" height="440" fill="#0a1024"/>
${Array.from({ length: 26 }, (_, i) => { const y = 580 + i * 15, w = 60 + ((i * 53) % 9) * 26 + i * 9, o = Math.max(0.06, 0.6 - i * 0.022); return `<rect x="${800 - w / 2 + (((i * 37) % 7) - 3) * 9}" y="${y}" width="${w}" height="${3 + (i % 3)}" rx="2" fill="#e9eef6" opacity="${o.toFixed(2)}"/>`; }).join('')}</svg>`;
}

async function seedImage(kind, filename, alt) {
  try {
    const sharp = require('sharp');
    const png = await sharp(Buffer.from(painting(kind))).png().toBuffer();
    return await images.save(png, filename, alt);
  } catch (e) { console.warn('[seed] no sample picture:', e.message); return null; }
}

const POSTS = (ridge, water) => [
  {
    slug: 'the-moon-does-not-hurry', title: 'The moon does not hurry', kind: 'essay', days: 2, cover: ridge,
    tags: 'patience, phases', excerpt: 'Nobody looks at a half moon and calls it a failed full one.',
    body: `Nobody looks at a half moon and calls it a failed full one.

We save that judgement for ourselves. A year that did not go to plan, a skill still clumsy in the hands, a grief that should have been finished by now: we look at these and see something broken, when what we are looking at is a phase.

The moon takes twenty-nine and a half days to do what it does, and it has never once been asked to explain the delay. On the nights it shows a thin curve of itself, the rest is still there. You can see it if you look, the dark part faintly lit by light bounced off the earth. Astronomers call this earthshine. I think of it as proof that the unfinished part of a thing is not missing. It is only waiting its turn.

## What a phase is

A phase is not a version of the moon. The moon is whole on every night of the month. A phase is an angle: where you happen to be standing in relation to the light.

That changes the question. Not *why am I not further along* but *where is the light coming from tonight, and what can it reach*. Some nights it reaches very little. That is a fact about geometry and not about worth.

## The part I keep forgetting

It wanes too. The full moon lasts about as long as a held breath, and then the dark comes back in from the other side. I used to read that as loss. Now I think it is the only reason the next crescent means anything.

So I am trying to stop apologising for the nights I am a sliver. The whole of me is still up there. Come back in a week.`,
  },
  {
    slug: 'inventory-at-two-a-m', title: 'Inventory at 2 a.m.', kind: 'poem', days: 6, cover: null,
    tags: 'insomnia, night', excerpt: '',
    body: `One glass of water, half drunk.
One window, and in it one moon,
thin as a clipped fingernail.

One phone, face down, forgiven.
One list for tomorrow
that tomorrow will ignore.

Three things I said today
that I would like back.
One I would say again, louder.

A dog two streets over
arguing with nothing.
The fridge, keeping its one note.

And under all of it,
steady, unbothered,
the small machine of my breathing

which has never once
asked what the point is
and has never once stopped.`,
  },
  {
    slug: 'borrowed-light', title: 'Borrowed light', title_ne: '????? ???????',
    body_ne: '?????????? ????? ??????? ??????? ??????? ???? ?? ?????? ???? ???? ??? ????? ????? ????? ??, ? ???? ????? ?????? ????? ???\n\n???? ?? ?????? ???? ?????? ? ???? ????? ???? ??????? ? ??? ??????? ?????? ????? ??????', kind: 'fragment', days: 11, cover: null,
    tags: 'light', excerpt: '',
    body: `The moon makes no light of its own. Everything you have ever loved about it was handed to it by something else and passed along.

I find that a relief. I do not have to be the source. I only have to be turned the right way.`,
  },
  {
    slug: 'what-the-far-side-keeps', title: 'What the far side keeps', kind: 'essay', days: 17, cover: null,
    tags: 'people, distance', excerpt: 'We call it the dark side. It gets exactly as much sun as the side we know.',
    body: `We call it the dark side of the moon. It is not dark. It gets exactly as much sun as the side we know. We named it for our own position and then mistook the name for a fact.

The moon turns once for every trip it makes around us, so the same face always looks our way. For all of human history, until a camera went round in 1959, nobody had seen the other half. Poets had been writing to the moon for more than four thousand years and had only ever met half of it.

I think about this when I am sure I know someone.

My father, for instance. I know his face at the dinner table, his cough in the next room, the three stories he tells. I had decided that was the whole map. Then an old friend of his, visiting, mentioned in passing that my father used to sing. In public. Well. I sat there holding my tea, looking at a man I had known for my entire life, realising I had been looking at one hemisphere.

> Everyone you love is keeping a far side. Not hiding it. It simply faces away from where you stand.

The first photographs of the far side showed it to be rougher than the near one: more craters, fewer of those smooth grey seas. It had taken more hits. Something about facing outward, toward everything that is not us.

I do not know what to do with that except to be a little slower to say *I know him*, and a little quicker to ask.`,
  },
  {
    slug: 'tide', title: 'Tide', title_ne: '?????????',
    body_ne: '???? ??? ??? ??? ???? ???????? ???? ??\n? ??? ???? ?????????\n???? ?????? ?????\n\n? ?? ??????? ????? ??,\n?????? ?? ????? ???? ?????:\n???? ????? ?????? ???', kind: 'poem', days: 23, cover: null,
    tags: 'sea, distance', excerpt: '',
    body: `You are three hundred and eighty thousand kilometres away
and still the whole sea
gets up when you pass.

I only mention it
because someone told me today
that distance means it is over.`,
  },
  {
    slug: 'moon-on-still-water', title: 'Moon on still water', kind: 'picture', days: 27, cover: water,
    tags: 'water, drawing', excerpt: 'Drawn from memory, which is why the reflection is longer than it should be.',
    body: `Drawn from memory, which is why the reflection is longer than it should be.

Memory does that. It stretches the part you were looking at.`,
  },
];

async function run() {
  const n = await db.one('select count(*)::int as n from posts');
  if (n.n > 0) return false;
  const ridge = await seedImage('ridge', 'moonrise-over-the-ridge.png', 'A pale moon rising over two dark ridgelines');
  const water = await seedImage('water', 'moon-on-still-water.png', 'A small moon above water, its reflection broken into bars of light');
  for (const p of POSTS(ridge, water)) {
    await db.run(
      `insert into posts (slug, title, kind, excerpt, body, tags, cover_image_id, status, published_at, title_ne, body_ne)
       values ($1,$2,$3,$4,$5,$6,$7,'published',$8,$9,$10)`,
      [p.slug, p.title, p.kind, p.excerpt, p.body, p.tags, p.cover, ago(p.days), p.title_ne || '', p.body_ne || '']);
  }
  return true;
}

module.exports = { run };
