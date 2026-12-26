import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { drawDebate, drawLineage, drawNotes, drawPerson, drawPillar, drawReading, drawSliders, drawTheme, drawWeave, GROUND, lengthsOf, mix, PERSON, SHEET, twistOf, WEAVE_END, WEAVE_ROWS } from './art.ts';
import tmdbLogo from './assets/tmdb.svg';
import { readExport } from './export.ts';
import { fitted, onSheet } from './guide.tsx';
import { makeBackup, mergeExport, readBackup, tonight, wordsOf, type Backup, type Film } from './library.ts';
import { PILLARS, pillarName, type Pack, type Pillar } from './pack.ts';
import { piecesOf, voicesIn } from './pages.tsx';
import { Confirm, day, Outside, ribbonsOf, tint, today, Top, useLook, useOpenTop, useScene } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { send } from './send.ts';
import { edit, forgetMember, setLibrary, setMotion, state, useStore } from './store.ts';

const words = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

function FilePick({ label, full, accept, onFile }: { label: string; full?: boolean; accept: string; onFile: (file: File) => void }) {
  return (
    <label class={full ? 'btn primary label wide pick' : 'btn label wide pick'}>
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

/** The page of settings, or one of the pages under it. They have the colours of tonight's film. */
export function SettingsPage({ page }: { page: string }) {
  useOpenTop();
  const { library } = useStore(), pictured = usePictured(), look = useLook(tonight(library) ?? pictured), name = NAMES[page] ?? 'Settings', inside = page in NAMES;
  const word = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => fitted(() => (word.current ? [word.current] : []), 0.313), []);
  return (
    <>
      <div class="manual" style={tint(look)}>
        <header class="pinned">
          <Picture draw={(g, w, _h, t) => { onSheet(g, w); drawSliders(g, t, look.colours); }} />
          <h1><span ref={word} {...(inside && { 'data-here': '' })}>{name}</span></h1>
        </header>
        {page === 'pictures' ? <Pictures /> : page === 'letterboxd' ? <Letterboxd /> : page === 'backup' ? <Keep /> : <Settings />}
      </div>
      {inside && <div class="manual-top" style={tint(look)}><Top back="Settings" /></div>}
    </>
  );
}
const NAMES: Record<string, string> = { pictures: 'Pictures', letterboxd: 'Letterboxd', backup: 'Backup' };

function Settings() {
  const { motion, library } = useStore(), on = motion ?? moving();
  const says: Record<string, string> = {
    pictures: 'What each of them means',
    letterboxd: library.lastImport ? `Brought in on ${day(library.lastImport)}` : 'Bring in your films',
    backup: library.lastBackup ? `Last done ${day(library.lastBackup)}` : 'Not done yet',
  };
  return (
    <>
      <div class="setting">
        <button class={on ? 'btn primary label wide' : 'btn label wide'} role="switch" aria-checked={on} onClick={() => setMotion(!moving())}>Animations</button>
        <p class="caption soft">{on ? 'Every picture moves, softly.' : `Every picture holds still${motion === null ? ', because your phone is set to reduce motion' : ''}.`}</p>
      </div>
      <nav class="ways-on" aria-label="More settings">
        {Object.entries(NAMES).map(([id, name]) => <a key={id} href={`#/settings/${id}`}><span class="big"><span data-part={id}>{name}</span></span><span class="caption soft">{says[id]}</span></a>)}
      </nav>
      <footer class="setting">
        <Outside href="https://www.themoviedb.org/"><img class="tmdb" src={tmdbLogo} alt="TMDB" /></Outside>
        <p class="caption soft">Posters and film details come from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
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
  { pillar: 'acting', says: 'The genre shapes the line. Drama flows, crime and thrillers turn sharp, comedy bounces.', from: 'Genres, from TMDB' },
  { pillar: 'staging', says: 'The set is traced from the light and dark parts of the poster. The name of the page stands inside it.', from: 'The poster, from TMDB' },
  { pillar: 'camera', says: 'Each frame has the film’s real shape. The strip slides on as often as the film cuts, on average. With no published count, it glides. The name of the page stands inside one of the frames.', from: 'Published frame shapes and shot counts' },
  { pillar: 'sound', says: 'The words people use for the music choose the movement. Buzzing trembles, clashing drifts out of step, building swells, quiet barely stirs. At least two people must agree, or the genre decides. If we know how much music there is, only that share moves.', from: 'The people quoted in the pack, or genres from TMDB' },
];

function Pictures() {
  const film = usePictured();
  return film ? <Guide film={film} pack={state.packs.get(film.id)!} /> : <p class="idea">This page needs a pack. Open Ebert once while you are online.</p>;
}

function Guide({ film, pack }: { film: Film; pack: Pack }) {
  const { library } = useStore();
  const scene = useScene(film, pack), ribbons = ribbonsOf(pack, scene);
  // Two pillars of the film's own weave, with an open bead among them if it has one.
  const from = Math.min(3, Math.max(1, PILLARS.findIndex((_, i) => ribbons.some((r) => r.beads[i] === 'waiting'))));
  return (
    <>
    <p class="idea">They are drawn from facts, never from an opinion.</p>
    <p class="setting prose">These are for {film.title}. All of them move gently, within the same limits.</p>
    <div class="guide" style={tint(useLook(film))}>
      <section>
        <Picture class="small ends" draw={(g, w, h, t) => {
          const scale = 0.72;
          g.scale(scale, scale); g.translate(0, h / scale / 2 - (WEAVE_ROWS[from] + WEAVE_ROWS[from + 1]) / 2);
          drawWeave(g, w / scale / 2 + 62, WEAVE_END, t, ribbons, 0);
        }} />
        <div><h2 class="title">The weave</h2><p class="body">Each ribbon is a theme. A bead means someone ties that theme to that part of the film. An open bead waits until you have seen it. A wider ribbon means more people raise it.</p><p class="caption hot">The people quoted in the pack</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawTheme(g, scene, scene.colours[0], GROUND, 4, twistOf(film.title, pack.themes[0].name, 0), t); }} />
        <div><h2 class="title">A theme</h2><p class="body">One thread for each person who raises it, from three to nine. The theme’s own name sets how they weave, so each one runs differently and is always the same.</p><p class="caption hot">The people quoted in the pack</p></div>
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
        <div><h2 class="title">Lineage</h2><p class="body">One line for each film around this one, oldest from the left, in the colour of its poster. The line in front is this film. These are the films its makers named, the director’s own, and those on your phone by the same crew. A bead is full once you have seen the film.</p><p class="caption hot">Credits from TMDB, and what the makers said</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawReading(g, piecesOf(pack, scene).map((p) => ({ minutes: p.leaves, colour: p.colour })), t); }} />
        <div><h2 class="title">Reading</h2><p class="body">An open book, with one leaf for every minute there is to read. Each piece is a block of leaves, and its colour is the kind of piece it is. Below it each piece has a bead: touch it once for later, and again when you have read it.</p><p class="caption hot">The reading list in the pack</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { g.scale(w / SHEET.width, h / SHEET.height); drawNotes(g, scene, wordsOf(library, film.id).map((n) => lengthsOf(n.text)), t); }} />
        <div><h2 class="title">Notes</h2><p class="body">One slab for each word you wrote about the film, as long as the word is, over again until the picture is full. Bare lines wait for your first note.</p><p class="caption hot">Your own notes, which stay on this phone</p></div>
      </section>
      <section>
        <Picture class="small" draw={(g, w, h, t) => { const k = Math.max(w / PERSON.width, h / PERSON.foot); g.scale(k, k); g.translate((w / k - PERSON.width) / 2, 0); drawPerson(g, 'behind', { work: 'directing', colours: scene.colours, face: null, gone: 1, up: 0 }, t); }} />
        <div><h2 class="title">The people</h2><p class="body">Touch a name to see their other films. The picture is that of the work TMDB says they are known for. A director has arches, in words if they also wrote at least half of the films they directed, and an editor has strips of cut film. Its colours come from up to eight of their films.</p><p class="caption hot">Credits, photos, and posters from TMDB</p></div>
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
  const [said, setSaid] = useState('');
  const run = async (file: File) => {
    setSaid('Reading the export');
    try {
      const data = readExport(new Uint8Array(await file.arrayBuffer()));
      setSaid((await setLibrary(mergeExport(state.library, data, today()))) ? 'Imported.' : '');
    } catch (error) { setSaid(words(error)); }
  };
  return (
    <>
      <p class="idea">What you have watched, and what you want to.</p>
      <div class="setting">
        <p class="prose">Letterboxd gives you both in one zip file. Download it <Outside href="https://letterboxd.com/settings/data/">from its settings</Outside>, then choose it here. It is read on this phone and sent nowhere.</p>
        <FilePick full label="Choose export" accept=".zip,application/zip" onFile={run} />
        <Said text={said || (last ? `Last done ${day(last)}` : '')} />
      </div>
      {member && <div class="setting"><p class="prose">Your pack requests show your Letterboxd name, {member}.</p><div class="row"><Confirm ask="Stop showing it" sure="Remove my name" onYes={() => forgetMember()} /></div></div>}
    </>
  );
}

