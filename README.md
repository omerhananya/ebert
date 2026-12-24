# Ebert

A quiet companion for watching films closely. A home-screen web app for iPhone, hosted on GitHub Pages.

## Run

Needs Node 22.18 or later.

    npm install
    npm run dev      # local app
    npm test
    npm run build    # static files in dist/

## Deploy

Every push to `main` tests, builds and deploys to <https://omerhananya.github.io/ebert/>.

## Sync from Letterboxd

Open the **Sync from Letterboxd** workflow under Actions and press **Run workflow**. It runs at most once an hour; an earlier press ends without contacting Letterboxd. It commits and redeploys only when the feed changed.

## Backup

Notes and backup arrive in Phase 1. Personal data stays on the phone and never belongs in this repository.

## Design

`design/project/` holds the design system. The app's colours, type and spacing are generated from its `tokens.json`. Newsreader and Figtree are used under the SIL Open Font License.
