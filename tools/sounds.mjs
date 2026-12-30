// Builds games/<game>-sounds.js from public-domain (CC0) recordings on freesound.org. Needs ffmpeg and, the first time, the internet.
// Run it only to change a sound: node tools/sounds.mjs
// Every number below is a Freesound sound: freesound.org/s/<number>. Only use ones marked Creative Commons 0.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SR = 44100, PAD = .1, DIR = join(tmpdir(), 'cc0-sounds');
mkdirSync(DIR, { recursive: true });
const USER = { 9508: 26137, 46938: 529006, 53403: 400592, 60004: 71257, 95735: 638338, 118608: 1269383, 127197: 162543, 130568: 2024417, 150479: 1883289, 160493: 341440, 162125: 2580695, 173272: 3229933, 182112: 3371145, 187136: 2524193, 218460: 3344538, 221091: 1282865, 242113: 3207172, 244513: 2756077, 264376: 1654262, 275159: 4745081, 321604: 2331702, 326868: 4077311, 331874: 5829171, 334169: 5859881, 346689: 2104797, 353416: 1149179, 364531: 3908740, 365132: 3279490, 370203: 4682356, 59564: 571436, 380616: 6872809, 389590: 6512973, 390462: 1325505, 397434: 4019029, 398032: 7586736, 401542: 2331641, 403002: 84709, 417994: 7482766, 426307: 8522109, 442773: 71257, 447910: 9159316, 449811: 7894615, 459561: 7818039, 471095: 9856191, 481647: 9580304, 486140: 7543744, 503277: 2247456, 510917: 11157357, 512438: 5062004, 517744: 9996727, 522920: 3248005, 547414: 7593167, 553728: 4905159, 564230: 10435241, 571096: 97550, 581594: 5487341, 588277: 6461270, 842513: 14031674, 322448: 4946822, 536055: 10486071, 438434: 2524442, 59245: 91975, 475483: 7009965, 437111: 2524442, 416840: 8247784, 688040: 5794212, 540790: 11537497, 61847: 142047, 383240: 6512973, 458572: 9571654, 82379: 605154, 151231: 140737, 342541: 6148875, 211246: 1506161, 197179: 127497, 445965: 9159316, 629513: 11298046, 393059: 6231982 }; // sound: uploader, both needed for the file's address
async function fetchAll() {
  for (const [id, user] of Object.entries(USER)) {
    if (existsSync(join(DIR, id + '.mp3'))) continue;
    const r = await fetch(`https://cdn.freesound.org/previews/${id / 1000 | 0}/${id}_${user}-hq.mp3`); if (!r.ok) throw new Error(`${id}: ${r.status}`);
    writeFileSync(join(DIR, id + '.mp3'), Buffer.from(await r.arrayBuffer()));
  }
}

// one-shots: [sound, start, length, low cut in Hz]. loops: { loop: [sound, start, length, low cut], fade } where fade 0 means the cut is already in time
const CROWDS = [397434, 346689, 160493, 264376, 365132, 438434];
const cheer = [[397434, 1.5, 4.6], [346689, 4.5, 4.8]], clap = [[160493, 5, 5.5]], ooh = [[264376, .1, 1.9], [365132, 2.6, 1.8]];
const thud = [[486140, 0, .5]], boom = [[486140, 0, 1.7]], wood = [[218460, 0, .3], [53403, 0, .3]], tick = [[547414, .12, .3]];
const whoosh = [[60004, .03, .35], [389590, .03, .27], [127197, 0, .45]], chime = [[842513, 0, 1]], away = [[173272, .5, .8]];
const GAMES = {
  boxing: {
    crowd: { loop: [130568, 2, 14], fade: 2 }, beat: { loop: [162125, 0, 8], fade: 0 }, bell: [[571096, 1.66, 3]],
    punch: [[390462, .01, .4], [244513, 0, .35], [380616, .14, .45], [517744, .45, .45]], body: [[503277, .33, .45], [503277, 1.92, .45], [503277, 3.47, .45], [503277, 5.1, .45]],
    ko: [[564230, .44, .7], [95735, .66, .5]], fall: [[417994, .3, 1], [187136, .34, .6]], boom, whoosh, thud, wood, tick, cheer, clap, ooh, chime, away,
  },
  colosseum: {
    crowd: { loop: [130568, 4, 13], fade: 2 }, beat: { loop: [459561, 0, 17.4545], fade: 0 },
    sword: [[471095, .97, 1], [275159, 0, .6], [334169, .02, .48], [364531, 0, .9], [326868, 0, .8]], shield: [[182112, .64, .6], [182112, 1.41, .45], [588277, 14.02, .6], [370203, 0, .6]],
    draw: [[581594, .38, 1.2]], fall: [[417994, .3, 1], [187136, .34, .6]], boom, whoosh, thud, tick, cheer, clap, ooh, chime, away,
  },
  turtles: {
    sea: { loop: [59564, 3, 18], fade: 3 }, beat: { loop: [449811, 3.02, 12], fade: 0 },
    crack: [[150479, .03, .3], [426307, 2.96, .4], [426307, .58, .4], [118608, 10.08, .4]], pop: [[401542, .06, .12], [447910, 0, .2], [221091, 0, .1]], bloop: [[242113, .12, .35], [242113, 1.09, .35], [242113, 4.2, .4]],
    gull: [[510917, 3.4, 1.4, 500], [510917, 5.75, 2, 500], [353416, .95, 1.6, 500]], pinch: [[321604, 0, .6]], splash: [[9508, .15, 1.2], [398032, .15, 1]], dive: [[442773, 0, 1.8]],
    thud, wood, tick, cheer, clap, chime, away,
  },
  flies: {
    swarm: { loop: [553728, 22, 9], fade: 1.5 }, birds: { loop: [512438, 2, 14, 900], fade: 1.5 }, beat: { loop: [331874, 0, 13.7143], fade: 0 },
    smack: [[522920, 1, .45], [522920, 2, .45], [522920, 4, .45], [522920, 6, .45], [522920, 9.02, .45]], buzz: [[481647, .8, 1.3, 90], [46938, 15, 1.1, 90]], dizzy: [[403002, .05, 1]],
    whoosh, snap: wood, thud, tick, cheer, clap, chime, away,
  },
  bulls: {
    crowd: { loop: [130568, 2, 14], fade: 2 }, hooves: { loop: [322448, 0, 2.995], fade: 0 }, beat: { loop: [536055, 0, 10.9714], fade: 0 },
    snort: [[475483, 0, 1.1], [437111, 2.1, 1.1], [437111, 6.1, 1.2]], moo: [[59245, .22, 1.4]], ole: [[438434, 0, 1.6]], yelp: [[416840, 0, 1], [688040, 0, 1], [688040, 1.45, 1], [688040, 4.2, 1]],
    snip: [[445965, 1.28, .32], [445965, 1.62, .32], [629513, .54, .4], [393059, .3, .38]], bonk: [[458572, 0, .5]], boing: [[540790, 0, 1], [61847, 0, .6], [383240, 0, .5]], paper: [[82379, .03, .4], [151231, .08, .5], [342541, .05, .6], [211246, .5, .5], [197179, 1.3, .6]],
    whoosh, thud, tick, cheer, clap, chime, away,
  },
};

