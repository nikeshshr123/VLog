# A Ledger of Nights

A moonlit blog for deep thoughts: essays, poems, one-line fragments and pictures.
English and Nepali, eleven moon themes, a 3D moon that shows tonight's real phase,
and an admin panel with visitor counts.

## What is inside

| Part | Where |
| --- | --- |
| Public site: home, all writing, single entry, pictures, about, RSS | `routes/public.js`, `views/` |
| Admin: overview and visitor counts, writing desk, pictures, appearance, site text, account | `routes/admin.js`, `views/admin/` |
| Themes and fonts | `src/themes.js` |
| English and Nepali wording | `src/i18n.js` |
| 3D moon (WebGL), stars, constellations, meteors | `public/js/moon3d.js`, `public/js/sky.js` |
| Database tables (created automatically) | `src/db.js` |

## Run it on your own computer

1. Install Node.js 20 or newer from https://nodejs.org
2. Open a terminal in this folder and run:

   ```
   npm install
   npm start
   ```
3. Open http://localhost:3000. The admin is at http://localhost:3000/admin.

Locally the site uses a small practice database in the `.data` folder, and reads the
admin username and password from the `.env` file. Neither is uploaded to GitHub.

## Put it on the internet (GitHub, Neon, Render)

### 1. GitHub

1. Create a new **private** repository on https://github.com (no README, no .gitignore).
2. In a terminal in this folder:

   ```
   git init
   git add .
   git commit -m "A Ledger of Nights"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
   git push -u origin main
   ```

   `.env`, `.data` and `node_modules` are skipped on purpose (see `.gitignore`).

### 2. Neon (the free database that keeps your posts)

Render's free web service forgets its files on every restart, so posts, pictures and
visitor counts live in a Postgres database instead.

1. Sign up at https://neon.com and create a project (pick the region nearest you, for
   example Singapore).
2. Press **Connect**, turn **Connection pooling** on, and copy the connection string.
   It starts with `postgresql://` and ends with `sslmode=require` (sometimes more).

### 3. Render

1. Sign up at https://render.com and connect your GitHub account.
2. **New > Blueprint**, choose your repository. Render reads `render.yaml`.
3. It asks for two values:
   - `DATABASE_URL`: paste the Neon connection string.
   - `ADMIN_PASSWORD`: type the admin password you want (at least 8 characters).
4. Press **Apply**. The first build takes a few minutes.
5. Open the address Render gives you (`https://something.onrender.com`), then `/admin`,
   and sign in with username `Admin001` and your password.

If you prefer **New > Web Service** over a Blueprint: runtime Node, build command
`npm ci --omit=dev`, start command `node server.js`, and add the variables
`NODE_ENV=production`, `DATABASE_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` by hand.

### Good to know

- The admin account is created the **first** time the site starts on an empty database.
  After that, change the username or password in the admin under **Account**.
- Locked out? Add a Render variable `RESET_ADMIN_PASSWORD` with a new password, let it
  redeploy, sign in, then delete that variable.
- On Render's free plan the site sleeps after 15 minutes without visitors, and the next
  visit takes up to a minute to wake it. A paid instance stays awake.
- Every later change: `git add . && git commit -m "change" && git push`. Render redeploys
  by itself.

## Using the admin

- **Overview**: visitors and page views for today, 7 days, 30 days and all time, a daily
  chart, most-read entries, where readers came from. Your own visits while signed in are
  not counted. No reader IP addresses or cookies are stored.
- **Writing**: write in English, Nepali or both. Kinds: essay, poem (line breaks kept),
  fragment (set large), picture. Save drafts, publish, backdate or schedule.
  Paste or drag a picture straight into the text.
- **Pictures**: upload, describe, delete. Photos are shrunk and converted for the web.
- **Appearance**: choose the moon theme, real or fixed moon phase, stars, animation,
  fonts, reading size, your own colours.
- **Site text**: site name, tagline, quote, about page, footer, the "Made by" name,
  default language, what is shown and counted. All in both languages.
