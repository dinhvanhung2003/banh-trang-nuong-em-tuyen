export type MusicGroup = 'classic' | 'xmas';

export interface MusicEvent {
  step: number;
  freqs: number[];
  dur: number;
  vel: number;
}

export interface MusicTrack {
  title: string;
  composer: string;
  group: MusicGroup;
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

function makeTrack(
  title: string,
  composer: string,
  group: MusicGroup,
  stepSec: number,
  voices: [string, number][],
): MusicTrack {
  const events: MusicEvent[] = [];
  const lens: number[] = [];
  for (const [src, vel] of voices) {
    lens.push(parseVoice(src, vel, events));
  }
  if (lens.some((l) => l !== lens[0])) {
    console.warn(`Voice length mismatch ${title}: ${lens.join(',')}`);
  }
  const lengthSteps = Math.max(...lens);
  events.sort((a, b) => a.step - b.step);
  const repeats = Math.max(1, Math.round(75 / (lengthSteps * stepSec)));
  return { title, composer, group, stepSec, lengthSteps, repeats, events };
}

const rep = (s: string, n: number): string => Array(n).fill(s).join(' ');

const furElise = makeTrack('Für Elise', 'Beethoven', 'classic', 0.19, [
  ['E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3 C4 E4 A4 | B4*3 E4 G#4 B4 | C5*3 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3 C4 E4 A4 | B4*3 E4 C5 B4 | A4*3 B4 C5 D5 | E5*3 G4 F5 E5 | D5*3 F4 E5 D5 | C5*3 E4 D5 C5 | B4*3 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4*3 C4 E4 A4 | B4*3 E4 C5 B4 | A4*6', 1.0],
  ['R*2 | R*6 | A2 E3 A3 R*3 | E2 E3 G#3 R*3 | A2 E3 A3 R*3 | R*6 | A2 E3 A3 R*3 | E2 E3 G#3 R*3 | A2 E3 A3 R*3 | C3 G3 C4 R*3 | G2 G3 B3 R*3 | A2 E3 A3 R*3 | E2 E3 E4 R*3 | R*6 | A2 E3 A3 R*3 | E2 E3 G#3 R*3 | A2 E3 A3 R*3', 0.7],
]);

const canon = makeTrack('Canon in D', 'Pachelbel', 'classic', 0.36, [
  ['R*32 | F#5*4 E5*4 D5*4 C#5*4 B4*4 A4*4 B4*4 C#5*4 | D5*4 C#5*4 B4*4 A4*4 G4*4 F#4*4 G4*4 E4*4 | D4*2 F#4*2 A4*2 G4*2 F#4*2 D4*2 F#4*2 E4*2 D4*2 B3*2 D4*2 A4*2 G4*2 B4*2 A4*2 G4*2 | F#5+D5*4 E5+C#5*4 D5+B4*4 C#5+A4*4 B4+G4*4 A4+F#4*4 B4+G4*4 C#5+A4*4', 0.95],
  [rep('D3+A3*4 A2+E3*4 B2+F#3*4 F#2+C#3*4 G2+D3*4 D3+A3*4 G2+D3*4 A2+E3*4', 5), 0.65],
]);

const gymnopedie = makeTrack('Gymnopédie No.1', 'Satie', 'classic', 0.8, [
  ['R*12 | R R F#5 | A5 G5 F#5 | C#5 B4 C#5 | D5 A4*2 | F#4*12 | R R F#5 | A5 G5 F#5 | C#5 B4 C#5 | D5 A4*2 | C#5*3 | F#5*3 | E5*6', 0.9],
  [rep('G2 B3+D4+F#4*2 D2 A3+C#4+F#4*2', 10), 0.6],
]);

const arpC = 'G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4';
const moonlight = makeTrack('Moonlight Sonata', 'Beethoven', 'classic', 0.32, [
  [`${arpC} | ${arpC} | A3 C#4 E4 A3 C#4 E4 A3 D4 F#4 A3 D4 F#4 | G#3 C4 F#4 G#3 C#4 E4 G#3 C#4 D#4 F#3 C4 D#4 | ${arpC} | ${arpC}`, 0.55],
  ['C#2+C#3*12 | B1+B2*12 | A1+A2*6 F#1+F#2*6 | G#1+G#2*12 | C#2+C#3*12 | C#2+C#3*12', 0.7],
  ['R*48 | R*9 G#4*2 G#4 | G#4*12', 1.0],
]);

const bG = 'G2*2 B3+D4*2 D3*2 B3+D4*2';
const bC = 'C3*2 E3+G3*2 G2*2 E3+G3*2';
const bA7 = 'A2*2 C#3+G3*2 E2*2 C#3+G3*2';
const bD7 = 'D3*2 F#3+C4*2 A2*2 F#3+C4*2';
const bD = 'D3*2 F#3+A3*2 A2*2 F#3+A3*2';
const bCD = 'C3*2 E3+G3*2 D3*2 F#3+A3*2';
const bDG = 'D3*2 F#3+A3*2 G2*2 B3+D4*2';
const bGA = 'G2*2 B3+D4*2 A2*2 C#3+G3*2';

const jbA = 'B4*2 B4*2 B4*4 | B4*2 B4*2 B4*4 | B4*2 D5*2 G4*3 A4 | B4*8';
const jingleBells = makeTrack('Jingle Bells', 'J. Pierpont', 'xmas', 0.2, [
  [`${jbA} | C5*2 C5*2 C5*3 C5 | C5*2 B4*2 B4*2 B4 B4 | B4*2 A4*2 A4*2 B4*2 | A4*4 D5*4 | ${jbA} | C5*2 C5*2 C5*3 C5 | C5*2 B4*2 B4*2 B4 B4 | D5*2 D5*2 C5*2 A4*2 | G4*8`, 0.95],
  [[bG, bG, bG, bG, bC, bG, bA7, bD7, bG, bG, bG, bG, bC, bG, bD7, bG].join(' | '), 0.55],
]);

const s3C = 'C3*2 E3+G3*2 E3+G3*2';
const s3G7 = 'G2*2 F3+B3*2 F3+B3*2';
const s3F = 'F2*2 A3+C4*2 A3+C4*2';
const silentNight = makeTrack('Silent Night', 'F. Gruber', 'xmas', 0.3, [
  ['G4*3 A4 G4*2 | E4*6 | G4*3 A4 G4*2 | E4*6 | D5*4 D5*2 | B4*6 | C5*4 C5*2 | G4*6 | A4*4 A4*2 | C5*3 B4 A4*2 | G4*3 A4 G4*2 | E4*6 | A4*4 A4*2 | C5*3 B4 A4*2 | G4*3 A4 G4*2 | E4*6 | D5*4 D5*2 | F5*3 D5 B4*2 | C5*6 | E5*6 | C5*3 G4 E4*2 | G4*3 F4 D4*2 | C4*12', 0.9],
  [[s3C, s3C, s3C, s3C, s3G7, s3G7, s3C, s3C, s3F, s3F, s3C, s3C, s3F, s3F, s3C, s3C, s3G7, s3G7, s3C, s3C, s3C, s3G7, s3C, s3C].join(' | '), 0.5],
]);

const w3G = 'G2*2 B3+D4*2 B3+D4*2';
const w3C = 'C3*2 E3+G3*2 E3+G3*2';
const w3A7 = 'A2*2 C#3+G3*2 C#3+G3*2';
const w3D = 'D3*2 F#3+A3*2 F#3+A3*2';
const w3B7 = 'B2*2 D#3+A3*2 D#3+A3*2';
const w3Em = 'E3*2 G3+B3*2 G3+B3*2';
const w3CD = 'C3+G3*2 D3+A3*2 F#3+C4*2';
const weWish = makeTrack('We Wish You a Merry Christmas', 'Dân ca Anh', 'xmas', 0.22, [
  ['D4*2 | G4*2 G4 A4 G4 F#4 | E4*2 C4*2 E4*2 | A4*2 A4 B4 A4 G4 | F#4*2 D4*2 D4*2 | B4*2 B4 C5 B4 A4 | G4*2 E4*2 D4 D4 | E4*2 A4*2 F#4*2 | G4*4 D4*2 | G4*2 G4*2 G4*2 | F#4*4 F#4*2 | G4*2 F#4*2 E4*2 | D4*4 A4*2 | B4*2 A4*2 G4*2 | D5*2 D4*2 D4 D4 | E4*2 A4*2 F#4*2 | G4*6', 0.95],
  ['R*2 | ' + [w3G, w3C, w3A7, w3D, w3B7, w3Em, w3CD, w3G, w3G, w3D, w3Em, w3D, w3G, w3Em, w3CD, w3G].join(' | '), 0.55],
]);

const dL1 = 'D5*3 C5 B4*2 A4*2 | G4*2 A4*2 B4*2 G4*2 | A4 B4 C5 A4 B4*3 A4 | G4*2 F#4*2 G4*4';
const deckHalls = makeTrack('Deck the Halls', 'Dân ca xứ Wales', 'xmas', 0.2, [
  [`${dL1} | ${dL1} | A4*3 B4 C5*2 A4*2 | B4*3 C5 D5*2 A4*2 | B4 C#5 D5*2 E5 F#5 G5*2 | F#5*2 E5*2 D5*4 | D5*3 C5 B4*2 A4*2 | G4*2 A4*2 B4*2 G4*2 | E5 E5 E5 E5 D5*3 C5 | B4*2 A4*2 G4*4`, 0.95],
  [[bG, bG, bCD, bDG, bG, bG, bCD, bDG, bD, bD, bGA, bD, bG, bG, bCD, bDG].join(' | '), 0.55],
]);

export const PIANO_TRACKS: MusicTrack[] = [furElise, canon, gymnopedie, moonlight, jingleBells, silentNight, weWish, deckHalls];