await fetchAll();
const cache = {}, samples = (id, cut = 30) => cache[id + '/' + cut] ??= (b => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)))(execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-t', '40', '-i', join(DIR, id + '.mp3'), '-ac', '1', '-ar', SR, '-af', `highpass=f=${cut}`, '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }));
const mp3 = (d, rate) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', SR, '-ac', '1', '-i', '-', '-b:a', rate, '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], { input: Buffer.from(d.buffer), maxBuffer: 1 << 26 }).toString('base64');
const loudest = d => { let m = 1e-9; const w = SR * .05 | 0; for (let k = 0; k < d.length; k += w >> 1) { let s = 0; for (let j = k; j < Math.min(d.length, k + w); j++) s += d[j] * d[j]; m = Math.max(m, Math.sqrt(s / w)) } return m };
const soft = v => Math.abs(v) < .7 ? v : Math.sign(v) * (.7 + .28 * Math.tanh((Math.abs(v) - .7) / .28)); // round off peaks instead of clipping them
function shot([n, at, len, cut]) {
  const d = samples(n, cut).slice(at * SR | 0, (at + len) * SR | 0), g = Math.min(.25 / loudest(d), 1.4 / d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)), crowd = CROWDS.includes(n), out = crowd ? SR * 1.1 : Math.min(SR * .25, d.length * .4), rise = crowd ? SR * .12 : 60; // crowds swell and fade
  return mp3(d.map((v, i) => soft(v * g) * Math.min(1, i / rise, (d.length - i) / out)), '80k');
}
function loop([n, at, len, cut], fade) {
  const s = samples(n, cut), a = at * SR | 0, L = Math.round(len * SR), f = fade * SR | 0, d = new Float32Array(L);
  for (let i = 0; i < L; i++) d[i] = i < f ? (s[a + i] || 0) * Math.sin(i / f * Math.PI / 2) + (s[a + L + i] || 0) * Math.cos(i / f * Math.PI / 2) : s[a + i] || 0;
  let q = 0; for (const v of d) q += v * v; const g = Math.min(.12 / Math.sqrt(q / L), 1.4 / d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)), p = PAD * SR | 0, o = new Float32Array(L + 2 * p);
  for (let i = 0; i < o.length; i++) o[i] = soft(d[(i - p + L) % L] * g); // a little extra at both ends hides the gap mp3 adds
  return mp3(o, '64k');
}
for (const [game, set] of Object.entries(GAMES)) {
  const out = {}; for (const [k, v] of Object.entries(set)) out[k] = v.loop ? { loop: v.loop[2], data: [loop(v.loop, v.fade)] } : { data: v.map(shot) };
  const js = `// Made by tools/sounds.mjs. Public-domain (CC0) recordings from freesound.org, listed in that file.\nwindow.SOUNDS=${JSON.stringify(out)};\n`;
  writeFileSync(new URL(`../games/${game}-sounds.js`, import.meta.url), js); console.log(game, (js.length / 1024 | 0) + ' KB');
}
