// Sculpts every character and prop in the turtle game from distance fields and writes games/turtles-models.js.
// Run it only after changing a shape:  node tools/turtle-models.mjs
import { writeFileSync } from 'node:fs';
const { min, max, abs, sqrt, hypot, sin, cos, exp, atan2, PI } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, [a, b, c], [r, s, t]) => { x -= a; y -= b; z -= c; const k = hypot(x / r, y / s, z / t), g = hypot(x / r / r, y / s / s, z / t / t); return g < 1e-9 ? -min(r, s, t) : k * (k - 1) / g; };
const cap = (x, y, z, [a, b, c], [d, e, f], r0, r1 = r0) => { const u = d - a, v = e - b, w = f - c, h = clamp(((x - a) * u + (y - b) * v + (z - c) * w) / (u * u + v * v + w * w)); return hypot(x - a - u * h, y - b - v * h, z - c - w * h) - mix(r0, r1, h); };
const hash = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), h = (p, q, r) => hash(i + p, j + q, k + r); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), a), mix(h(0, 1, 0), h(1, 1, 0), a), b), mix(mix(h(0, 0, 1), h(1, 0, 1), a), mix(h(0, 1, 1), h(1, 1, 1), a), b), c); };
const hex = s => [1, 3, 5].map(i => { const c = parseInt(s.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t))), grey = v => [v, v, v];
// distance to the border between the two nearest seeds, and which seed owns the point
function plates(x, z, seeds) { let a = 1e9, b = 1e9, n = 0; seeds.forEach(([p, q], i) => { const d = hypot(x - p, z - q); if (d < a) { b = a; a = d; n = i; } else if (d < b) b = d; }); return [(b - a) / 2, a, n]; }
const cells = (x, y, z, s) => { x /= s; y /= s; z /= s; const I = Math.floor(x), J = Math.floor(y), K = Math.floor(z); let a = 9, b = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const p = I + i, q = J + j, r = K + k, d = hypot(p + hash(p, q, r) - x, q + hash(q, r, p + 9) - y, r + hash(r, p, q + 5) - z); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };

