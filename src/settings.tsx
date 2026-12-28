import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawDebate, drawLineage, drawNotes, drawPerson, drawPillar, drawReading, drawSliders, drawTheme, drawWeave, GROUND, lengthsOf, mix, PERSON, SHEET, twistOf, WEAVE_END, WEAVE_ROWS } from './art.ts';
import tmdbLogo from './assets/tmdb.svg';
import { chooseAgain } from './details.ts';
import { memberName } from './feed.ts';
import { fitted, onSheet } from './guide.tsx';
import { choices, takeChoices } from './chosen.ts';
import { isBehind, makeBackup, mergeExport, readBackup, tonight, wordsOf, type Backup, type Film, type Library } from './library.ts';
import { PILLARS, pillarName, type Pack, type Pillar } from './pack.ts';
import { piecesOf, voicesIn } from './pages.tsx';
import { Confirm, day, Outside, ribbonsOf, today, Top, useOpenTop, useScene } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { COOL, PALE, WARM } from './scene.ts';
import { send } from './send.ts';
import { TOUR } from './tour.tsx';
import { edit, follow, forgetMember, keep, setLibrary, setMotion, state, useStore } from './store.ts';

const words = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

function FilePick({ label, accept, onFile }: { label: string; accept: string; onFile: (file: File) => void }) {
  return (
    <label class="btn label wide pick">
      {label}
      <input type="file" accept={accept} onChange={(e) => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = '';
        if (file) onFile(file);
      }} />
    </label>
  );
}

const Said = ({ text }: { text: string }) => <p class="caption soft" role="status">{text}</p>;

/** The page of settings, or one of the pages under it. Like the Guide they belong to no film, and have the Guide's colours. */
export function SettingsPage({ page }: { page: string }) {
  useOpenTop();
  const name = NAMES[page] ?? 'Settings', inside = page in NAMES;
  const word = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => fitted(() => (word.current ? [word.current] : []), 0.313), []);
  return (
    <>
      <div class="manual fits">
        <header class="pinned">
          <Picture draw={(g, w, _h, t) => { onSheet(g, w); drawSliders(g, t, [WARM, PALE, COOL]); }} />
          <h1><span ref={word} {...(inside && { 'data-here': '' })}>{name}</span></h1>
        </header>
        {page === 'pictures' ? <Pictures /> : page === 'letterboxd' ? <Letterboxd /> : page === 'backup' ? <Keep /> : <Settings />}
      </div>
      {inside && <div class="manual-top"><Top /></div>}
    </>
  );
}
const NAMES: Record<string, string> = { pictures: 'Pictures', letterboxd: 'Letterboxd', backup: 'Backup' };

/** The state of the backup, on one line: the year is only said when it is not this one. */
const lastBackup = (library: Library) => {
  if (!library.lastBackup) return 'Not done yet';
  const at = new Date(library.lastBackup), when = at.getFullYear() === new Date().getFullYear() ? at.toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) : day(library.lastBackup);
  return `${isBehind(library) ? 'Changes since' : 'Last done'} ${when}`;
};

function Settings() {
  const { motion, library, member } = useStore(), on = motion ?? moving();
  const says: Record<string, string> = {
    letterboxd: member ? `Following ${member}` : library.lastImport ? `Brought in on ${day(library.lastImport)}` : 'Bring in your films',
    backup: lastBackup(library),
  };
  return (
    <>
      <div class="setting">
        <button class={on ? 'btn primary label wide' : 'btn label wide'} role="switch" aria-checked={on} onClick={() => setMotion(!moving())}>Animations</button>
      </div>
      <nav class="ways-on" aria-label="More settings">
        <a href={TOUR}><span class="big">Tour</span></a>
        {Object.entries(NAMES).map(([id, name]) => <a key={id} href={`#/settings/${id}`}><span class="big"><span data-part={id}>{name}</span></span>{says[id] && <span class="caption soft">{says[id]}</span>}</a>)}
      </nav>
      <footer class="setting made-with">
        <Outside href="https://www.themoviedb.org/"><img class="tmdb" src={tmdbLogo} alt="TMDB" /></Outside>
        <p class="caption soft">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </footer>
    </>
  );
}

/** The film the explanations are drawn from: tonight's if it has a pack, otherwise the first that does. */
function usePictured(): Film | undefined {
  const { library, packs } = useStore();
  const film = tonight(library);
  return film && packs.has(film.id) ? film : library.films.find((f) => packs.has(f.id));
}

