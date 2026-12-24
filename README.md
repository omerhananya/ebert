# Ebert

A quiet companion for watching films closely. A home-screen web app for iPhone, hosted on GitHub Pages.

## Run

Needs Node 22.18 or later.

    npm install
    npm run dev      # local app, with a placeholder pack called Fixture Film
    npm run validate # check packs and the question bank
    npm test
    npm run build    # static files in dist/

## Deploy

Every push to `main` tests, builds and deploys to <https://omerhananya.github.io/ebert/>.

## Letterboxd diary

Each person enters their own Letterboxd username in Settings. The app then asks a small Cloudflare Worker, in `worker/`, for that member's public diary feed, because Letterboxd does not let web pages read it. The Worker stores nothing and reuses an answer for ten minutes.

It also opens pack requests on GitHub, as a GitHub App. The app's private key is stored in Cloudflare as the secret `GITHUB_APP_KEY`.

Posters and film details come from TMDB through the same Worker, so nobody needs a key of their own. The owner's TMDB key is the secret `TMDB_KEY`. Cloudflare keeps details for a day and posters for up to 90 days.

To deploy it, run `npm install` once in `worker/`, sign in with `npx cf auth login`, then run `npm run deploy` there.

## Packs

A film's pack is one file in `packs/`. See `docs/PACKS.md`. Merging a pack redeploys the site, and the app picks it up the next time it opens online.

## Back up and restore

In the app, open Settings and press **Back up** to save one file through the share sheet, or **Choose backup** to restore from one. Restoring replaces what is on the phone. Personal data stays on the phone and never belongs in this repository.

## Design

`design/project/` holds the design system. The app's colours, type and spacing are generated from its `tokens.json`. Newsreader and Figtree are used under the SIL Open Font License.

The app's rules are in `docs/RULES.md`.
