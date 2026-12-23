export interface MusicEvent {
  step: number;
  freqs: number[];
  dur: number;
  vel: number;
}

export interface MusicTrack {
  title: string;
  composer: string;
  stepSec: number;
  lengthSteps: number;
  repeats: number;
  events: MusicEvent[];
}

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteFreq(name: string): number {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) {
    console.warn(`Bad note ${name}`);
    return 0;
  }
  const midi = 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseVoice(src: string, vel: number, out: MusicEvent[]): number {
  let cursor = 0;
  for (const raw of src.split(/\s+/)) {
    const tok = raw.trim();
    if (!tok || tok === '|') continue;
    const [body, mult] = tok.split('*');
    const dur = mult ? Number(mult) : 1;
    if (body !== 'R') {
      const freqs = body.split('+').map(noteFreq).filter((f) => f > 0);
      if (freqs.length) out.push({ step: cursor, freqs, dur, vel });
    }
    cursor += dur;
  }
  return cursor;
}

function makeTrack(title: string, composer: string, stepSec: number, voices: [string, number][]): MusicTrack {
  const events: MusicEvent[] = [];
  let lengthSteps = 0;
  for (const [src, vel] of voices) {
    lengthSteps = Math.max(lengthSteps, parseVoice(src, vel, events));
  }
  events.sort((a, b) => a.step - b.step);
  const repeats = Math.max(1, Math.round(75 / (lengthSteps * stepSec)));
  return { title, composer, stepSec, lengthSteps, repeats, events };
}

const rep = (s: string, n: number): string => Array(n).fill(s).join(' ');

const furElise = makeTrack('Für Elise', 'Beethoven', 0.19, [
  ['E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3 C4 E4 A4 | B4*3 E4 G#4 B4 | C5*3 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3 C4 E4 A4 | B4*3 E4 C5 B4 | A4*3 B4 C5 D5 | E5*3 G4 F5 E5 | D5*3 F4 E5 D5 | C5*3 E4 D5 C5 | B4*3 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3 C4 E4 A4 | B4*3 E4 C5 B4 | A4*6', 1.0],
  ['R*2 | R*6 | A2 E3 A3 R*3 | E2 E3 G#3 R*3 | A2 E3 A3 R*3 | R*6 | A2 E3 A3 R*3 | E2 E3 G#3 R*3 | A2 E3 A3 R*3 | C3 G3 C4 R*3 | G2 G3 B3 R*3 | A2 E3 A3 R*3 | E2 E3 E4 R*3 | R*6 | A2 E3 A3 R*3 | E2 E3 G#3 R*3 | A2 E3 A3 R*3', 0.7],
]);

const canon = makeTrack('Canon in D', 'Pachelbel', 0.36, [
  ['R*32 | F#5*4 E5*4 D5*4 C#5*4 B4*4 A4*4 B4*4 C#5*4 | D5*4 C#5*4 B4*4 A4*4 G4*4 F#4*4 G4*4 E4*4 | D4*2 F#4*2 A4*2 G4*2 F#4*2 D4*2 F#4*2 E4*2 D4*2 B3*2 D4*2 A4*2 G4*2 B4*2 A4*2 G4*2 | F#5+D5*4 E5+C#5*4 D5+B4*4 C#5+A4*4 B4+G4*4 A4+F#4*4 B4+G4*4 C#5+A4*4', 0.95],
  [rep('D3+A3*4 A2+E3*4 B2+F#3*4 F#2+C#3*4 G2+D3*4 D3+A3*4 G2+D3*4 A2+E3*4', 5), 0.65],
]);

const gymnopedie = makeTrack('Gymnopédie No.1', 'Satie', 0.8, [
  ['R*12 | R R F#5 | A5 G5 F#5 | C#5 B4 C#5 | D5 A4*2 | F#4*12 | R R F#5 | A5 G5 F#5 | C#5 B4 C#5 | D5 A4*2 | C#5*3 | F#5*3 | E5*6', 0.9],
  [rep('G2 B3+D4+F#4*2 D2 A3+C#4+F#4*2', 10), 0.6],
]);

const arpC = 'G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4';
const moonlight = makeTrack('Moonlight Sonata', 'Beethoven', 0.32, [
  [`${arpC} | ${arpC} | A3 C#4 E4 A3 C#4 E4 A3 D4 F#4 A3 D4 F#4 | G#3 C4 F#4 G#3 C#4 E4 G#3 C#4 D#4 F#3 C4 D#4 | ${arpC} | ${arpC}`, 0.55],
  ['C#2+C#3*12 | B1+B2*12 | A1+A2*6 F#1+F#2*6 | G#1+G#2*12 | C#2+C#3*12 | C#2+C#3*12', 0.7],
  ['R*48 | R*9 G#4*2 G#4 | G#4*12', 1.0],
]);

export const PIANO_TRACKS: MusicTrack[] = [furElise, canon, gymnopedie, moonlight];