const MEANING: { pillar: Pillar; says: string; from: string }[] = [
  { pillar: 'story', says: 'One fold for every 20 minutes of film.', from: 'Running time, from the pack' },
  { pillar: 'acting', says: 'The words people use for the acting lay the rings: still ones hardly move, deadpan has straight sides, wild bursts.', from: 'The people quoted in the pack, or genres from TMDB' },
  { pillar: 'staging', says: 'A set, traced from the light and dark parts of the poster.', from: 'The poster, from TMDB' },
  { pillar: 'camera', says: 'Frames in the film’s real shape. They move on as often as the film cuts, on average.', from: 'Published frame shapes and shot counts' },
  { pillar: 'sound', says: 'The words people use for the sound choose the movement: a pulse beats, strings ring, voices chatter, quiet barely stirs.', from: 'The people quoted in the pack, or genres from TMDB' },
];

function Pictures() {
  const film = usePictured();
  return film ? <Guide film={film} pack={state.packs.get(film.id)!} /> : <p class="idea">Open Ebert once while online.</p>;
}

function Guide({ film, pack }: { film: Film; pack: Pack }) {
  const { library } = useStore();
  // The facts are the film's. The colours are the app's own, like those of the picture above.
  const colours = [WARM, PALE, COOL], scene = { ...useScene(film, pack), colours, dim: PALE, rest: [WARM, COOL] }, ribbons = ribbonsOf(pack, scene);
  // Two pillars of the film's own weave, with an open bead among them if it has one.
  const from = Math.min(3, Math.max(1, PILLARS.findIndex((_, i) => ribbons.some((r) => r.beads[i] === 'waiting'))));
  return (
    <>
    <div class="guide">
      <section>
        <Picture class="small ends" draw={(g, w, h, t) => {
          const scale = 0.72;
          g.scale(scale, scale); g.translate(0, h / scale / 2 - (WEAVE_ROWS[from] + WEAVE_ROWS[from + 1]) / 2);
          drawWeave(g, w / scale / 2 + 62, WEAVE_END, t, ribbons, 0);
        }} />
        <div><h2 class="title">The weave</h2><p class="body">Each ribbon is a theme, wider when more people raise it. A bead ties it to a part of the film. An open one waits until you have seen it.</p><p class="caption hot">The people quoted in the pack</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawTheme(g, scene, scene.colours[0], GROUND, 4, twistOf(film.title, pack.themes[0].name, 0), t); }} />
        <div><h2 class="title">A theme</h2><p class="body">One thread for each person who raises it.</p><p class="caption hot">The people quoted in the pack</p></div>
      </section>
      {MEANING.map(({ pillar, says, from }) => (
        <section key={pillar}>
          <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawPillar(pillar, g, scene, t); }} />
          <div><h2 class="title">{pillarName(pillar)}</h2><p class="body">{says}</p><p class="caption hot">{from}</p></div>
        </section>
      ))}
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawDebate(g, scene, voicesIn(pack), t); }} />
        <div><h2 class="title">Debate</h2><p class="body">One wave for each answer people give to the questions they differ on.</p><p class="caption hot">The people quoted in the pack</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawLineage(g, [...scene.colours, ...scene.colours].map((c, i) => mix(c, GROUND, i < 3 ? 1 : 0.6)), 1, 39, 1, t); }} />
        <div><h2 class="title">Lineage</h2><p class="body">One line for each film around this one, oldest from the left, in the colour of its poster. The line in front is this film.</p><p class="caption hot">Credits from TMDB, and what the makers said</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawReading(g, piecesOf(pack, scene).map((p) => ({ minutes: p.leaves, colour: p.colour })), t); }} />
        <div><h2 class="title">Reading</h2><p class="body">A book, with one leaf for every minute there is to read. The colour is the kind of piece.</p><p class="caption hot">The reading list in the pack</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawNotes(g, scene, wordsOf(library, film.id).map((n) => lengthsOf(n.text)), t); }} />
        <div><h2 class="title">Notes</h2><p class="body">One slab for each word you wrote, as long as the word is.</p><p class="caption hot">Your own notes, which stay on this phone</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { const k = Math.max(w / PERSON.width, h / PERSON.foot); g.scale(k, k); g.translate((w / k - PERSON.width) / 2, 0); drawPerson(g, 'behind', { work: 'directing', colours: scene.colours, face: null, gone: 1, up: 0 }, t); }} />
        <div><h2 class="title">The people</h2><p class="body">The work they are known for: arches for a director, strips of cut film for an editor. The colours come from their films.</p><p class="caption hot">Credits, photos, and posters from TMDB</p></div>
      </section>
      <section>
        <div class="swatches" aria-hidden="true">{scene.colours.map((c) => <span key={c} style={{ background: c }} />)}</div>
        <div><h2 class="title">Colours</h2><p class="body">The strongest colours in the poster.</p><p class="caption hot">The poster, from TMDB</p></div>
      </section>
    </div>
    </>
  );
}

