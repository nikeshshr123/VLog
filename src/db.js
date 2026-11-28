'use strict';
// One small query layer over two engines:
//  - Postgres (via DATABASE_URL) in production, e.g. Neon or Render Postgres
//  - PGlite (Postgres compiled to WASM, stored in ./.data) for local development
const path = require('path');

let impl;

async function connect() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = require('pg');
    const local = /localhost|127\.0\.0\.1/.test(url) || process.env.PGSSL === 'disable';
    const pool = new Pool({
      connectionString: url,
      ssl: local ? false : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 30000,
    });
    pool.on('error', (e) => console.error('[db] idle client error:', e.message));
    await pool.query('select 1');
    impl = {
      kind: 'postgres',
      query: (text, params) => pool.query(text, params),
      exec: (text) => pool.query(text),
    };
  } else {
    if (process.env.RENDER || process.env.NODE_ENV === 'production') {
      throw new Error(
        'DATABASE_URL is not set. On Render, add it under Environment (use your Neon connection string). ' +
        'Without it, posts and pictures would vanish on every deploy.'
      );
    }
    const { PGlite } = require('@electric-sql/pglite');
    const dir = process.env.PGLITE_DIR || path.join(__dirname, '..', '.data', 'pglite');
    require('fs').mkdirSync(path.dirname(dir), { recursive: true });
    const lite = new PGlite(dir === 'memory' ? undefined : dir);
    await lite.waitReady;
    impl = {
      kind: 'pglite',
      query: async (text, params) => {
        const r = await lite.query(text, params);
        return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
      },
      exec: (text) => lite.exec(text),
    };
  }
  await migrate();
  return impl.kind;
}

async function migrate() {
  await impl.exec(`
    create table if not exists settings (
      key text primary key,
      value text not null
    );
    create table if not exists images (
      id serial primary key,
      filename text not null,
      mime text not null,
      data bytea not null,
      thumb bytea,
      width int,
      height int,
      bytes int not null default 0,
      alt text not null default '',
      created_at timestamptz not null default now()
    );
    create table if not exists posts (
      id serial primary key,
      slug text not null unique,
      title text not null,
      kind text not null default 'essay',
      excerpt text not null default '',
      body text not null default '',
      tags text not null default '',
      cover_image_id int references images(id) on delete set null,
      status text not null default 'draft',
      views int not null default 0,
      published_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists posts_pub_idx on posts (status, published_at desc);
    create table if not exists visits (
      id bigserial primary key,
      day text not null,
      path text not null,
      post_id int,
      visitor text not null,
      referrer text not null default '',
      device text not null default '',
      created_at timestamptz not null default now()
    );
    create index if not exists visits_day_idx on visits (day);
    alter table posts add column if not exists title_ne text not null default '';
    alter table posts add column if not exists excerpt_ne text not null default '';
    alter table posts add column if not exists body_ne text not null default '';
  `);
}

const q = async (text, params = []) => (await impl.query(text, params)).rows;
const one = async (text, params = []) => (await q(text, params))[0] || null;
const run = async (text, params = []) => (await impl.query(text, params)).rowCount;

module.exports = { connect, q, one, run, kind: () => impl && impl.kind };
