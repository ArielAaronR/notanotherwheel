// Sculpts every character and prop in the fly game from distance fields and writes games/flies-models.js.
// Run it only after changing a shape:  node tools/fly-models.mjs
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

const WHITE = [1, 1, 1];
const flat = (x, y, z, pts, f) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = smin(d, cap(x, y * f, z, pts[i].slice(0, 3), pts[i + 1].slice(0, 3), pts[i][3], pts[i + 1][3]), 3); return d / sqrt(f); };
const line = (x, y, z, pts, k = 2) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = smin(d, cap(x, y, z, pts[i].slice(0, 3), pts[i + 1].slice(0, 3), pts[i][3], pts[i + 1][3]), k); return d; };
const box = (x, y, z, [a, b, c], [r, s, t], k) => { const p = abs(x - a) - r + k, q = abs(y - b) - s + k, w = abs(z - c) - t + k; return hypot(max(p, 0), max(q, 0), max(w, 0)) + min(max(p, q, w), 0) - k; };
/* ---- fly: 100 units is about one body length, feet at 0, facing +z ---- */
function body(x, y, z) { const X = abs(x);
  let d = ell(x, y, z, [0, 27, -1], [20, 19, 20]); d = smin(d, ell(x, y, z, [0, 24, -31], [19, 17, 27]) + .8 * sin((z + 60) * .72) * sm(-10, -20, z), 5); d = smin(d, ell(x, y, z, [0, 30, 24], [17, 15.5, 14]), 5);
  d = min(d, line(X, y, z, [[4, 42, 30, 1.3], [7, 53, 36, 1], [12, 58, 40, 2.2]]));
  const my = y - (21.5 + X * X * .035); return d + 1.2 * exp(-((my / .9) ** 2)) * sm(28, 32, z) * sm(11, 8, X); }
const bodyC = (x, y, z) => { const X = abs(x), my = y - (21.5 + X * X * .035); let k = z < -12 ? mix(.95, .3, sm(-.1, .5, sin((z + 60) * .72))) : 1;
  if (z > -14 && z < 14 && y > 34) k *= mix(1, .5, exp(-(((X - 6) / 2.2) ** 2))); k = mix(k, .08, exp(-((my / 1) ** 2)) * sm(28, 32, z) * sm(11.5, 9, X)); if (y > 45 && z > 26) k = .15;
  return blend(grey(k), [1, .45, .4], exp(-(((X - 11.5) ** 2 + (y - 22) ** 2 + (z - 33) ** 2) / 13)) * .8); };
const legs = (x, y, z) => { const X = abs(x); return min(line(X, y, z, [[11, 16, 0, 2.6], [27, 25, 0, 2.2], [36, 1.5, 1, 1.7]]), line(X, y, z, [[10, 16, -9, 2.6], [25, 24, -20, 2.2], [32, 1.5, -30, 1.7]])); };
const arm = (x, y, z) => line(x, y, z, [[0, 0, 0, 2.6], [9, 5, 11, 2.3], [4, -11, 22, 2.6]]);
const dark = () => hex('#2a2430');
const wing = (x, y, z) => flat(x, y, z, [[0, 0, 0, 4], [16, 0, -14, 11], [36, 0, -32, 15], [48, 0, -43, 11]], 9);
const wingC = (x, y, z) => { const u = x * .72 - z * .69, v = x * .69 + z * .72; return blend(hex('#f4fbff'), hex('#6d87a8'), max(exp(-((v / 1.1) ** 2)), exp(-(((abs(v) - u * .13) / 1.1) ** 2)), exp(-(((u - 38) / 1.2) ** 2)) * .8)); };
/* ---- a rubber-gloved right fist round a handle that runs along z, thumb on top, fingers curled under; the swatter is at +z, the arm at -z ---- */
function glove(x, Y, z) {
  const y = -Y; // modelled palm-up, then turned over
  let d = box(x, y, z, [-17, 3, 0], [10, 17, 33], 9); d = smin(d, cap(x, y, z, [-15, 3, -24], [-9, 2, -70], 19, 17), 10);
  for (let i = 0; i < 4; i++) { const Z = 25 - i * 16; d = smin(d, line(x, y, z, [[-16, 13, Z, 8.6], [2, 20, Z + 1, 8.6], [17, 10, Z + 1, 8.2], [17, -8, Z, 7.8], [4, -15, Z - 1, 7]], 3), 2.2); }
  d = smin(d, line(x, y, z, [[-19, -6, -16, 10], [-10, -20, 4, 9.5], [6, -24, 20, 8.5], [14, -23, 27, 7.6]], 4), 3);
  const w = cap(x, y, z, [-9.5, 2, -66], [-4, 0, -101], 21, 27) + .8 * cos(z * 1.1); d = smin(d, w, 3); d = smin(d, max(hypot(x + 4, y) - 30.5, abs(z + 99) - 4), 2);
  return max(d, -(max(hypot(x + 4, y) - 21, z + 92))); }