function Letterboxd() {
  const { library: { lastImport: last }, member } = useStore();
  const [said, setSaid] = useState(''), [name, setName] = useState(''), [heard, setHeard] = useState('');
  const start = async (e: Event) => {
    e.preventDefault();
    const member = memberName(name);
    if (!member) return setHeard('Type your username, as it is on your Letterboxd profile.');
    setHeard('Reading your diary');
    try { await follow(member); setHeard(''); setName(''); } catch (error) { setHeard(error instanceof TypeError ? 'Your diary could not be reached. Try again when you are online.' : words(error)); }
  };
  const run = async (file: File) => {
    setSaid('Reading the export');
    try {
      const { readExport } = await import('./export.ts'); // only here, and with a library of its own
      const data = readExport(new Uint8Array(await file.arrayBuffer()));
      setSaid((await setLibrary((library) => mergeExport(library, data, today()))) ? 'Imported.' : '');
    } catch (error) { setSaid(words(error)); }
  };
  return (
    <>
      <p class="idea">Your diary comes in here.</p>
      <div class="setting">
        {!member && (
          <form onSubmit={start}>
            <div class="typed">
              <input class="field" aria-label="Letterboxd username" placeholder="Your username" autocomplete="off" autocapitalize="none" spellcheck={false} enterkeyhint="go" value={name} onInput={(e) => setName(e.currentTarget.value)} />
              <button class="end" aria-label="Follow" disabled={!name.trim()} />
            </div>
            <Said text={heard} />
          </form>
        )}
        <FilePick label="Choose export" accept=".zip,application/zip" onFile={run} />
        <p class="caption soft">Everything from before, out of <Outside href="https://letterboxd.com/settings/data/">your Letterboxd data</Outside></p>
        <Said text={said || (last ? `Last done ${day(last)}` : '')} />
        {member && <><Confirm wide ask="Stop following" sure="Yes, stop" onYes={() => forgetMember()} /><p class="caption soft">Pack requests are public, and show this name</p></>}
      </div>
    </>
  );
}

function Keep() {
  const { library, choosing } = useStore();
  const [posters, setPosters] = useState('');
  const [backup, setBackup] = useState<Backup | null>(null);
  const [said, setSaid] = useState('');
  const save = async () => {
    const now = new Date().toISOString();
    const text = JSON.stringify(makeBackup({ ...state.library, lastBackup: now }, now, choices()));
    try {
      if (await send(text, `ebert-backup-${today()}.json`, 'application/json')) await edit((l) => { l.lastBackup = now; });
      setSaid('');
    } catch { setSaid('The backup could not be shared. Nothing was changed.'); }
  };
  const choose = async (file: File) => {
    setBackup(null);
    try { setBackup(readBackup(await file.text())); setSaid(''); } catch (error) { setSaid(words(error)); }
  };
  const restore = async () => {
    takeChoices(backup!.posters);
    void keep({ choices: choices() });
    try { setSaid((await setLibrary(() => backup!.library)) ? 'Restored.' : ''); } catch { setSaid('This backup is damaged, so nothing was restored.'); }
    setBackup(null);
  };
  return (
    <>
      <p class="idea">{backup ? 'Use this backup?' : 'All you keep, in one file.'}</p>
      {backup && <p class="caption soft">From {day(backup.savedAt)}. It replaces what is on this phone.</p>}
      {backup ? (
        <div class="setting">
          <button class="btn primary label wide" onClick={restore}>Replace</button>
          <button class="btn quiet label" onClick={() => setBackup(null)}>Cancel</button>
        </div>
      ) : (
        <div class="setting">
          <button class="btn primary label wide" onClick={save}>Back up</button>
          <p class="caption soft">{lastBackup(library)}</p>
          <FilePick label="Restore" accept=".json,application/json" onFile={choose} />
          <Said text={said} />
          <button class={choosing ? 'btn primary label wide' : 'btn label wide'} aria-busy={!!choosing} onClick={() => { setPosters(''); void chooseAgain().then((all) => setPosters(all ? 'All chosen again' : 'Not all could be reached'), () => setPosters('Try again later')); }}>New posters</button>
          <p class="caption soft" role="status">{choosing ? `Choosing ${Math.min(choosing.done + 1, choosing.all)} of ${choosing.all}` : posters || 'Chooses every poster again'}</p>
        </div>
      )}
    </>
  );
}
