import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import tmdbLogo from './assets/tmdb.svg';
import { readExport } from './export.ts';
import { memberName } from './feed.ts';
import { makeBackup, mergeExport, readBackup, type Backup } from './library.ts';
import { Confirm, day, Outside, today } from './parts.tsx';
import { edit, follow, setKey, setLibrary, state, unfollow, useStore } from './store.ts';
import { testKey } from './tmdb.ts';

const words = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

function FilePick({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => void }) {
  return (
    <label class="btn label pick">
      {label}
      <input type="file" accept={accept} onChange={(e) => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = '';
        if (file) onFile(file);
      }} />
    </label>
  );
}

/** One setting, with where it stands. Opening one closes the others. */
function Item({ title, now, children }: { title: string; now?: string; children: ComponentChildren }) {
  return (
    <details class="fold" name="settings">
      <summary class="body">{title}{now && <span class="caption soft">{now}</span>}</summary>
      <div class="stack">{children}</div>
    </details>
  );
}
const Said = ({ text }: { text: string }) => <p class="body soft" role="status">{text}</p>;

export function Settings() {
  const { library } = useStore();
  return (
    <>
      <h1 class="title">Settings</h1>
      <div>
        <Diary />
        <Import last={library.lastImport} />
        <Key />
        <BackUp last={library.lastBackup} />
        <Restore />
      </div>
    </>
  );
}

function Diary() {
  const { member, feedChangedAt } = useStore();
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const submit = async (e: Event) => {
    e.preventDefault();
    const name = memberName(text);
    if (!name) return setSaid('Letterboxd usernames have 2 to 15 letters, numbers or underscores.');
    setSaid('Reading your diary');
    try {
      const saved = await follow(name);
      if (saved) setText('');
      setSaid('');
    } catch (error) { setSaid(error instanceof TypeError ? 'Your diary could not be reached. Try again when you are online.' : words(error)); }
  };
  return (
    <Item title="Letterboxd diary" now={member || 'Not set'}>
      {member ? (
        <>
          <p class="body soft">New entries from {member} appear when you open Ebert.</p>
          <div class="row"><Confirm ask="Stop following" sure="Stop following this diary" onYes={() => { setSaid(''); void unfollow(); }} /></div>
          {feedChangedAt && <p class="caption soft">Last new activity {day(feedChangedAt)}</p>}
        </>
      ) : (
        <form class="stack" onSubmit={submit}>
          <p class="body soft">Enter your Letterboxd username to bring in films as you log them. Ebert reads only your public diary and never needs your password.</p>
          <input class="field body" aria-label="Letterboxd username" placeholder="Username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false}
            value={text} onInput={(e) => setText(e.currentTarget.value)} />
          <div class="row"><button class="btn label" disabled={!text.trim()}>Follow my diary</button></div>
        </form>
      )}
      <Said text={said} />
    </Item>
  );
}

function Import({ last }: { last: string | null }) {
  const [said, setSaid] = useState('');
  const run = async (file: File) => {
    setSaid('Reading the export');
    try {
      const data = readExport(new Uint8Array(await file.arrayBuffer()));
      setSaid((await setLibrary(mergeExport(state.library, data, today()))) ? 'Imported.' : '');
    } catch (error) { setSaid(words(error)); }
  };
  return (
    <Item title="Letterboxd export" now={last ? day(last) : 'Not imported'}>
      <p class="body soft">Brings in your watchlist and full history. Download the zip from <Outside href="https://letterboxd.com/settings/data/">Letterboxd</Outside>, then choose it here.</p>
      <div class="row"><FilePick label="Choose export" accept=".zip,application/zip" onFile={run} /></div>
      <Said text={said} />
    </Item>
  );
}

function Key() {
  const { tmdbKey } = useStore();
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const submit = async (e: Event) => {
    e.preventDefault();
    const key = text.trim();
    if (!key) return;
    setSaid('Checking the key');
    try {
      await testKey(key);
      if (await setKey(key)) { setText(''); setSaid('Key saved on this phone.'); }
    } catch (error) { setSaid(error instanceof TypeError ? 'TMDB could not be reached. Try again when you are online.' : words(error)); }
  };
  return (
    <Item title="Posters and credits" now={tmdbKey ? 'Key saved' : 'No key'}>
      {tmdbKey ? (
        <div class="row"><span class="body soft">Your TMDB key is saved on this phone.</span><Confirm ask="Remove key" sure="Remove the key" onYes={() => { setSaid(''); void setKey(''); }} /></div>
      ) : (
        <form class="stack" onSubmit={submit}>
          <p class="body soft">Paste a free key from <Outside href="https://www.themoviedb.org/settings/api">TMDB</Outside>. It stays on this phone and is left out of backups.</p>
          <input class="field body" type="password" aria-label="TMDB key" autocomplete="off" value={text} onInput={(e) => setText(e.currentTarget.value)} />
          <div class="row"><button class="btn label" disabled={!text.trim()}>Save key</button></div>
        </form>
      )}
      <Said text={said} />
      <Outside href="https://www.themoviedb.org/"><img class="tmdb" src={tmdbLogo} alt="TMDB" /></Outside>
      <p class="caption soft">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </Item>
  );
}

function BackUp({ last }: { last: string | null }) {
  const [said, setSaid] = useState('');
  const run = async () => {
    const now = new Date().toISOString();
    const text = JSON.stringify(makeBackup({ ...state.library, lastBackup: now }, now));
    const file = new File([text], `ebert-backup-${today()}.json`, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      }
      await edit((l) => { l.lastBackup = now; });
      setSaid('');
    } catch (error) {
      setSaid((error as Error).name === 'AbortError' ? '' : 'The backup could not be shared. Nothing was changed.');
    }
  };
  return (
    <Item title="Back up" now={last ? day(last) : 'Never'}>
      <p class="body soft">Saves your notes, history and watchlist as one file.</p>
      <div class="row"><button class="btn label" onClick={run}>Back up</button></div>
      <Said text={said} />
    </Item>
  );
}

function Restore() {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [said, setSaid] = useState('');
  const choose = async (file: File) => {
    setBackup(null);
    try { setBackup(readBackup(await file.text())); setSaid(''); } catch (error) { setSaid(words(error)); }
  };
  const run = async () => {
    const done = await setLibrary(backup!.library);
    setBackup(null);
    setSaid(done ? 'Restored.' : '');
  };
  return (
    <Item title="Restore">
      {backup ? (
        <>
          <p class="body">This replaces the notes, history and watchlist on this phone with the backup from {day(backup.savedAt)}.</p>
          <div class="row"><button class="btn label" onClick={run}>Replace with backup</button><button class="btn quiet label" onClick={() => setBackup(null)}>Cancel</button></div>
        </>
      ) : <div class="row"><FilePick label="Choose backup" accept=".json,application/json" onFile={choose} /></div>}
      <Said text={said} />
    </Item>
  );
}