function Keep() {
  const { library: { lastBackup: last } } = useStore();
  const [backup, setBackup] = useState<Backup | null>(null);
  const [said, setSaid] = useState('');
  const save = async () => {
    const now = new Date().toISOString();
    const text = JSON.stringify(makeBackup({ ...state.library, lastBackup: now }, now));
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
    const done = await setLibrary(backup!.library);
    setBackup(null);
    setSaid(done ? 'Restored.' : '');
  };
  return (
    <>
      <p class="idea">Everything you keep here, in one file.</p>
      {backup ? (
        <div class="setting">
          <p class="prose">This replaces the notes, history, and watchlist on this phone with the backup from {day(backup.savedAt)}.</p>
          <button class="btn primary label wide" onClick={restore}>Replace</button>
          <button class="btn quiet label" onClick={() => setBackup(null)}>Cancel</button>
        </div>
      ) : (
        <div class="setting">
          <p class="prose">Your notes, history, and watchlist are only on this phone. A backup keeps them if you lose the phone or remove the app.</p>
          <button class="btn primary label wide" onClick={save}>Back up</button>
          <p class="caption soft">{last ? `Last done ${day(last)}` : 'Not done yet'}</p>
          <FilePick label="Restore" accept=".json,application/json" onFile={choose} />
          <p class="caption soft">Replaces what is on this phone. You are asked first.</p>
          <Said text={said} />
        </div>
      )}
    </>
  );
}
