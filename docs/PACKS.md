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

"Request a pack" on a film's page asks the Worker, which opens an issue as a GitHub App that can only touch this repository's issues. The issue form on GitHub works too. Nothing runs until the owner adds the `approved` label to it. That starts `.github/workflows/pack.yml`: Claude researches the film by following `docs/PACK_AUTHOR.md`, and a pull request opens if the pack passes every check. If there are too few sources, it says so on the issue instead. It never merges.

The research runs on the Claude Agent SDK, from `research/`, with its version fixed in `research/package-lock.json`. Its use is billed to the Claude Console organization, where the monthly API credits of Max, Ultra and Team plans [cover the Agent SDK](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers).

No API key is stored. The run signs in to Claude with [workload identity federation](https://platform.claude.com/docs/en/manage-claude/wif-providers/github-actions). The rule in the Claude Console should match only this workflow:

- Subject: `repo:omerhananya@28364261/ebert@1510374967:ref:refs/heads/main`
- Audience: `https://api.anthropic.com`
- Claim `workflow_ref`: `omerhananya/ebert/.github/workflows/pack.yml@refs/heads/main`

It needs the repository variables `ANTHROPIC_FEDERATION_RULE_ID`, `ANTHROPIC_ORGANIZATION_ID`, `ANTHROPIC_SERVICE_ACCOUNT_ID` and `ANTHROPIC_WORKSPACE_ID`, and the repository setting that lets Actions open pull requests. Each run may spend up to 10 US dollars. Set the variable `PACK_BUDGET_USD` to change that.
