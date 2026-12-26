// A link to a film that is not on this phone.
import { useEffect } from 'preact/hooks';
import { drawCurtain, foldsOf, UNKNOWN } from './art.ts';
import { lookFor } from './home.tsx';
import { nameIn } from './library.ts';
import { Unfolding } from './pages.tsx';
import { tint, Top } from './parts.tsx';
import { go } from './way.ts';

const GREY = foldsOf([UNKNOWN.colours]);
const nothing = () => {};

/** Films opens with the name from the link already in its search. Without a name the curtain is closed. */
export function Missing({ id }: { id: string }) {
  const name = nameIn(id);
  useEffect(() => { if (name) { lookFor(name); go('films'); } }, [name]);
  if (name) return null;
  return (
    <div style={tint(UNKNOWN)}>
      <Unfolding name="Not here" idea="This film is not on your phone." draw={(g, _w, _h, t) => drawCurtain(g, 390, 330, t, GREY, 0)} near={nothing}>
        <div><a class="btn wide label" href="#/films" onClick={() => lookFor('')}>Find it</a></div>
      </Unfolding>
      <Top back="Films" />
    </div>
  );
}
