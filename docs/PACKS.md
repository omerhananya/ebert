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

`node scripts/check-sources.ts packs/<slug>.json` holds a pack against its sources. It needs the saved text of every source in `.pack/sources/` and the passage behind each claim in `.pack/evidence.json`. Neither enters the repository, because the texts belong to their publishers. `node scripts/check-gaps.ts packs/<slug>.json` names what a pack leaves out; each gap needs two searches and a reason in `.pack/gaps.json`, and the pull request lists them.

When the format changes in a way older versions of the app cannot read, raise the number in `scripts/packs.ts` and `src/store.ts`.

## Requests

"Request a pack" on a film's page asks the Worker, which opens an issue as a GitHub App that can only touch this repository's issues. The issue form on GitHub works too. Nothing runs until the owner adds the `approved` label to it. That starts `.github/workflows/pack.yml`: Claude researches the film by following `docs/PACK_GATHERER.md` and `docs/PACK_AUTHOR.md`. Then the pack goes through three more hands, below. A pull request opens if it passes every check, and begins with what is missing and what the owner has to decide. If there are too few sources, it says so on the issue instead. It never merges. If the owner closes the pull request instead, `.github/workflows/pack-closed.yml` takes the label off the request, and adding it again starts a new run.

### The pipeline

The agents decide only which words to hand in. Everything else is code, and runs the same way each time.

| Stage | Gets | May use | Hands over |
|---|---|---|---|
| 1a. Gatherer, `research/run.ts` | The request | Web search, `open_source`, `cite_source`, `keep_passages` | Cited sources, and exact passages from them |
| 1b. Author, `research/run.ts` | Only those passages | `write_…`, reading | Pack, evidence, `gaps.json`, `author.json` |
| 2. Reviewer, `research/review.ts` | Pack, credits, saved texts | Reading, `judge` | Pack with the verdicts carried out, `review.json` |
| 3. Repairer, `research/repair.ts` | Pack, work list, saved texts | Web search and `write_…`, but only in the openings of the work list | Pack, `repair.json` |
| 4. Second reviewer, `research/review.ts` | Only the parts that changed | Reading, `judge` | Pack, `again.json` |

- **Closed boxes.** No agent has a shell or can open or write a file. `research/tools.ts` holds the tools each one has, with the exact shape of what goes in, and there are no others.
- **One way in.** `scripts/draft.ts` takes a part, or refuses it and says why. It takes a line only if each stretch of it has an exact passage from a saved text, by a person the page itself names. A quote has to match letter for letter. A page that says a machine wrote it is refused.
- **No part unjudged.** A review cannot end while a part has no verdict, and the code carries the verdicts out. A repair cannot end while a question is open.
- **Searches are counted** as they are made, not as they are told.
- **Going back.** If the repair or the second review fails, the pack goes on as the first review left it, and if the first review fails, as its author left it, and the pull request says so. If the review cut so much that no whole pack is left and the repair cannot fill it, there is no pull request.

What code cannot tell is whether a passage says the same thing as the line. That is what two reviewers are for, and the owner.

It is all one job, because the texts of the sources would otherwise have to be uploaded, and anyone can download what a public repository uploads.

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

It needs the repository variables `ANTHROPIC_FEDERATION_RULE_ID`, `ANTHROPIC_ORGANIZATION_ID`, `ANTHROPIC_SERVICE_ACCOUNT_ID` and `ANTHROPIC_WORKSPACE_ID`, and the repository setting that lets Actions open pull requests. One pack costs at most 10 US dollars, all stages together. `scripts/purse.ts` gives each stage what is left, less what the stages after it need, and tells an agent when its money runs low. The variable `PACK_MOST_USD` changes the limit. The gatherer and the repairer are Claude Sonnet, and the author and both reviewers are Claude Opus. A pack also has to be as full as the approved ones: `scripts/check-full.ts` holds the measure, and `scripts/notebook.ts` counts whether there are enough passages to reach it. The pull request says what each stage cost.
