// Which of a film's posters to use. A poster stays unless something is wrong with it, by the rules in docs/RULES.md.

/** Posters chosen by hand, by their names at TMDB. One of these is used wherever a film has it. */
const CHOSEN = new Set([
  '5Ulsu9bkvaAd2us1gUzDd9oNwkz.jpg', '6yfUrKuLTY9ekWxpmkhFeADLrlD.jpg', '82LbtI1uPNiVEgpALcHvchQxOAY.jpg',
  '8JSCh4eBOQMZRQIjeuJfVX10lBc.jpg', '8lQOvLNZrge8w1ovSATDmMEUBpZ.jpg', '9KkCXMiAXHqVoeEk1K08epNaoXH.jpg',
  '9VeqoKEMhiuvOL3XtNHgSnSTIKR.jpg', 'RlnnmH8G6qbUanCxbRK2ht5rqK.jpg', 'evraoQG0l9URU1dKPXTtjMzPOPo.jpg',
  'gEFE36jmr1FCNv0mUX8EUVws073.jpg', 'hQBGGoecYccQP6NHpUxyIapBQQz.jpg', 'jc6xkhDb5eCNawP0MrfcE5mLJw1.jpg',
  'k1XTh35FY3O5g4p8ER4BYCx05yx.jpg', 'nl1SAmCwaOCCI6TLZp6yu9dzqBq.jpg', 'nprODlgWtWhoqpypAvbUhQTXhP6.jpg',
  'qFKs6A4PGKMz6ESswQaSjUlamly.jpg', 'rEo860V07AXZGUJByxe3wA8hf9J.jpg', 'rPDxoZlizVEk3jyLYu7nJBOVZuS.jpg',
  'rrMsbSukzMhe9ik5oLGO9gvaaVB.jpg', 't2Wj3qvHUCLFqe2HZIfGvMOmWDy.jpg', 'ubgZ6CiNzKpW77jV8B1FosUY9aR.jpg',
  'wwDbalOYCUuwPt1nd3TONja9KGz.jpg', 'zu4OYtNVI78evEWtAI3VSi9ash0.jpg',
]);

/** A picture as rows of red, green, blue and alpha, as a canvas gives it. */
export interface Pixels { data: ArrayLike<number>; width: number; height: number }

const bright = (d: ArrayLike<number>, k: number) => 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];

/** Whether a poster shows almost nothing above the fade, or is nearly white where the title begins. `small` is 60 by 90. */
export function isPoor({ data, width }: Pixels): boolean {
  const at = (x: number, y: number) => bright(data, (y * width + x) * 4) / 255;
  let change = 0, white = 0;
  for (let y = 6; y < 58; y++) for (let x = 3; x < 57; x++) change += Math.abs(at(x, y) - at(x + 1, y)) + Math.abs(at(x, y) - at(x, y + 1));
  for (let y = 50; y < 72; y++) for (let x = 0; x < 60; x++) if (at(x, y) > 0.72) white++;
  return change / (52 * 54) < 0.055 || white / (22 * 60) > 0.7;
}

/** Whether two posters are the same picture, with or without its lettering. Both are 60 by 90. */
export function isTwin(a: Pixels, b: Pixels): boolean {
  let n = 0, ma = 0, mb = 0, aa = 0, bb = 0, ab = 0;
  for (let k = 0; k < 60 * 90 * 4; k += 4) { const p = bright(a.data, k), q = bright(b.data, k); n++; ma += p; mb += q; aa += p * p; bb += q * q; ab += p * q; }
  return (ab / n - (ma / n) * (mb / n)) / Math.sqrt((aa / n - (ma / n) ** 2) * (bb / n - (mb / n) ** 2) || 1) > 0.85;
}

interface Shape { left: number; right: number; top: number; foot: number; tall: number; tone: number }

/**
 * Whether there is lettering above the fade: four or more flat, sharp shapes of one height and tone, side by side on one line.
 * `picture` is 240 by 360. It gives way after each step, so that a phone keeps drawing meanwhile.
 */
