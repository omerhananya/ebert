# Writing a pack

One film per file: `packs/<slug>.json`, where the slug is the last part of the film's Letterboxd link. `https://letterboxd.com/film/there-will-be-blood/` becomes `packs/there-will-be-blood.json`.

- The shape is in `schemas/pack.schema.json`. `test/fixtures/fixture-film.json` is a complete example with placeholder text.
- Give each source a short `id`, and cite sources by `id` in every note, cue, reading, influence and term.
- `job` is what a filmmaker did on the film, such as Cinematographer. It is shown in place of the role.
- Put verbatim words in `quote`, never in `text`. Titles inside `text` go without quotation marks.
- `leftOut` is for the pull request and never reaches the app.
- Questions go in `content/questions.json`, following `schemas/questions.schema.json`.

Check your work with `npm install`, then `npm run validate`. The same check runs on every pull request.

## Requests

"Request one" on a film's page opens a filled-in issue. Nothing runs until the owner adds the `approved` label to it. That starts `.github/workflows/pack.yml`: Claude researches the film by following `docs/PACK_AUTHOR.md`, and a pull request opens if the pack passes every check. If there are too few sources, it says so on the issue instead. It never merges.

It needs an `ANTHROPIC_API_KEY` secret, and the repository setting that lets Actions open pull requests. Each run may spend up to 10 US dollars. Set the variable `PACK_BUDGET_USD` to change that.
