# Writing a pack

One film per file: `packs/<slug>.json`, where the slug is the last part of the film's Letterboxd link. `https://letterboxd.com/film/there-will-be-blood/` becomes `packs/there-will-be-blood.json`.

- The shape is in `schemas/pack.schema.json`. `test/fixtures/fixture-film.json` is a complete example with placeholder text.
- Give each source a short `id`, and cite sources by `id` in everything the pack says.
- `pillars` holds Story, Acting, Staging, Camera and Sound. `themes` run across them. `docs/PACK_AUTHOR.md` says what belongs in each part.
- `job` is what a filmmaker did on the film, such as Cinematographer. It is shown in place of the role.
- Put verbatim words in `quote`. They may also stand inside `text`, in quotation marks. Titles inside `text` go without quotation marks.
- `facts` holds measured or published values the app draws its pictures from. Leave out what nobody has published.
- `leftOut` is for the pull request and never reaches the app.
- Questions go in `content/questions.json`, following `schemas/questions.schema.json`.

Check your work with `npm install`, then `npm run validate`. The same check runs on every pull request.

Whoever researches a pack also runs `node scripts/check-sources.ts packs/<slug>.json`. It needs the saved text of every source in `.pack/sources/` and the passage behind each claim in `.pack/evidence.json`. Neither enters the repository, because the texts belong to their publishers. `node scripts/check-gaps.ts packs/<slug>.json` names what a pack leaves out; each gap needs two searches and a reason in `.pack/gaps.json`, and the pull request lists them.

When the format changes in a way older versions of the app cannot read, raise the number in `scripts/packs.ts` and `src/store.ts`.

## Requests

"Request a pack" on a film's page asks the Worker, which opens an issue as a GitHub App that can only touch this repository's issues. The issue form on GitHub works too. Nothing runs until the owner adds the `approved` label to it. That starts `.github/workflows/pack.yml`: Claude researches the film by following `docs/PACK_AUTHOR.md`. Then, in a step of its own, a second Claude starts afresh and reads every line beside its sources by following `docs/PACK_REVIEWER.md`. What the author wrote about the work is taken away first. It is not a job of its own, because the texts of the sources would then have to be uploaded, and anyone can download what a public repository uploads. The reviewer can correct and cut, and `scripts/check-review.ts` refuses anything it adds. A pull request opens if the pack passes every check, and lists what the review changed. Then a third follows `docs/PACK_REPAIRER.md`: it fills what the review cut, looks once more for what is missing, and settles what was left open, only by a passage that a named human wrote or said. A fourth reads every line that this changed, without seeing the notes about it. If the repair or the second review fails, the pack goes on as the first review left it, and if the first review fails, as its author left it. The pull request says which. It begins with what is missing and what the owner has to decide, and `scripts/tell-pack.ts` folds the rest away. If there are too few sources, it says so on the issue instead. It never merges. If the owner closes the pull request instead, `.github/workflows/pack-closed.yml` takes the label off the request, and adding it again starts a new run.

Who can do what:

- Anyone can ask for a pack. From the app, only a film TMDB knows gets into a request, under TMDB's own name for it, with at most 10 new requests a day for everyone together, and 50 waiting.
- Only the owner can start the research. GitHub lets nobody else add a label here, and the workflow checks again that it was the owner who added it.
- The job that reads the web cannot write to the repository, and neither can the one that installs packages and checks the pack. The one that opens the pull request only runs git and gh.
- Only the owner can merge.

The research runs on the Claude Agent SDK, from `research/`, with its version fixed in `research/package-lock.json`. Its use is billed to the Claude Console organization, where the monthly API credits of Max, Ultra and Team plans [cover the Agent SDK](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers).

No API key is stored. The run signs in to Claude with [workload identity federation](https://platform.claude.com/docs/en/manage-claude/wif-providers/github-actions). The rule in the Claude Console should match only this workflow:

- Subject: `repo:omerhananya@28364261/ebert@1510374967:ref:refs/heads/main`
- Audience: `https://api.anthropic.com`
- Claim `workflow_ref`: `omerhananya/ebert/.github/workflows/pack.yml@refs/heads/main`

It needs the repository variables `ANTHROPIC_FEDERATION_RULE_ID`, `ANTHROPIC_ORGANIZATION_ID`, `ANTHROPIC_SERVICE_ACCOUNT_ID` and `ANTHROPIC_WORKSPACE_ID`, and the repository setting that lets Actions open pull requests. Each run may spend up to 10 US dollars on the research, and 4 each on the review, the repair, and the second review. Set the variables `PACK_BUDGET_USD`, `PACK_REVIEW_USD`, and `PACK_REPAIR_USD` to change that. The pull request says what each cost.
