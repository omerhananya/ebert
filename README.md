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

## Sync from Letterboxd

Open the **Sync from Letterboxd** workflow under Actions and press **Run workflow**. It runs at most once an hour; an earlier press ends without contacting Letterboxd. It commits and redeploys only when the feed changed.

## Packs

A film's pack is one file in `packs/`. See `docs/PACKS.md`. Merging a pack redeploys the site, and the app picks it up the next time it opens online.

## Back up and restore

In the app, open Settings and press **Back up** to save one file through the share sheet, or **Choose backup** to restore from one. Restoring replaces what is on the phone. The TMDB key is never in the file. Personal data stays on the phone and never belongs in this repository.

## Design

`design/project/` holds the design system. The app's colours, type and spacing are generated from its `tokens.json`. Newsreader and Figtree are used under the SIL Open Font License.

The app's rules are in `docs/RULES.md`.