const WHITE = [1, 1, 1], CREAM = hex('#f6e3b0');
/* ---- turtle: 100 units is about one body length, feet at 0, facing +z ---- */
const SCUTES = [[0, 31], [0, 16], [0, -1], [0, -18], [0, -34], ...[-1, 1].flatMap(s => [[s * 19, 23], [s * 23, 6], [s * 23, -12], [s * 18, -29]])];
const dome = (x, y, z) => ell(x, y, z, [0, 11, -2], [33, 27, 39]);
const rimR = (x, z) => hypot(x / 33, (z + 2) / 39);
function shell(x, y, z) {
  const r = rimR(x, z), [b, c] = plates(x, z, SCUTES), top = sm(.98, .86, r), a = atan2(z + 2, x) / TAU * 24, m = abs(a - Math.round(a));
  let d = dome(x, y, z) - top * (1.5 - 2.9 * exp(-((b / 1.5) ** 2)) - c * .05);
  d = smax(d, 9 - y, 3);
  const rim = ell(x, y, z, [0, 10.5, -2], [37.5, 4.4, 43]) + sm(.95, 1.05, r) * 1.3 * exp(-((m / .07) ** 2));
  return smin(d, rim, 2.4);
}
function shellC(x, y, z) {
  const r = rimR(x, z), [b, c, n] = plates(x, z, SCUTES), a = atan2(z + 2, x) / TAU * 24, m = abs(a - Math.round(a));
  if (r > .97 || y < 13) return grey(mix(1, .42, exp(-((m / .09) ** 2)) * sm(.95, 1.02, r)));
  const [p, q] = SCUTES[n], ray = .5 + .5 * cos(atan2(z - q, x - p) * 9 + n);
  return grey(mix(.2, mix(.92, .55, sm(2, 13, c)) + ray * .16 * sm(3, 9, c), sm(.5, 2.2, b)));
}
const body = (x, y, z) => smin(ell(x, y, z, [0, 10, 0], [30, 8.5, 37]), cap(x, y, z, [0, 9, -34], [0, 6, -48], 4.5, 1.2), 5);
const bodyC = (x, y, z) => { const s = abs(((z + 60) / 14) % 1 - .5) * 2; return blend(CREAM, hex('#c79a55'), y < 9 ? max(sm(.88, 1, s), sm(1.6, .4, abs(x))) * .7 : .35); };
function head(x, y, z) {
  const X = abs(x);
  let d = smin(cap(x, y, z, [0, -2, -10], [0, 4, 9], 8.5, 10), ell(x, y, z, [0, 9, 17], [16.5, 14.5, 17]), 7);
  d = smin(d, ell(x, y, z, [0, 3.6, 29], [10, 7.4, 8.4]), 7); d = smin(d, ell(X, y, z, [9.5, 2.5, 22], [6, 5, 6.5]), 5);
  d = smax(d, -(hypot(X - 13, y - 12, z - 29) - 6.6), 2.5);
  const my = y - (.1 + X * X * .035); d += 1.1 * exp(-((my / .7) ** 2)) * sm(19, 24, z);
  return d + .9 * exp(-(((X - 2.2) ** 2 + (y - 6.4) ** 2) / .7)) * sm(30, 34, z);
}
const headC = (x, y, z) => { const X = abs(x), my = y - (.1 + X * X * .035), c = cells(x + 40, y + 9, z, 8.5);
  let k = mix(1, mix(.42, .72, sm(.05, .22, c)), sm(9, 16, y) * sm(26, 20, z)); k = mix(k, .1, exp(-((my / .75) ** 2)) * sm(20, 24, z)); k = mix(k, .08, exp(-(((X - 2.2) ** 2 + (y - 6.4) ** 2) / .9)) * sm(30, 34, z));
  const blush = exp(-(((X - 12.5) ** 2 + (y - 2.5) ** 2 + (z - 25) ** 2) / 16)); return blend(grey(k), [1, .5, .36], blush * .75); };
const flat = (x, y, z, pts, f) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = smin(d, cap(x, y * f, z, pts[i].slice(0, 3), pts[i + 1].slice(0, 3), pts[i][3], pts[i + 1][3]), 3); return d / sqrt(f); };
const FRONT = [[0, 0, 0, 6.5], [18, 0, 8, 8.5], [34, 0, 2, 7.5], [50, 0, -14, 3.2]], HIND = [[0, 0, 0, 5.5], [11, 0, -7, 7.5], [19, 0, -20, 5.5]];
const front = (x, y, z) => flat(x, y + x * .1, z, FRONT, 2.5), hind = (x, y, z) => flat(x, y + x * .12, z, HIND, 2.2);
const flipC = (x, y, z) => grey(mix(1.1, .5, sm(.08, .24, cells(x, 0, z + 60, 7.5)) * (y + x * .1 > -.6 ? 1 : .25)));
/* ---- eggs ---- */
const egg = (x, y, z) => { const t = 1 - y * .0045; return ell(x / t, y, z / t, [0, 0, 0], [22, 28, 22]) * .93; };
const jag = (x, z) => { const a = (atan2(z, x) / TAU + .5) * 9, i = Math.floor(a), f = a - i; return 3 + (f < .5 ? f : 1 - f) * 2 * (6 + 5 * hash(i, 3, 1)) - 4; };
const cup = (x, y, z) => max(abs(egg(x, y, z) + 1.5) - 1.5, y - jag(x, z)), lid = (x, y, z) => max(abs(egg(x, y, z) + 1.5) - 1.5, jag(x, z) - y);
const eggC = (x, y, z) => egg(x, y, z) < -1.5 ? hex('#ffd9c0') : blend(hex('#fff6e2'), hex('#c9a27a'), sm(.72, .8, noise(x * .28 + 9, y * .28, z * .28)) * .8);
/* ---- beach locals ---- */
const LEGS = [-1, 0, 1];
function crab(x, y, z) { const X = abs(x); let d = smin(ell(x, y, z, [0, 17, 0], [25, 12, 17]), ell(x, y, z, [0, 13, 2], [20, 9, 15]), 4);
  for (const l of LEGS) { d = smin(d, cap(X, y, z, [19, 13, l * 8], [34, 20, l * 13], 3.4, 2.8), 3); d = smin(d, cap(X, y, z, [34, 20, l * 13], [42, 1, l * 19], 2.8, 1), 1.5); }
  d = smin(d, cap(X, y, z, [7.5, 24, 11], [8.5, 35, 13], 2), 2); d = min(d, hypot(X - 8.5, y - 38, z - 13.5) - 5.4);
  return d + .8 * exp(-(((y - 14.5 - X * X * .03) / .7) ** 2)) * sm(12, 15, z) * sm(9, 7, X); }
