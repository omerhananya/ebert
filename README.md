# Ebert

A quiet companion for watching films closely: something to read before a film, a place for what you notice during it, and what critics and filmmakers have said about it afterwards. It comes with a guide to how films work.

**[Open Ebert](https://omerhananya.github.io/ebert/)**, best on an iPhone, added to the home screen.

![Four pages of the Guide: its first page, the part on telling, a chapter, and the Glossary](docs/screens.jpg)

> **This is a personal project.** I made it for myself. It is not a product or a service: there is no support, and it can change, close, or limit who may use it at any time. It is public to be looked at. There is no licence, so all rights are reserved.

- Films, notes, and scores stay on the phone. There is no account and no tracking.
- Everything said about a film has a named person and a source under it.
- The moving pictures around a film are drawn by code, in the colours of its poster.
- The code is written with Claude.

How it is built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Its rules: [docs/RULES.md](docs/RULES.md). Its design: [design/project/README.md](design/project/README.md).

## Run

Needs Node 22.18 or later.

    npm install
    npm run dev      # local app, with a placeholder pack called Fixture Film
    npm run validate # check packs and the question bank
    npm test
    npm run posters  # choose the posters of new films in the Guide and the packs, by the rules in src/pick.ts
    npm run build    # static files in dist/
    npm run screens  # the built app in WebKit; once before it: npx playwright install webkit

## Deploy

Every push to `main` tests, builds and deploys to <https://omerhananya.github.io/ebert/>.

## Checks

A pull request into `main` runs four checks: `check` (packs, tests, and the build), `screens` (the built app in WebKit), `packages` (known holes in any package, with `npm audit`), and `code` (mistakes in the code and the workflows, with CodeQL). The last two stop at anything high or critical, and run again on `main` every week.

A pull request that only changes `packs/` is checked on its own branch, so there is nothing to approve, and `code` passes at once because there is no code to look at. The name of its branch has to begin with `pack/`. GitHub does not count checks that a workflow started, so those of a new pack are also reported to it as commit statuses, by the last job of each run.

## The Worker

A small Cloudflare Worker, in `worker/`, does what a web page cannot do alone.

It opens pack requests on GitHub, as a GitHub App. The app's private key is stored in Cloudflare as the secret `GITHUB_APP_KEY`.

Posters and film details come from TMDB through the same Worker, so nobody needs a key of their own. The owner's TMDB key is the secret `TMDB_KEY`. Cloudflare keeps details for a day and posters for up to 90 days.

It also reads a member's public Letterboxd diary, for those who follow theirs in Ebert, and keeps it for ten minutes.

A merge to `main` that touches it deploys it, through `.github/workflows/worker.yml`. That needs one secret, `CLOUDFLARE_API_TOKEN`, in the `cloudflare` environment, which only `main` can use.

## Packs

A film's pack is one file in `packs/`. See `docs/PACKS.md`. Merging a pack redeploys the site, and the app picks it up the next time it opens online.

## Back up and restore

In the app, open Settings, then **Backup**. Press **Back up** to save one file through the share sheet, or **Restore** to restore from one. Restoring replaces what is on the phone. Personal data stays on the phone and never belongs in this repository.

## Design

`design/project/` holds the design system. The app's colours, type and spacing are generated from its `tokens.json`. Its previews are drawn with the app's own styles and pictures, which `npm run tokens` copies there. Newsreader and Figtree are used under the SIL Open Font License.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB. The Guide is told in the app's own words after *Film Art: An Introduction*, 12th edition, by David Bordwell, Kristin Thompson, and Jeff Smith. Quotations in the packs belong to the people they name. Ebert has no connection with Letterboxd, or with Roger Ebert's estate.
