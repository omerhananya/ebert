// Researches one film pack with the Claude Agent SDK. Runs only in .github/workflows/pack.yml.
import { query } from '@anthropic-ai/claude-agent-sdk';
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const need = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set.`);
  return value;
};
const oneLine = (text: string, most: number) => text.replace(/\s+/g, ' ').trim().slice(0, most);

const signIn = join(need('RUNNER_TEMP'), 'claude-sign-in');
const tokenFile = join(signIn, 'identity-token');

/** GitHub's proof of which workflow this is. Claude exchanges it for a short-lived sign-in, so no API key is stored. */
async function saveIdentity() {
  const url = `${need('ACTIONS_ID_TOKEN_REQUEST_URL')}&audience=${encodeURIComponent('https://api.anthropic.com')}`;
  const response = await fetch(url, { headers: { authorization: `Bearer ${need('ACTIONS_ID_TOKEN_REQUEST_TOKEN')}` }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} when asked for an identity token.`);
  const { value } = await response.json() as { value: string };
  console.log(`::add-mask::${value}`);
  writeFileSync(tokenFile, value, { mode: 0o600 });
}

async function research(): Promise<void> {
  const slug = need('SLUG');
  mkdirSync(join(signIn, 'configs'), { recursive: true, mode: 0o700 });
  // A profile lets Claude keep its sign-in between requests. Each identity token can be exchanged only once.
  writeFileSync(join(signIn, 'configs', 'default.json'), JSON.stringify({ version: '1.0', authentication: { type: 'oidc_federation' } }), { mode: 0o600 });
  await saveIdentity();
  // Identity tokens last about five minutes, so a fresh one is always ready.
  const refresh = setInterval(() => saveIdentity().catch((error) => console.log(`Could not refresh the identity token: ${error.message}`)), 4 * 60_000);

  try {
    const run = query({
      prompt: [
        'Follow docs/PACK_AUTHOR.md exactly.',
        `Film: ${need('TITLE')}`,
        `Year: ${need('YEAR')}`,
        `Letterboxd link: https://letterboxd.com/film/${slug}/`,
        `TMDB id: ${process.env.TMDB_ID ?? ''}`,
        `Write packs/${slug}.json and .pack/pr.md, or only .pack/stopped.md.`,
        'Do not use git or open a pull request. A later job does that.',
      ].join('\n'),
      options: {
        cwd: resolve(import.meta.dirname, '..'),
        model: 'claude-opus-5-6',
        maxBudgetUsd: Number(process.env.PACK_BUDGET_USD) || 10,
        systemPrompt: { type: 'preset', preset: 'claude_code' },
        settingSources: [],
        strictMcpConfig: true,
        persistSession: false,
        // Anything not allowed here is refused. Reading is limited to this folder.
        permissionMode: 'dontAsk',
        tools: ['WebSearch', 'Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash'],
        allowedTools: ['WebSearch', 'Edit(packs/**)', 'Edit(.pack/**)', 'Bash(node scripts/read-source.ts *)', 'Bash(node scripts/check-sources.ts *)', 'Bash(npm run validate)'],
        disallowedTools: ['Edit(.pack/sources/**)'],
        // Only what Claude needs, so nothing it runs can ask GitHub for another identity token.
        env: {
          PATH: need('PATH'),
          HOME: need('HOME'),
          ANTHROPIC_CONFIG_DIR: signIn,
          ANTHROPIC_PROFILE: 'default',
          ANTHROPIC_IDENTITY_TOKEN_FILE: tokenFile,
          ANTHROPIC_FEDERATION_RULE_ID: need('ANTHROPIC_FEDERATION_RULE_ID'),
          ANTHROPIC_ORGANIZATION_ID: need('ANTHROPIC_ORGANIZATION_ID'),
          ANTHROPIC_SERVICE_ACCOUNT_ID: need('ANTHROPIC_SERVICE_ACCOUNT_ID'),
          ANTHROPIC_WORKSPACE_ID: need('ANTHROPIC_WORKSPACE_ID'),
          ...(process.env.ANTHROPIC_BASE_URL && { ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL }),
        },
      },
    });

    for await (const message of run) {
      if (message.type === 'assistant') {
        for (const part of message.message.content) if (part.type === 'tool_use') console.log(`> ${part.name} ${oneLine(JSON.stringify(part.input), 200)}`);
      }
      if (message.type !== 'result') continue;
      console.log(`Finished: ${message.subtype}, ${message.num_turns} turns, about $${message.total_cost_usd.toFixed(2)}, ${message.permission_denials.length} refused tool calls.`);
      if (message.subtype !== 'success') throw new Error(message.subtype === 'error_max_budget_usd' ? 'The run reached its spending limit.' : message.errors.join(' ') || message.subtype);
      if (message.is_error) throw new Error(message.result);
      return;
    }
    throw new Error('Claude stopped without a result.');
  } finally {
    clearInterval(refresh);
    rmSync(signIn, { recursive: true, force: true });
  }
}

try {
  await research();
} catch (error) {
  const reason = oneLine((error as Error).message, 300);
  console.log(`Failed: ${reason}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `reason=${reason}\n`);
  process.exitCode = 1;
}
