import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { drawDebate, drawLineage, drawNotes, drawPerson, drawPillar, drawReading, drawTheme, drawWeave, GROUND, lengthsOf, mix, PERSON, SHEET, twistOf, WEAVE_END, WEAVE_ROWS } from './art.ts';
import tmdbLogo from './assets/tmdb.svg';
import { readExport } from './export.ts';
import { makeBackup, mergeExport, readBackup, tonight, wordsOf, type Backup, type Film } from './library.ts';
import { PILLARS, pillarName, type Pack, type Pillar } from './pack.ts';
import { piecesOf, voicesIn } from './pages.tsx';
import { Confirm, day, Outside, ribbonsOf, Switch, tint, today, Top, useLook, useScene } from './parts.tsx';
import { moving, Picture } from './picture.tsx';
import { send } from './send.ts';
import { edit, forgetMember, setLibrary, setMotion, state, useStore } from './store.ts';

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

/** One setting. Opening one closes the others. */
function Item({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <details class="fold" name="settings">
      <summary class="heading">{title}</summary>
      <div class="stack loose">{children}</div>
    </details>
  );
}
const Said = ({ text }: { text: string }) => <p class="body soft" role="status">{text}</p>;

export function Settings() {
  const { motion } = useStore();
  const film = usePictured();
  return (
    <div class="plain films" style={tint(useLook(film))}>
      <h1 class="display">Settings</h1>
      <div class="settings">
        <section>
          <Switch label="Animations" on={motion ?? moving()} onFlip={() => setMotion(!moving())} />
          {film && <Sample film={film} />}
          <p class="caption soft">Off keeps every picture, holding still. It starts off if your phone is set to reduce motion.</p>
        </section>
        <a class="line heading" href="#/pictures">How to read the pictures</a>
        <Letterboxd />
        <Details />
        <Keep />
      </div>
    </div>
  );
}

/** The film the explanations are drawn from: tonight's if it has a pack, otherwise the first that does. */
function usePictured(): Film | undefined {
  const { library, packs } = useStore();
  const film = tonight(library);
  return film && packs.has(film.id) ? film : library.films.find((f) => packs.has(f.id));
}

function Sample({ film }: { film: Film }) {
  const scene = useScene(film, state.packs.get(film.id)!);
  return <Picture class="sample" draw={(g, w, _, t) => { g.scale(w / SHEET.width, w / SHEET.width); g.translate(0, -165); drawPillar('sound', g, scene, t); }} />;
}

const MEANING: { pillar: Pillar; says: string; from: string }[] = [
  { pillar: 'story', says: 'One fold for every 20 minutes of film.', from: 'Running time, from the pack' },
  { pillar: 'acting', says: 'The genre shapes the line. Drama flows, crime and thrillers turn sharp, comedy bounces.', from: 'Genres, from TMDB' },
  { pillar: 'staging', says: 'The set is traced from the light and dark parts of the poster. The name of the page stands inside it.', from: 'The poster, from TMDB' },
  { pillar: 'camera', says: 'Each frame has the film’s real shape. The strip slides on as often as the film cuts, on average. With no published count, it glides. The name of the page stands inside one of the frames.', from: 'Published frame shapes and shot counts' },
  { pillar: 'sound', says: 'The words people use for the music choose the movement. Buzzing trembles, clashing drifts out of step, building swells, quiet barely stirs. At least two people must agree, or the genre decides. If we know how much music there is, only that share moves.', from: 'The people quoted in the pack, or genres from TMDB' },
];

export function Pictures() {
  const film = usePictured();
  return film ? <Guide film={film} pack={state.packs.get(film.id)!} /> : <p class="body soft">This page needs a pack. Open Ebert once while you are online.</p>;
}

function Guide({ film, pack }: { film: Film; pack: Pack }) {
  const { library } = useStore();
  const scene = useScene(film, pack), ribbons = ribbonsOf(pack, scene);
  // Two pillars of the film's own weave, with an open bead among them if it has one.
  const from = Math.min(3, Math.max(1, PILLARS.findIndex((_, i) => ribbons.some((r) => r.beads[i] === 'waiting'))));
  return (
    <div class="plain guide" style={tint(useLook(film))}>
      <Top back="Settings" />
      <h1 class="display">How to read the pictures</h1>
      <p class="body soft">They are drawn from facts about each film, never from our opinion of it. They all move gently, within the same limits, and you can turn that off in Settings. These are for {film.title}.</p>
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
  );
}

function Letterboxd() {
  const { library, member } = useStore();
  return (
    <Item title="Letterboxd">
      <Import last={library.lastImport} />
      {member && <div class="stack"><p class="body soft">Your pack requests show your Letterboxd name, {member}.</p><div class="row"><Confirm ask="Stop showing it" sure="Remove my name" onYes={() => forgetMember()} /></div></div>}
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
    <div class="stack">
      <p class="body soft">Brings in your watchlist and what you have watched.{last && ` Last done ${day(last)}.`} Download the zip from <Outside href="https://letterboxd.com/settings/data/">Letterboxd</Outside>, then choose it here.</p>
      <div class="row"><FilePick label="Choose export" accept=".zip,application/zip" onFile={run} /></div>
      <Said text={said} />
    </div>
  );
}

function Details() {
  return (
    <Item title="Posters and film details">
      <p class="body soft">These come from TMDB. Your phone keeps a copy of each one it has shown, so they work offline.</p>
      <Outside href="https://www.themoviedb.org/"><img class="tmdb" src={tmdbLogo} alt="TMDB" /></Outside>
      <p class="caption soft">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </Item>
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
    <Item title="Back up and restore">
      {backup ? (
        <>
          <p class="body">This replaces the notes, history and watchlist on this phone with the backup from {day(backup.savedAt)}.</p>
          <div class="row"><button class="btn label" onClick={restore}>Replace</button><button class="btn quiet label" onClick={() => setBackup(null)}>Cancel</button></div>
        </>
      ) : (
        <>
          <p class="body soft">Saves your notes, history and watchlist as one file.{last && ` Last done ${day(last)}.`}</p>
          <div class="row"><button class="btn label" onClick={save}>Back up</button><FilePick label="Restore" accept=".json,application/json" onFile={choose} /></div>
        </>
      )}
      <Said text={said} />
    </Item>
  );
}