const crabC = (x, y, z) => { const X = abs(x), e = hypot(X - 8.5, y - 38, z - 13.5); if (e < 6 && y > 33) return hypot(X - 8.2, y - 38.4, z - 18.7) < 3.1 ? [.01, .01, .015] : WHITE;
  if (abs(y - 14.5 - X * X * .03) < .9 && z > 12 && X < 8.5) return hex('#5a1408'); return blend(hex('#ff6a3c'), y < 11 ? hex('#ffc08a') : hex('#d8371f'), y < 11 ? .8 : sm(.55, .7, noise(x * .3 + 7, y * .3, z * .3)) * .7); };
function claw(x, y, z) { // shoulder at 0, reaching along +x then up
  let d = cap(x, y, z, [0, 0, 0], [13, 5, 6], 3.2, 3.8); let p = ell(x, y, z, [19, 17, 9], [10, 13, 6.5]); p = smax(p, -max(abs(x - 19.5) - max(0, (y - 16) * .32), 14 - y), 1.5); return smin(d, p, 3); }
const clawC = (x, y) => blend(hex('#ff6a3c'), hex('#ffe0c0'), sm(20, 29, y));
const fan = (x, y, z) => { const X = abs(x); return min(crab(x, y, z), claw(X - 21, y - 18, z - 8)); };
const fanC = (x, y, z) => { const X = abs(x); return claw(X - 21, y - 18, z - 8) < crab(x, y, z) ? clawC(X, y - 18) : crabC(x, y, z); };
function gull(x, y, z) { const X = abs(x); let d = ell(x, y, z, [0, 0, 0], [13, 12, 27]); d = smin(d, ell(x, y, z, [0, 13, 24], [10, 10, 11]), 9); d = smin(d, flat(x, y - 2, z, [[0, 0, -20, 9], [0, 0, -42, 11]], 3.4), 5);
  d = min(d, cap(x, y, z, [0, 11.5, 33], [0, 9.5, 46], 3.6, 1.8)); d = min(d, cap(X, y, z, [5, -9, -4], [6, -20, -2], 1.6)); return min(d, hypot(X - 7.6, y - 16, z - 29.5) - 2.3); }
