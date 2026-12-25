// The two sounds in the Guide. Made here, never recorded. They start only from a touch, and stop by themselves.
let context: AudioContext | undefined, out: GainNode | undefined, playing: OscillatorNode[] = [], ringing = 0, ending = 0;

export function hush() {
  clearInterval(ringing); clearTimeout(ending);
  if (context && out) { const at = context.currentTime; out.gain.setTargetAtTime(0, at, 0.15); for (const o of playing) o.stop(at + 1); }
  out = undefined; playing = [];
}

const TUNE = [784, 988, 1175, 988, 880, 1047, 1319, 1047];
/** Plays a music box or a low note. `over` is called when it has ended by itself. */
export function sound(kind: 'box' | 'low', over: () => void) {
  hush();
  const c = (context ??= new AudioContext()), all = (out = c.createGain());
  void c.resume();
  all.gain.value = 0; all.connect(c.destination);
  all.gain.setTargetAtTime(kind === 'box' ? 0.16 : 0.3, c.currentTime, kind === 'box' ? 0.05 : 1.6);
  if (kind === 'box') {
    const note = (pitch: number, long: number, loud: number) => {
      const o = c.createOscillator(), g = c.createGain(), at = c.currentTime;
      o.frequency.value = pitch; g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.001, at + long);
      o.connect(g).connect(all); o.start(at); o.stop(at + long);
    };
    let i = 0;
    const ring = () => { const pitch = TUNE[i++ % TUNE.length]; note(pitch, 1.5, 0.8); note(pitch * 3, 0.4, 0.12); };
    ring();
    ringing = window.setInterval(ring, 420);
  } else {
    const low = c.createBiquadFilter();
    low.type = 'lowpass'; low.frequency.value = 260; low.connect(all);
    playing = [55, 55.7, 82.1].map((pitch) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = pitch; o.connect(low); o.start(); return o; });
  }
  ending = window.setTimeout(() => { hush(); over(); }, 13000);
}