export async function hasLetters({ data, width: W, height: H }: Pixels, rest: () => Promise<unknown> = async () => {}): Promise<boolean> {
  const tones = new Float32Array(W * H), seen = new Uint8Array(W * H), line = new Int32Array(W * H);
  const read = [(k: number) => bright(data, k), (k: number) => data[k], (k: number) => data[k + 2]];
  for (const tone of read) {
    for (let k = 0; k < W * H; k++) tones[k] = tone(k * 4);
    for (let level = 40; level <= 220; level += 20) for (const over of [false, true]) {
      if (inRow(shapes(tones, seen, line, W, H, level, over), H)) return true;
      await rest();
    }
  }
  return false;
}

/** Every flat, sharp-edged piece that is brighter, or not brighter, than `level` and could be a letter. */
function shapes(tones: Float32Array, seen: Uint8Array, line: Int32Array, W: number, H: number, level: number, over: boolean): Shape[] {
  const found: Shape[] = [];
  seen.fill(0);
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || tones[start] > level !== over) continue;
    let left = W, right = 0, top = H, foot = 0, size = 0, rim = 0, sharp = 0, sum = 0, squares = 0, end = 1;
    line[0] = start; seen[start] = 1;
    while (end) {
      const p = line[--end], x = p % W, y = (p / W) | 0, v = tones[p];
      size++; sum += v; squares += v * v;
      if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > foot) foot = y;
      for (let side = 0; side < 4; side++) {
        const step = side < 2 ? 1 : W, way = side & 1 ? 1 : -1, place = side < 2 ? x : y, last = side < 2 ? W - 1 : H - 1;
        if (place + way < 0 || place + way > last) continue;
        const next = p + way * step;
        if (tones[next] > level === over) { if (!seen[next]) { seen[next] = 1; line[end++] = next; } continue; }
        const out = place + 2 * way < 0 || place + 2 * way > last ? next : next + way * step, within = place - way < 0 || place - way > last ? p : p - way * step;
        rim++; sharp += Math.abs(tones[out] - tones[within]);
      }
    }
    const wide = right - left + 1, tall = foot - top + 1;
    if (tall < 7 || tall > 70 || wide < 2 || wide > tall * 1.7 || size / (wide * tall) < 0.2 || left < 3 || right > W - 4 || top < 4) continue;
    if (sharp / rim < 70 || Math.sqrt(Math.max(0, squares / size - (sum / size) ** 2)) > 34) continue;
    found.push({ left, right, top, foot, tall, tone: sum / size });
  }
  return found.sort((a, b) => a.left - b.left);
}

function inRow(all: Shape[], H: number): boolean {
  for (const first of all) {
    const row = [first];
    for (const next of all) {
      const last = row.at(-1)!, gap = next.left - last.right;
      if (next.left <= last.left + 1 || gap < -2 || gap > last.tall * 1.1) continue;
      if (Math.abs(next.foot - last.foot) > last.tall * 0.16 || Math.abs(next.tall - last.tall) > last.tall * 0.3 || Math.abs(next.tone - last.tone) > 22) continue;
      row.push(next);
    }
    if (row.length >= 4 && row.reduce((sum, s) => sum + (s.top + s.foot) / 2, 0) / row.length < H * 0.6) return true;
  }
  return false;
}

/** The film's own poster, unless something is `wrong` with it and one of the `others` is better. The same picture without its fault, a `twin`, comes before any other. */
export async function pickPoster(own: string, others: string[], wrong: (poster: string) => Promise<boolean>, twin: (poster: string) => Promise<boolean> = async () => false): Promise<string> {
  const chosen = others.find((poster) => CHOSEN.has(poster.slice(1)));
  if (chosen) return chosen;
  if (!others.length || !(await wrong(own))) return own;
  const alike = await Promise.all(others.map((poster) => twin(poster).catch(() => false)));
  const order = [...others.filter((_, i) => alike[i]), ...others.slice(0, 8).filter((_, i) => !alike[i])];
  for (const poster of order) if (!(await wrong(poster).catch(() => true))) return poster;
  return own;
}