const gullC = (x, y, z) => { const X = abs(x); if (hypot(X - 7.6, y - 16, z - 29.5) < 2.7) return [.01, .01, .02]; if (cap(x, y, z, [0, 11.5, 33], [0, 9.5, 46], 3.6, 1.8) < .4 || y < -11.8) return hex(z > 42 ? '#d43d1c' : '#ffa62b'); return z < -40 ? hex('#30343c') : blend(WHITE, hex('#9fb0c0'), sm(3, 8, y) * sm(14, 4, z)); };
const wing = (x, y, z) => flat(x, y, z, [[0, 0, 0, 10], [30, 0, 5, 10], [56, 0, -5, 6], [78, 0, -20, 2]], 4);
const wingC = (x, y) => x > 60 ? hex('#262a33') : y > 0 ? hex('#a7b7c6') : WHITE;
/* ---- shells, stars, rocks, driftwood, flower ---- */
const five = (x, z) => { const a = atan2(z, x), s = TAU / 5, b = a - Math.round(a / s) * s, r = hypot(x, z); return [r * cos(b), r * sin(b)]; };
const star = (x, y, z) => { const [a, b] = five(x, z); return cap(a, y * 1.25 - 5, b, [0, 0, 0], [24, -2, 0], 8, 2.6) + .5 * noise(x * .8, 3, z * .8); };
const starC = (x, y, z) => { const [a, b] = five(x, z); return blend(hex('#ff8a4a'), hex('#ffe2b0'), sm(1.5, .4, abs(b)) * sm(.2, .6, sin(a * 1.7)) + (y < 2 ? .5 : 0)); };
const scal = (x, y, z) => { const a = atan2(x, z + 16), r = hypot(x, z + 16); return max(ell(x, y, z, [0, 0, 0], [20, 9, 18]) + cos(a * 16) * .75 * sm(6, 20, r), -y); };
const scalC = (x, y, z) => { const r = hypot(x, z + 16); return blend(hex('#ffe9dc'), hex('#f08a7c'), .5 + .5 * sin(r * .55)); };
const rock = (x, y, z) => ell(x, y, z, [0, 10, 0], [36, 27, 29]) + (noise(x * .06 + 5, y * .06, z * .06) - .5) * 20 + (noise(x * .17, y * .17 + 4, z * .17) - .5) * 5;
const rockC = (x, y, z) => blend(hex('#8b8177'), hex('#5f6d4d'), sm(.45, .7, noise(x * .1, y * .1, z * .1)) * sm(8, 24, y));
const log = (x, y, z) => { const w = sin(x * .03) * 5; return min(cap(x, y, z + w, [-88, 8, 0], [88, 10, 0], 11, 7.5), cap(x, y, z + w, [28, 9, 0], [46, 34, 9], 5, 2.6)) + (noise(x * .05, y * .4, z * .4) - .5) * 3.4; };
const logC = (x, y, z) => blend(hex('#cdb296'), hex('#7a5b41'), noise(x * .04, y * .5 + 3, z * .5));
const flower = (x, y, z) => { const [a, b] = five(x, z); return min(ell(a, y - a * a * .035, b, [8, 0, 0], [8.5, 1.5, 6]), cap(x, y, z, [0, 0, 0], [0, 9, 3], 1.7, 1.2)); };
const flowerC = (x, y, z) => hypot(x, z) < 4 && y > 1.8 ? hex('#ffd23f') : blend(hex('#c2145a'), hex('#ff5f94'), sm(2, 9, hypot(x, z)));

