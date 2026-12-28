# How Ebert is built

A web app of static files, one small server, and a workflow that researches films. No account, no database, and no tracking: what someone writes stays on their phone.

```mermaid
flowchart LR
  subgraph Phone
    app[The app] <--> db[(IndexedDB)]
    sw[Service worker] --> app
  end
  pages[GitHub Pages] -->|app and packs| sw
  app -->|film details, posters, diary, requests| worker[Cloudflare Worker]
  worker --> tmdb[TMDB]
  worker --> letterboxd[Letterboxd RSS]
  worker -->|pack request| issue[GitHub issue]
  issue -->|approved by the owner| research[Research workflow]
  research -->|pull request| packs[packs/]
  packs -->|merged| pages
```

## The app

Preact and TypeScript, built by Vite. There are two dependencies at run time: `preact`, and `fflate`, which opens a Letterboxd export and is fetched only then.

| Files in `src/` | What they do |
| --- | --- |
| `main.tsx`, `way.ts`, `travel.ts`, `swipe.ts` | Which page is open, the way back, and how one page turns into the next |
| `store.ts`, `db.ts`, `details.ts`, `chosen.ts` | What the phone keeps, every change to it, and what TMDB knows |
| `library.ts`, `pack.ts`, `next.ts`, `order.ts`, `people.ts`, `ask.ts`, `lessons.ts` | The rules: plain functions without a page or a network, and most of the tests |
| `tonight.tsx`, `home.tsx`, `film.tsx`, `pages.tsx`, `watch.tsx`, `notes.tsx`, `person.tsx`, `guide.tsx`, `settings.tsx` | The pages |
| `held.tsx` | What a long press on a film or a note brings up |
| `art.ts`, `picture.tsx`, `scenes*.ts`, `ideas*.ts`, `acts.ts` | Everything that is drawn, on canvas, by code |
| `pick.ts`, `look.ts`, `reader.worker.ts` | Which poster a film gets, and the colours in it, worked out beside the page |

- **State** is one object in `store.ts`. A change shows at once and is saved after it. When two tabs are open, a save repeats its changes on top of what the other one saved, so neither loses anything.
- **The first page comes first.** The Guide's text, the questions, and the drawings are more than half of the app. They are files of their own, fetched once the first page stands. A page that needs them waits for them.
- **Offline** the service worker answers with the app as it was installed, and with posters that were seen before. Packs are in IndexedDB.
- **Nothing is decided by AI in the app.** What it chooses, it chooses by the rules in [RULES.md](RULES.md).

## The Worker

`worker/` keeps the keys that a public page cannot. It answers four questions: film details, posters, a public Letterboxd diary, and pack requests. It checks what it is asked, limits how often anyone may ask, and keeps copies so that TMDB is asked less.

## Packs

A pack is what people have said about one film, with a source for every line. [PACKS.md](PACKS.md) describes the file. A run on GitHub Actions finds the sources and writes it, a second run that has not seen the first one checks each line against them, and plain code checks both. The owner starts it and merges it. The part that reads the web can write nothing to the repository.

## Checks

- `npm test`: the rules, the storage, the Worker, every drawing, and every file of content.
- `npm run screens`: the built app in WebKit, the engine of the iPhone.
- TypeScript in strict mode, and a test that keeps `any` out.
- On every pull request also `npm audit` and CodeQL. Nothing is merged before all of them pass.

## What it does without

- **A code formatter and a linter.** One person works on this, with Claude. Lines are long.
- **Zooming.** It is turned off, so that the app holds still like one from the App Store.
- **Checked array access.** `noUncheckedIndexedAccess` is off, because the drawings read their own lists of points thousands of times.