const gloveC = (x, y, z) => blend(hex('#ffc917'), hex('#e08a00'), sm(-60, -70, z) * .25 + (hypot(x + 4, y) < 22 && z < -90 ? .9 : 0));
/* ---- picnic food ---- */
const melon = (x, y, z) => { const r = hypot(x, y - 78); return smax(smax(r - 80, abs(z) - 19, 5), y - 74, 5) + .3 * noise(x * .3, y * .3, z * .3); };
const melonC = (x, y, z) => { const r = hypot(x, y - 78); if (r > 75) return blend(hex('#1f7a35'), hex('#6fbf4b'), sm(.45, .6, noise(atan2(y - 78, x) * 9, 2, z * .1))); if (r > 68) return hex('#f2f6cf');
  const a = atan2(y - 78, x), n = Math.round(a / .33), R = [30, 50][abs(n) % 2], px = cos(n * .33) * R, py = 78 + sin(n * .33) * R; if (abs(z) > 14 && y < 68 && hypot((x - px) * 1.3, y - py) < 4.4) return hex('#2a1512'); return blend(hex('#ff3b46'), hex('#ff8a80'), sm(56, 69, r)); };
const ring = (x, y, z) => hypot(hypot(x, z) - 45, (y - 27) * 1.08) - 26;
const drip = (x, z) => { const a = atan2(z, x); return 27 + 4 * sin(a * 7) + 3 * sin(a * 11 + 1); };
const donut = (x, y, z) => smin(ring(x, y, z), smax(ring(x, y, z) - 3.4, drip(x, z) - y, 4), 1.5) - sprk(x, y, z)[0];
function sprk(x, y, z) { if (y < 36) return [0, 0]; const s = 13, i = Math.floor(x / s), k = Math.floor(z / s), a = hash(i, 2, k) * PI, u = x - (i + .5) * s - (hash(i, 5, k) - .5) * 3, v = z - (k + .5) * s, p = u * cos(a) + v * sin(a), q = -u * sin(a) + v * cos(a), d = hypot(max(abs(p) - 3.2, 0), q); return [1.8 * sm(1.9, 1, d), d < 1.9 ? 1 + Math.floor(hash(i, 9, k) * 4) : 0]; }
const donutC = (x, y, z) => { const c = sprk(x, y, z)[1]; if (c) return hex(['#ffe14a', '#4ac4f0', '#ffffff', '#7bd04f'][c - 1]); return ring(x, y, z) > 1.4 && y > drip(x, z) - 3 ? hex('#ff6fae') : blend(hex('#d9954a'), hex('#f0c383'), exp(-(((y - 27) / 5) ** 2))); };
const swirl = (x, y, z) => { let d = 1e9; for (let i = 0; i < 3; i++) d = smin(d, hypot(hypot(x, z) - [27, 17, 6][i], y - [62, 78, 92][i]) - [17, 14.5, 12][i] + 1.5 * sin(atan2(z, x) * 6 + y * .16), 4); return d; };
const cupcake = (x, y, z) => { const r = hypot(x, z), a = atan2(z, x); let d = smax(r - 29 - y * .22 - 1.4 * cos(a * 26), abs(y - 26) - 26, 2); d = min(d, ell(x, y, z, [0, 52, 0], [43, 15, 43])); d = min(d, swirl(x, y, z)); return min(d, hypot(x, y - 108, z) - 10.5, line(x, y, z, [[0, 112, 0, 1.4], [6, 126, 2, 1.2]])) / 1.04; };
const cupcakeC = (x, y, z) => y > 97 && hypot(x, y - 108, z) < 12 ? hex('#d3122c') : y > 116 ? hex('#3a7a2a') : swirl(x, y, z) < 1 ? blend(hex('#fff3e0'), hex('#ffd9e6'), sm(.3, .7, noise(x * .06, y * .06, z * .06))) : y > 50 ? hex('#8a4a24') : (cos(atan2(z, x) * 26) > 0 ? hex('#2fa7b5') : hex('#c9f0ee'));
const HOLES = [[20, 40, 32, 13], [-26, 24, 34, 9], [48, 22, 34, 8], [-52, 40, 22, 8], [0, 62, 6, 10], [34, 62, -8, 7], [-20, 62, -14, 7], [-14, 8, 34, 6]];
const cheese = (x, y, z) => { let d = box(x, y, z, [0, 31, 0], [78, 31, 60], 4); d = smax(d, (z - 34 - x * 0) * .9, 3); d = smax(d, (-z - 44 + (x + 80) * .5) * .9, 3); for (const [a, b, c, r] of HOLES) d = smax(d, r - hypot(x - a, y - b, z - c), 2); return d; };
const cheeseC = (x, y, z) => { let h = 0; for (const [a, b, c, r] of HOLES) h = max(h, sm(r + 1.6, r - 1, hypot(x - a, y - b, z - c))); return blend(hex('#ffd75a'), hex('#f0a826'), h); };
const apple = (x, y, z) => { const r = hypot(x, z), a = atan2(z, x); let d = hypot(r - 17, (y - 46) * 1.02) - 37 - 1.4 * cos(a * 5) * sm(26, 8, y); d = min(d, line(x, y, z, [[0, 62, 0, 2.6], [4, 82, 2, 2.2], [11, 95, 3, 3]])); return min(d, flat(x - 8, y - 84 - (x - 8) * .25, z, [[0, 0, 0, 2], [15, 0, 5, 9], [33, 0, 11, 2]], 4)) * .95; };
const appleC = (x, y, z) => x > 9 && y > 80 && x + z > 14 ? hex('#5cae3a') : y > 66 && hypot(x, z) < 15 && hypot(x - (y - 62) * .3, z) < 5 ? hex('#5a3a20') : blend(hex('#d81f2a'), hex('#ffb347'), sm(.35, .9, noise(x * .03 + 5, y * .03, z * .03)) * .3 + sm(24, 6, hypot(x, z)) * (y > 60 ? .7 : .2));
const CHIPS = [...Array(17)].map((_, i) => { const a = i * 2.4, r = 9 + sqrt(i / 17) * 47; return [cos(a) * r, sin(a) * r, 5 + hash(i, 1, 1) * 3]; });
const cookie = (x, y, z) => { let d = ell(x, y, z, [0, 9, 0], [65, 13, 65]) + (noise(x * .13, y * .1, z * .13) - .5) * 5; d = smax(d, -y, 2); for (const [a, b, r] of CHIPS) d = min(d, ell(x, y, z, [a, 19 - hypot(a, b) * .07, b], [r, r * .8, r])); return d; };
const cookieC = (x, y, z) => { for (const [a, b, r] of CHIPS) if (ell(x, y, z, [a, 19 - hypot(a, b) * .07, b], [r, r * .8, r]) < .5) return hex('#4a2414'); return blend(hex('#d89a50'), hex('#b06a2a'), noise(x * .12, 1, z * .12) * .7); };
const berry = (x, y, z) => { const t = clamp(y / 78), r = hypot(x, z), a = atan2(z, x); let d = (r - 33 * Math.pow(sin(PI * (.12 + .8 * t)), .75) * (.42 + .62 * t)) * .8; d = smax(d, max(-y, y - 78), 6); const [p] = seeds(x, y, z); d += p * 1.4; const l = max(ell(r, y, 0, [16, 80 + sin(a * 6) * 2, 0], [22 + 9 * cos(a * 6), 3, 9]), -1e9) * .5; return min(d, l, line(x, y, z, [[0, 80, 0, 2.6], [5, 95, 0, 2]])); };
function seeds(x, y, z) { const row = Math.round(y / 11), a = atan2(z, x) / TAU * 12 + (row & 1) * .5, u = (a - Math.round(a)) * hypot(x, z) * TAU / 12, v = y - row * 11; const d = hypot(u * 1.5, v); return [sm(3.6, 1.6, d), d]; }
const berryC = (x, y, z) => y > 76 ? hex('#4fa336') : blend(hex('#e01b30'), hex('#ffd98a'), seeds(x, y, z)[0]);
const crown = (x, y, z) => { const r = hypot(x, z), a = atan2(z, x) / TAU * 5, t = abs(a - Math.round(a)) * 2; const h = 6 + 13 * (1 - t); return min(max(abs(r - 15 - y * .13) - 1.5, abs(y - h / 2) - h / 2) * .85, hypot(r - 17.6, y - 20, (a - Math.round(a)) * r * 1.25) - 2.6); };
const crownC = (x, y) => y > 17.4 ? hex('#ff4a5e') : hex('#ffc421');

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
add('body', body, bodyC, [-23, 5, -61, 23, 63, 45], 1.8, 4);
add('legs', legs, dark, [-41, -2, -35, 41, 31, 7], 1.5, 2.6);
add('arm', arm, dark, [-5, -16, -5, 15, 10, 27], 1.1, 2.2);
add('wing', wing, wingC, [-6, -4, -60, 65, 4, 10], 1.9, 2.6);
add('glove', glove, gloveC, [-40, -40, -107, 40, 40, 46], 2.5);
add('melon', melon, melonC, [-84, -5, -24, 84, 80, 24], 3.4);
add('donut', donut, donutC, [-78, -4, -78, 78, 62, 78], 3);
add('cupcake', cupcake, cupcakeC, [-49, -3, -49, 49, 130, 49], 3);
add('cheese', cheese, cheeseC, [-82, -3, -50, 82, 66, 38], 3.8);
add('apple', apple, appleC, [-58, 0, -58, 58, 102, 58], 3.8);
add('cookie', cookie, cookieC, [-70, -4, -70, 70, 28, 70], 3.5);
add('berry', berry, berryC, [-38, -4, -38, 38, 98, 38], 2.7);
add('crown', crown, crownC, [-23, -3, -23, 23, 25, 23], 1.7);
const js = '// Sculpted flies, a rubber glove and picnic food, generated by tools/fly-models.mjs. hi = close-ups, lo = big swarms.\nwindow.FLIES={' + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '};\n';
writeFileSync(new URL('../games/flies-models.js', import.meta.url), js); console.log((js.length / 1e6).toFixed(2) + ' MB');