/* ---- surface nets: one vertex per cell the surface passes through, then slide it onto the surface ---- */
function sculpt(f, colour, [x0, y0, z0, x1, y1, z1], h) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, D = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const id = new Int32Array(D.length).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0, s = [0, 0, 0];
    for (let a = 0; a < 3; a++) for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { const p = [0, 0, 0]; p[(a + 1) % 3] = u; p[(a + 2) % 3] = v; const A = D[at(i + p[0], j + p[1], k + p[2])]; const q = p.slice(); q[a] = 1; const B = D[at(i + q[0], j + q[1], k + q[2])]; if (A < 0 !== B < 0) { p[a] = A / (A - B); s = s.map((w, m) => w + p[m]); n++; } }
    if (n) { id[at(i, j, k)] = P.length; P.push([x0 + (i + s[0] / n) * h, y0 + (j + s[1] / n) * h, z0 + (k + s[2] / n) * h]); } }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const A = D[at(i, j, k)] < 0;
    for (let a = 0; a < 3; a++) { const s = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], q = s[a], B = D[at(i + q[0], j + q[1], k + q[2])] < 0; if (A === B) continue; const u = s[(a + 1) % 3], v = s[(a + 2) % 3], g = (m, n) => id[at(i - u[0] * m - v[0] * n, j - u[1] * m - v[1] * n, k - u[2] * m - v[2] * n)], c = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (!A) c.reverse(); I.push(c[0], c[1], c[2], c[0], c[2], c[3]); } }
  const grad = (x, y, z, e) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; return [g.map(v => v / l), l / 2 / e]; };
  const N = [], C = [], O = [];
  for (const p of P) { for (let r = 0; r < 3; r++) { const [g, l] = grad(...p, h * .2), d = clamp(f(...p) / max(l, .3), -h * .4, h * .4); for (let m = 0; m < 3; m++) p[m] -= g[m] * d; }
    const [n] = grad(...p, h * .3); N.push(n); C.push(colour(...p)); let o = 0; for (const s of [2, 5, 9]) o += max(0, s - f(p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s)) / s; O.push(clamp(1 - o * .42, .2, 1)); }
  if (P.length > 65535) throw new Error('too many points');
  const b = (A, a) => Buffer.from(new A(a).buffer).toString('base64');
  return { v: b(Int16Array, P.flat().map(v => Math.round(clamp(v, -109, 109) * 300))), n: b(Int8Array, N.flat().map(v => Math.round(v * 127))), c: b(Uint8Array, C.flat().map(v => Math.round(clamp(v) * 255))), a: b(Uint8Array, O.map(v => Math.round(v * 255))), i: b(Uint16Array, I), count: P.length };
}
const out = {}, add = (n, f, c, box, ...hs) => hs.forEach((h, i) => { const m = sculpt(f, c, box, h); console.log((hs.length > 1 ? ['hi.', 'lo.'][i] : '') + n, m.count); delete m.count; out[(hs.length > 1 ? ['hi.', 'lo.'][i] : '') + n] = m; });
add('shell', shell, shellC, [-41, 3, -48, 41, 43, 44], 1.7, 4);
add('body', body, bodyC, [-33, -1, -52, 33, 21, 40], 2.4, 5);
add('head', head, headC, [-20, -14, -22, 20, 27, 41], 1.35, 3.4);
add('front', front, flipC, [-9, -12, -20, 56, 7, 20], 1.4, 3);
add('hind', hind, flipC, [-8, -9, -29, 28, 6, 9], 1.7, 3.2);
add('egg', egg, eggC, [-26, -31, -26, 26, 31, 26], 2.2, 5);
add('cup', cup, eggC, [-26, -31, -26, 26, 14, 26], 2.3, 4);
add('lid', lid, eggC, [-26, -5, -26, 26, 31, 26], 2.3, 4);
add('crab', crab, crabC, [-47, -3, -24, 47, 46, 24], 2.1);
add('claw', claw, clawC, [-6, -6, -6, 32, 33, 18], 1.5);
add('fan', fan, fanC, [-56, -3, -24, 56, 53, 28], 3.4);
add('gull', gull, gullC, [-16, -24, -56, 16, 26, 50], 1.6);
add('wing', wing, wingC, [-12, -5, -26, 83, 5, 18], 2);
add('star', star, starC, [-30, -5, -30, 30, 14, 30], 2);
add('scallop', scal, scalC, [-23, -2, -21, 23, 12, 21], 2.1);
add('rock', rock, rockC, [-52, -30, -46, 52, 52, 46], 4.5);
add('log', log, logC, [-104, -8, -24, 104, 42, 24], 3.2);
add('flower', flower, flowerC, [-18, -4, -18, 18, 14, 18], 1.3);
const js = '// Sculpted turtles, eggs and beach animals, generated by tools/turtle-models.mjs. hi = close-ups, lo = big races.\nwindow.TURTLES={' + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '};\n';
writeFileSync(new URL('../games/turtles-models.js', import.meta.url), js); console.log((js.length / 1e6).toFixed(2) + ' MB');
