/* Ngebut Malang — katalog motor futuristik, cat, lampu, aksesori, dan pembuat model 3D-nya.
   Dipakai oleh game.js lewat window.NGEBUT_BIKES. Semua bentuk dibuat dari irisan halus (loft), tanpa file model. */
(function () {
'use strict';
const T = THREE;

/* ---------------- katalog motor ----------------
   phys: vmax/vboost m/s, acc/accB m/s², yawK = batas belok di kecepatan tinggi, brake m/s², drain/regen nitro per detik */
// Motor jalanan bergaya Indonesia (bentuk mengikuti tipe yang umum di jalan; nama dan logo dibuat sendiri, bukan merek asli)
const BIKES = [
  { id: 'gesit', nama: 'Gesit 110', kelas: 'Matic harian', harga: 0, real: true,
    desc: 'Skutik ringan sejuta umat. Paling lincah selap-selip di jalan sempit Malang, tapi tenaganya pas-pasan.',
    phys: { vmax: 27.8, vboost: 34.7, acc: 7.6, accB: 10.5, yawK: 14.6, brake: 14, drain: 0.26, regen: 0.08 },
    look: { paint: 'putih', accent: 'es', rim: 'hitam', helm: 'hitam', stripe: 'satu' } },
  { id: 'jaya', nama: 'Jaya 125', kelas: 'Bebek', harga: 120, real: true,
    desc: 'Motor bebek awet andalan tukang ojek. Tarikan lebih enteng dari matic dan nyaman diajak jauh.',
    phys: { vmax: 30.6, vboost: 37.5, acc: 7.9, accB: 11, yawK: 13.6, brake: 14.5, drain: 0.24, regen: 0.08 },
    look: { paint: 'biru', accent: 'es', rim: 'hitam', helm: 'putih', stripe: 'ganda' } },
  { id: 'maxi', nama: 'Maxi 155', kelas: 'Skutik bongsor', harga: 300, real: true,
    desc: 'Skutik besar dengan rem ABS dan kaca depan. Stabil dan pakem, enak untuk jalan raya.',
    phys: { vmax: 33.3, vboost: 40.3, acc: 8.3, accB: 11.5, yawK: 12.2, brake: 16.8, drain: 0.22, regen: 0.075 },
    look: { paint: 'abu', finish: 'doff', accent: 'es', rim: 'hitam', helm: 'hitam' } },
  { id: 'rajawali', nama: 'Rajawali 150', kelas: 'Sport naked', harga: 250, real: true,
    desc: 'Motor sport telanjang kesayangan anak muda. Tegak, bertenaga, dan gampang dikendalikan.',
    phys: { vmax: 36.1, vboost: 44.4, acc: 8.9, accB: 12.5, yawK: 12.4, brake: 16.5, drain: 0.22, regen: 0.075 },
    look: { paint: 'merah', accent: 'es', rim: 'hitam', helm: 'hitam', stripe: 'satu' } },
  { id: 'bromo', nama: 'Bromo 150', kelas: 'Trail', harga: 350, real: true,
    desc: 'Trail tinggi berroda jari-jari. Tidak melambat banyak saat keluar aspal, cocok potong jalur.',
    phys: { vmax: 31.9, vboost: 39, acc: 9.4, accB: 12.5, yawK: 14, brake: 15.5, drain: 0.22, regen: 0.08, offVmax: 24, offDrag: 1 },
    look: { paint: 'zamrud', accent: 'es', rim: 'hitam', helm: 'putih', stripe: 'ganda' } },
  { id: 'sprint', nama: 'Sprint 250R', kelas: 'Sport fairing', harga: 450, real: true,
    desc: 'Motor sport berfairing penuh dengan lampu ganda. Kencang di jalan lurus, posisi menunduk.',
    phys: { vmax: 40.3, vboost: 48.6, acc: 9.3, accB: 13, yawK: 11.2, brake: 17.5, drain: 0.22, regen: 0.07 },
    look: { paint: 'biru', accent: 'es', rim: 'hitam', helm: 'putih', stripe: 'ganda' } },
  // motor konsep futuristik
  { id: 'arus', nama: 'Arus S1', kelas: 'Konsep streetfighter', harga: 0,
    desc: 'Motor pertamamu. Seimbang di semua hal, gampang dikendalikan di jalan kota.',
    phys: { vmax: 38.9, vboost: 48, acc: 8.5, accB: 13, yawK: 11, brake: 17, drain: 0.22, regen: 0.07 },
    look: { paint: 'merah', accent: 'cyan', rim: 'hitam', helm: 'putih' } },
  { id: 'bayu', nama: 'Bayu X', kelas: 'Konsep supermoto', harga: 250,
    desc: 'Paling lincah dan paling pakem remnya. Juara di gang sempit dan tikungan rapat.',
    phys: { vmax: 36.1, vboost: 44.4, acc: 10.2, accB: 14, yawK: 13.8, brake: 19.5, drain: 0.24, regen: 0.085 },
    look: { paint: 'putih', accent: 'amber', rim: 'hitam', helm: 'hitam' } },
  { id: 'garuda', nama: 'Garuda V', kelas: 'Konsep power cruiser', harga: 400,
    desc: 'Tarikan paling buas dan tangki nitro paling besar. Berat, jadi belok perlu ancang-ancang.',
    phys: { vmax: 41.1, vboost: 52.8, acc: 11.2, accB: 16, yawK: 9.4, brake: 15, drain: 0.15, regen: 0.065 },
    look: { paint: 'hitam', accent: 'amber', rim: 'perak', helm: 'hitam' } },
  { id: 'kilat', nama: 'Kilat RR', kelas: 'Konsep hypersport', harga: 550,
    desc: 'Fairing penuh untuk kecepatan puncak tertinggi. Raja jalan lurus seperti Soekarno-Hatta.',
    phys: { vmax: 45.8, vboost: 55.6, acc: 9.1, accB: 14, yawK: 9.9, brake: 16.5, drain: 0.22, regen: 0.07 },
    look: { paint: 'abu', accent: 'cyan', rim: 'hitam', helm: 'putih' } },
  { id: 'nebula', nama: 'Nebula Zero', kelas: 'Konsep roda tanpa as', harga: 900,
    desc: 'Motor konsep dengan roda tanpa as yang menyala. Cepat, lincah, dan nitro cepat terisi.',
    phys: { vmax: 43.9, vboost: 54.2, acc: 10.6, accB: 15, yawK: 12.6, brake: 19, drain: 0.18, regen: 0.09 },
    look: { paint: 'putih', accent: 'cyan', rim: 'perak', helm: 'putih' } }
];
// nilai 0..1 untuk batang stats di garasi
function stats(b) {
  const p = b.phys, n = (v, a, z) => Math.max(0.06, Math.min(1, (v - a) / (z - a)));
  return [
    ['Kecepatan', n(p.vmax, 26, 47), Math.round(p.vmax * 3.6) + ' km/j'],
    ['Akselerasi', n(p.acc, 7, 11.5), p.acc.toFixed(1)],
    ['Handling', n(p.yawK, 8.5, 15), p.yawK.toFixed(1)],
    ['Rem', n(p.brake, 13, 20), p.brake.toFixed(1)],
    ['Nitro', n(p.regen / p.drain + p.vboost / 120, 0.6, 1.0), Math.round(p.vboost * 3.6) + ' km/j']
  ];
}

/* ---------------- pilihan tampilan (harga dalam koin Amajing Portal) ---------------- */
const OPT = {
  paint: [
    { id: 'merah', nama: 'Merah Rosso', hex: '#b3121b', harga: 0 },
    { id: 'hitam', nama: 'Hitam Obsidian', hex: '#14161a', harga: 0 },
    { id: 'putih', nama: 'Putih Mutiara', hex: '#e8e5de', harga: 0 },
    { id: 'abu', nama: 'Abu Titanium', hex: '#565c64', harga: 0 },
    { id: 'biru', nama: 'Biru Samudra', hex: '#0d3a78', harga: 40 },
    { id: 'zamrud', nama: 'Hijau Zamrud', hex: '#0a5a45', harga: 40 },
    { id: 'emas', nama: 'Emas Sampanye', hex: '#c9a45c', harga: 60 },
    { id: 'ungu', nama: 'Ungu Royal', hex: '#4a2a7c', harga: 60 },
    { id: 'tembaga', nama: 'Tembaga Senja', hex: '#a24f2a', harga: 60 },
    { id: 'toska', nama: 'Toska Bromo', hex: '#0097a7', harga: 80 },
    { id: 'sakura', nama: 'Magenta Sakura', hex: '#b8185a', harga: 80 },
    { id: 'perak', nama: 'Perak Cair', hex: '#c5cad1', harga: 80 }
  ],
  finish: [
    { id: 'kilap', nama: 'Kilap', harga: 0 },
    { id: 'doff', nama: 'Doff', harga: 60 },
    { id: 'metalik', nama: 'Metalik', harga: 90 },
    { id: 'mutiara', nama: 'Mutiara', harga: 150 },
    { id: 'krom', nama: 'Krom', harga: 200 }
  ],
  accent: [
    { id: 'cyan', nama: 'Cyan', hex: '#00e5ff', harga: 0 },
    { id: 'amber', nama: 'Amber', hex: '#ffb300', harga: 0 },
    { id: 'merah', nama: 'Merah Laser', hex: '#ff1744', harga: 30 },
    { id: 'hijau', nama: 'Hijau Neon', hex: '#00e676', harga: 30 },
    { id: 'ungu', nama: 'Ungu Galaksi', hex: '#b388ff', harga: 30 },
    { id: 'es', nama: 'Putih Es', hex: '#e3f6ff', harga: 30 },
    { id: 'pink', nama: 'Pink Neon', hex: '#ff4fd8', harga: 50 },
    { id: 'emas', nama: 'Emas', hex: '#ffd54f', harga: 50 }
  ],
  stripe: [
    { id: 'none', nama: 'Polos', harga: 0 },
    { id: 'satu', nama: 'Satu garis', harga: 50 },
    { id: 'ganda', nama: 'Garis ganda', harga: 70 }
  ],
  rim: [
    { id: 'hitam', nama: 'Hitam', hex: '#1b1d21', harga: 0 },
    { id: 'perak', nama: 'Perak', hex: '#c9ced6', harga: 0 },
    { id: 'emas', nama: 'Emas', hex: '#d4a64a', harga: 80 },
    { id: 'aksen', nama: 'Warna LED', hex: '', harga: 60 }
  ],
  glass: [
    { id: 'gelap', nama: 'Gelap', harga: 0 },
    { id: 'bening', nama: 'Bening', harga: 0 },
    { id: 'pelangi', nama: 'Iridium', harga: 90 }
  ],
  helm: [
    { id: 'putih', nama: 'Putih', hex: '#eeeeee', harga: 0 },
    { id: 'hitam', nama: 'Hitam doff', hex: '#141414', harga: 0 },
    { id: 'cat', nama: 'Senada motor', hex: '', harga: 40 },
    { id: 'emas', nama: 'Emas', hex: '#d4a64a', harga: 70 },
    { id: 'aksen', nama: 'Warna LED', hex: '', harga: 50 }
  ],
  exhaust: [
    { id: 'std', nama: 'Standar', harga: 0 },
    { id: 'ti', nama: 'Titanium biru', harga: 100 },
    { id: 'quad', nama: 'Karbon ganda', harga: 150 }
  ],
  wing: [{ id: 'none', nama: 'Tidak ada', harga: 0 }, { id: 'aero', nama: 'Sayap aero karbon', harga: 120 }],
  fin: [{ id: 'none', nama: 'Tidak ada', harga: 0 }, { id: 'sirip', nama: 'Sirip ekor', harga: 80 }],
  glow: [{ id: 'none', nama: 'Mati', harga: 0 }, { id: 'kolong', nama: 'Lampu kolong', harga: 150 }]
};
const SLOT_NAMES = { paint: 'Cat', finish: 'Lapisan', accent: 'Lampu LED', stripe: 'Striping', rim: 'Velg', glass: 'Kaca depan', helm: 'Helm', exhaust: 'Knalpot', wing: 'Sayap aero', fin: 'Sirip ekor', glow: 'Lampu kolong' };
const DEFAULT_LOOK = { paint: 'merah', finish: 'kilap', accent: 'cyan', stripe: 'none', rim: 'hitam', glass: 'gelap', helm: 'putih', exhaust: 'std', wing: 'none', fin: 'none', glow: 'none' };
function lookFor(id, saved) { const b = BIKES.find(x => x.id === id) || BIKES[0]; return Object.assign({}, DEFAULT_LOOK, b.look, saved || {}); }
function opt(slot, id) { return (OPT[slot] || []).find(o => o.id === id) || OPT[slot][0]; }
function hexOf(slot, v) { return v && v[0] === '#' ? v : opt(slot, v).hex; }

/* ---------------- environment map (pantulan cat & krom) ---------------- */
let ENV = null;
function initEnv(renderer) {
  if (ENV) return ENV;
  const s = new T.Scene();
  const geo = new T.SphereGeometry(20, 32, 16), col = [], p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 20, c = new T.Color();
    if (y > 0) c.setRGB(0.55 + 0.35 * y, 0.65 + 0.3 * y, 0.78 + 0.2 * y); else c.setRGB(0.16 - 0.08 * y, 0.17 - 0.08 * y, 0.18 - 0.08 * y);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  s.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const panel = new T.MeshBasicMaterial({ color: 0xffffff });
  for (const [x, y, z, w, h] of [[0, 14, 0, 16, 5], [12, 5, 6, 3, 8], [-12, 6, -4, 3, 7], [4, 3, -14, 10, 2]]) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), panel); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const pm = new T.PMREMGenerator(renderer);
  ENV = pm.fromScene(s, 0.02).texture; pm.dispose();
  return ENV;
}

/* ---------------- materi ---------------- */
const FIN = {
  kilap: { m: 0.25, r: 0.3, c: 1 }, doff: { m: 0.05, r: 0.78, c: 0 }, metalik: { m: 0.8, r: 0.34, c: 1 },
  mutiara: { m: 0.5, r: 0.16, c: 1 }, krom: { m: 1, r: 0.06, c: 0 }
};
function makeMats(look, o) {
  const lite = !!o.lite, env = ENV;
  const std = (p) => { const m = lite || !p.clearcoat ? new T.MeshStandardMaterial(p) : new T.MeshPhysicalMaterial(p); if (lite && m.clearcoat !== undefined) delete p.clearcoat; m.envMap = env; return m; };
  const paintHex = hexOf('paint', look.paint), accHex = hexOf('accent', look.accent), f = FIN[look.finish] || FIN.kilap;
  const paintCol = new T.Color(paintHex);
  if (look.finish === 'krom') paintCol.lerp(new T.Color(0xffffff), 0.35);
  const P = (col) => std({ color: col, metalness: f.m, roughness: f.r, clearcoat: f.c, clearcoatRoughness: 0.06, envMapIntensity: 1.1 });
  const M = {
    paint: P(paintCol),
    paint2: P(paintCol.clone().multiplyScalar(0.62)),
    stripe: P(new T.Color(accHex).lerp(new T.Color(0xffffff), 0.1)),
    carbon: std({ color: 0x1a1c20, metalness: 0.5, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.2 }),
    engine: std({ color: 0x23262b, metalness: 0.7, roughness: 0.45 }),
    metal: std({ color: 0xb8bec6, metalness: 1, roughness: 0.22 }),
    gold: std({ color: 0xc9973a, metalness: 1, roughness: 0.28 }),
    rubber: std({ color: 0x111214, metalness: 0, roughness: 0.92, envMapIntensity: 0.3 }),
    seat: std({ color: 0x1a1a1c, metalness: 0.1, roughness: 0.7 }),
    rim: std({ color: look.rim === 'aksen' ? accHex : hexOf('rim', look.rim), metalness: 0.85, roughness: 0.28 }),
    glow: new T.MeshBasicMaterial({ color: accHex }),
    head: new T.MeshBasicMaterial({ color: 0xf4f9ff }),
    tail: new T.MeshBasicMaterial({ color: 0xff1f35 }),
    suit: std({ color: 0x15181d, metalness: 0.15, roughness: 0.6 }),
    suit2: P(paintCol),
    helm: std({ color: look.helm === 'cat' ? paintCol : look.helm === 'aksen' ? accHex : hexOf('helm', look.helm), metalness: look.helm === 'emas' ? 1 : look.helm === 'hitam' ? 0.1 : 0.3, roughness: look.helm === 'hitam' ? 0.75 : 0.25, clearcoat: look.helm === 'hitam' ? 0 : 1 }),
    visor: std({ color: look.glass === 'pelangi' ? new T.Color(accHex).multiplyScalar(0.55) : 0x0b0e13, metalness: 0.9, roughness: 0.08 }),
    glass: std({ color: look.glass === 'pelangi' ? new T.Color(accHex).lerp(new T.Color(0x8a5cff), 0.4) : look.glass === 'bening' ? 0xd6ecff : 0x15202c,
      metalness: look.glass === 'pelangi' ? 0.6 : 0.1, roughness: 0.04, transparent: true, opacity: look.glass === 'bening' ? 0.22 : look.glass === 'pelangi' ? 0.5 : 0.6, side: T.DoubleSide, depthWrite: false }),
    exhaust: std({ color: look.exhaust === 'ti' ? 0x5d72c9 : look.exhaust === 'quad' ? 0x1d1f23 : 0x2b2e33, metalness: 1, roughness: look.exhaust === 'ti' ? 0.22 : 0.4 }),
    mirror: std({ color: 0xffffff, metalness: 1, roughness: 0.02 }),
    // bagian motor jalanan biasa
    trim: std({ color: 0x1c1e21, metalness: 0.05, roughness: 0.62 }),
    amber: new T.MeshBasicMaterial({ color: 0xe8930c }),
    caliper: std({ color: 0xa3141c, metalness: 0.4, roughness: 0.4 }),
    jacket: std({ color: 0x2d3846, metalness: 0.05, roughness: 0.85 }),
    jeans: std({ color: 0x27354d, metalness: 0, roughness: 0.9 }),
    skin: std({ color: 0x9a6b4f, metalness: 0, roughness: 0.8 }),
    lens: std({ color: 0xdfe8f0, metalness: 0.3, roughness: 0.1, emissive: 0x9fb4c8, emissiveIntensity: 0.6 })
  };
  return M;
}

/* ---------------- geometri: loft (irisan superelips) ---------------- */
const KEYS = ['z', 'y', 'w', 't', 'b', 'p', 'x'];
function prep(secs) { return secs.map(s => ({ z: s.z, y: s.y, w: s.w, t: s.t != null ? s.t : 0.01, b: s.b != null ? s.b : (s.t != null ? s.t : 0.01), p: s.p || 2.4, x: s.x || 0 })); }
function cr(S, i, u) {
  const n = S.length, p0 = S[Math.max(i - 1, 0)], p1 = S[i], p2 = S[Math.min(i + 1, n - 1)], p3 = S[Math.min(i + 2, n - 1)], o = {}, u2 = u * u, u3 = u2 * u;
  for (const k of KEYS) o[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
  o.w = Math.max(0, o.w); o.t = Math.max(0, o.t); o.b = Math.max(0, o.b); o.p = Math.max(1.6, o.p);
  return o;
}
function ringPt(s, th, off) {
  const c = Math.cos(th), sn = Math.sin(th), e = 2 / s.p, hw = s.w / 2, hh = sn >= 0 ? s.t : s.b;
  const x = hw * Math.sign(c) * Math.pow(Math.abs(c), e), y = hh * Math.sign(sn) * Math.pow(Math.abs(sn), e);
  let nx = hw > 1e-4 ? x / hw / hw : 0, ny = hh > 1e-4 ? y / hh / hh : 0; const l = Math.hypot(nx, ny) || 1;
  off = off || 0;
  return [s.x + x + nx / l * off, s.y + y + ny / l * off, s.z];
}
function secAt(S, z) {
  if (z <= S[0].z) return S[0]; if (z >= S[S.length - 1].z) return S[S.length - 1];
  let i = 0; while (i < S.length - 2 && S[i + 1].z < z) i++;
  let lo = 0, hi = 1; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (cr(S, i, m).z < z) lo = m; else hi = m; }
  return cr(S, i, (lo + hi) / 2);
}
function loftGeo(secs, seg, sub) {
  const S = prep(secs); seg = seg || 22; sub = sub || 4;
  const D = [];
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < sub; k++) D.push(cr(S, i, k / sub));
  D.push(S[S.length - 1]);
  const pos = [], idx = [];
  for (const s of D) for (let k = 0; k < seg; k++) pos.push(...ringPt(s, k / seg * Math.PI * 2));
  const n = D.length;
  for (let j = 0; j < n - 1; j++) for (let k = 0; k < seg; k++) {
    const a = j * seg + k, b = j * seg + (k + 1) % seg, c = (j + 1) * seg + k, d = (j + 1) * seg + (k + 1) % seg;
    idx.push(a, b, c, b, d, c);
  }
  const c0 = pos.length / 3; pos.push(D[0].x, D[0].y, D[0].z);
  const c1 = c0 + 1; pos.push(D[n - 1].x, D[n - 1].y, D[n - 1].z);
  for (let k = 0; k < seg; k++) {
    idx.push(c0, (k + 1) % seg, k);
    idx.push(c1, (n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// panel tipis di permukaan loft (striping, panel karbon)
function bandGeo(secs, z0, z1, th0, th1, off, nz, nth) {
  const S = prep(secs); nz = nz || 16; nth = nth || 6;
  const pos = [], idx = [];
  for (let j = 0; j <= nz; j++) { const s = secAt(S, z0 + (z1 - z0) * j / nz); for (let k = 0; k <= nth; k++) pos.push(...ringPt(s, th0 + (th1 - th0) * k / nth, off)); }
  for (let j = 0; j < nz; j++) for (let k = 0; k < nth; k++) {
    const a = j * (nth + 1) + k, b = a + 1, c = a + nth + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// garis LED di permukaan: dari (z0, th0) ke (z1, th1)
function ledGeo(secs, z0, z1, th0, th1, r, off) {
  const S = prep(secs), pts = [], n = 14;
  for (let i = 0; i <= n; i++) { const u = i / n, p = ringPt(secAt(S, z0 + (z1 - z0) * u), th0 + (th1 - th0) * u, off == null ? 0.004 : off); pts.push(new T.Vector3(p[0], p[1], p[2])); }
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, r || 0.006, 5, false);
}
function mirrorSecs(secs) { return secs.map(s => Object.assign({}, s, { x: -(s.x || 0) })); }
const V = (x, y, z) => new T.Vector3(x, y, z);

/* ---------------- spesifikasi bentuk tiap motor ---------------- */
// irisan dari tinggi atas & bawah: sc(z, atas, bawah, lebar, p, x)
function sc(z, top, bot, w, p, x) { return { z, y: (top + bot) / 2, t: (top - bot) / 2, b: (top - bot) / 2, w, p: p || 3, x: x || 0 }; }
// lampu: { p: titik, s: jari-jari xyz, m: materi, st: ikut setang, mir: kiri-kanan }
const L_ = (x, y, z, rx, ry, rz, m, st, mir) => ({ p: [x, y, z], s: [rx, ry, rz], m, st: !!st, mir: !!mir });
const GEO = {
  // ---- motor jalanan bergaya Indonesia ----
  gesit: { // matic harian
    real: true, R: 0.27, zF: -0.62, zR: 0.62, tF: 0.09, tR: 0.11, head: [0.80, -0.48], bar: [0.99, -0.40, 0.33], seat: [0.765, 0.18, 0.62], peg: [0.31, -0.16], tuck: 0,
    noSwing: true, alloy: 5,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.67, 0.80, 0.54, 0.12), sc(-0.59, 0.95, 0.42, 0.34, 3.4), sc(-0.47, 0.93, 0.33, 0.38, 3.6), sc(-0.37, 0.52, 0.27, 0.32, 3.6), sc(-0.12, 0.34, 0.26, 0.30, 3.6), sc(0.04, 0.40, 0.27, 0.29, 3.6), sc(0.18, 0.66, 0.36, 0.30, 3.4), sc(0.45, 0.73, 0.44, 0.30, 3.4), sc(0.70, 0.745, 0.58, 0.22, 3.2), sc(0.83, 0.73, 0.645, 0.07)] },
      { mat: 'trim', secs: [sc(-0.34, 0.352, 0.33, 0.04), sc(-0.31, 0.355, 0.33, 0.27, 4), sc(0.0, 0.358, 0.33, 0.27, 4), sc(0.03, 0.355, 0.33, 0.04)] },
      { mat: 'engine', secs: [sc(0.0, 0.42, 0.36, 0.02, 3, -0.13), sc(0.06, 0.46, 0.23, 0.10, 3, -0.13), sc(0.50, 0.42, 0.19, 0.10, 3, -0.13), sc(0.66, 0.37, 0.21, 0.08, 3, -0.13), sc(0.72, 0.33, 0.25, 0.02, 3, -0.13)] },
      { mat: 'paint', steer: true, secs: [sc(-0.86, 0.48, 0.46, 0.04), sc(-0.80, 0.56, 0.52, 0.13), sc(-0.62, 0.60, 0.565, 0.14), sc(-0.48, 0.545, 0.515, 0.11), sc(-0.44, 0.51, 0.49, 0.03)] },
      { mat: 'paint', steer: true, id: 'mask', secs: [sc(-0.565, 0.96, 0.90, 0.08), sc(-0.525, 1.02, 0.865, 0.30, 3.4), sc(-0.40, 1.025, 0.90, 0.36, 3.4), sc(-0.32, 0.99, 0.92, 0.18)] }
    ],
    lamps: [L_(0, 0.955, -0.545, 0.11, 0.035, 0.02, 'lens', true), L_(0, 0.92, -0.55, 0.06, 0.008, 0.008, 'glow', true), L_(0.16, 0.95, -0.50, 0.03, 0.016, 0.02, 'amber', true, true),
      L_(0, 0.70, 0.80, 0.065, 0.026, 0.02, 'tail'), L_(0.1, 0.69, 0.78, 0.022, 0.014, 0.014, 'amber', false, true)],
    rails: [[V(0.13, 0.78, 0.42), V(0.12, 0.80, 0.74), 0.012, 'metal', true], [V(-0.15, 0.42, 0.62), V(-0.15, 0.68, 0.46), 0.022, 'engine']],
    leds: [], heads: [], tails: [], stripe: { s: 0, z: [0.20, 0.76] }, carbon: [],
    exhaust: [V(0.13, 0.30, 0.20), V(0.17, 0.40, 0.66)], wing: [0.30, 0.66, 0.15], fin: [0.68, 0.75], dash: [1.035, -0.42, 0.9, 0.14], mirrors: 'bar'
  },
  jaya: { // bebek
    real: true, R: 0.29, zF: -0.64, zR: 0.60, tF: 0.08, tR: 0.10, head: [0.86, -0.47], bar: [0.99, -0.40, 0.33], seat: [0.805, 0.16, 0.62], peg: [0.30, -0.02], tuck: 0.05,
    alloy: 5,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.62, 0.86, 0.60, 0.10), sc(-0.55, 0.95, 0.50, 0.30, 3.4), sc(-0.46, 0.92, 0.48, 0.34, 3.4), sc(-0.37, 0.66, 0.50, 0.14, 3), sc(-0.15, 0.58, 0.49, 0.10, 3), sc(0.05, 0.62, 0.50, 0.12, 3), sc(0.18, 0.75, 0.52, 0.28, 3.4), sc(0.45, 0.785, 0.56, 0.28, 3.4), sc(0.70, 0.80, 0.66, 0.20, 3.2), sc(0.84, 0.78, 0.72, 0.06)] },
      { mat: 'engine', secs: [sc(-0.30, 0.40, 0.36, 0.04), sc(-0.24, 0.50, 0.22, 0.22, 3.6), sc(0.10, 0.48, 0.22, 0.24, 3.6), sc(0.16, 0.42, 0.28, 0.04)] },
      { mat: 'paint', steer: true, secs: [sc(-0.90, 0.50, 0.48, 0.04), sc(-0.84, 0.60, 0.56, 0.12), sc(-0.64, 0.64, 0.60, 0.12), sc(-0.48, 0.58, 0.55, 0.10), sc(-0.44, 0.54, 0.52, 0.03)] },
      { mat: 'paint', steer: true, id: 'mask', secs: [sc(-0.555, 0.98, 0.90, 0.08), sc(-0.515, 1.04, 0.88, 0.30, 3.4), sc(-0.40, 1.04, 0.92, 0.34, 3.4), sc(-0.33, 1.00, 0.94, 0.18)] },
      { mat: 'trim', secs: [sc(0.02, 0.40, 0.36, 0.02, 3, -0.10), sc(0.08, 0.40, 0.30, 0.05, 3, -0.10), sc(0.58, 0.34, 0.26, 0.05, 3, -0.10), sc(0.64, 0.32, 0.28, 0.02, 3, -0.10)] }
    ],
    lamps: [L_(0, 0.97, -0.535, 0.11, 0.04, 0.02, 'lens', true), L_(0.15, 0.95, -0.49, 0.028, 0.016, 0.02, 'amber', true, true),
      L_(0, 0.75, 0.81, 0.065, 0.028, 0.02, 'tail'), L_(0.1, 0.74, 0.79, 0.022, 0.014, 0.014, 'amber', false, true)],
    rails: [[V(0.13, 0.84, 0.40), V(0.12, 0.85, 0.72), 0.012, 'metal', true], [V(0.12, 0.33, 0.55), V(0.12, 0.76, 0.42), 0.02, 'metal', true]],
    leds: [], heads: [], tails: [], stripe: { s: 0, z: [0.20, 0.80] }, carbon: [],
    exhaust: [V(0.08, 0.28, -0.05), V(0.16, 0.36, 0.62)], wing: [0.30, 0.70, 0.15], fin: [0.70, 0.80], dash: [1.055, -0.42, 0.9, 0.14], mirrors: 'bar'
  },
  maxi: { // skutik bongsor
    real: true, R: 0.29, zF: -0.68, zR: 0.66, tF: 0.12, tR: 0.14, head: [0.88, -0.52], bar: [1.06, -0.40, 0.36], seat: [0.815, 0.14, 0.78], peg: [0.40, -0.25], tuck: 0,
    noSwing: true, alloy: 6,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.74, 0.82, 0.52, 0.14), sc(-0.66, 1.02, 0.42, 0.42, 3.4), sc(-0.52, 1.06, 0.40, 0.48, 3.6), sc(-0.40, 0.96, 0.38, 0.44, 3.6), sc(-0.30, 0.56, 0.34, 0.20, 3.4), sc(-0.05, 0.54, 0.33, 0.20, 3.4), sc(0.12, 0.70, 0.36, 0.36, 3.4), sc(0.40, 0.80, 0.44, 0.40, 3.6), sc(0.70, 0.82, 0.56, 0.32, 3.4), sc(0.88, 0.80, 0.66, 0.12), sc(0.94, 0.76, 0.70, 0.03)] },
      { mat: 'trim', secs: [sc(-0.36, 0.385, 0.33, 0.06), sc(-0.32, 0.395, 0.33, 0.46, 4), sc(0.02, 0.395, 0.33, 0.46, 4), sc(0.08, 0.385, 0.34, 0.06)] },
      { mat: 'engine', secs: [sc(0.02, 0.44, 0.38, 0.02, 3, -0.15), sc(0.08, 0.48, 0.24, 0.12, 3, -0.15), sc(0.54, 0.44, 0.20, 0.12, 3, -0.15), sc(0.70, 0.40, 0.22, 0.09, 3, -0.15), sc(0.76, 0.34, 0.28, 0.02, 3, -0.15)] },
      { mat: 'paint', steer: true, secs: [sc(-0.94, 0.50, 0.48, 0.05), sc(-0.88, 0.58, 0.55, 0.16), sc(-0.68, 0.63, 0.59, 0.17), sc(-0.52, 0.58, 0.55, 0.14), sc(-0.48, 0.54, 0.52, 0.04)] },
      { mat: 'trim', steer: true, id: 'mask', secs: [sc(-0.48, 1.06, 1.02, 0.06), sc(-0.45, 1.09, 1.00, 0.22, 3.4), sc(-0.36, 1.09, 1.01, 0.24, 3.4), sc(-0.32, 1.06, 1.03, 0.08)] }
    ],
    lamps: [L_(0.12, 0.955, -0.705, 0.08, 0.032, 0.03, 'lens', false, true), L_(0, 0.895, -0.735, 0.14, 0.01, 0.012, 'glow'), L_(0.2, 0.93, -0.66, 0.035, 0.014, 0.02, 'amber', false, true),
      L_(0, 0.76, 0.875, 0.085, 0.024, 0.02, 'tail'), L_(0.12, 0.74, 0.83, 0.025, 0.014, 0.014, 'amber', false, true)],
    rails: [[V(0.16, 0.86, 0.42), V(0.13, 0.88, 0.80), 0.014, 'trim', true], [V(0.15, 0.40, 0.62), V(0.14, 0.66, 0.48), 0.022, 'engine', true]],
    leds: [], heads: [], tails: [], stripe: { s: 0, z: [0.16, 0.86] }, carbon: [],
    screen: [-0.70, -0.48, 0.26, 0.55], exhaust: [V(0.12, 0.30, 0.25), V(0.20, 0.44, 0.72)], wing: [0.30, 0.74, 0.21], fin: [0.76, 0.82], dash: [1.11, -0.40, 0.95, 0.17], mirrors: 'bar'
  },
  rajawali: { // sport naked
    real: true, R: 0.30, zF: -0.70, zR: 0.64, tF: 0.10, tR: 0.14, head: [0.94, -0.48], bar: [1.05, -0.36, 0.36], seat: [0.86, 0.06, 0.55], peg: [0.40, 0.12], tuck: 0.3,
    frame: true, alloy: 5,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.46, 0.96, 0.88, 0.06), sc(-0.40, 1.02, 0.82, 0.30, 3.2), sc(-0.24, 1.06, 0.80, 0.40, 3.4), sc(-0.04, 1.00, 0.80, 0.36, 3.4), sc(0.08, 0.90, 0.80, 0.26, 3.2), sc(0.30, 0.86, 0.76, 0.22, 3.2), sc(0.55, 0.94, 0.82, 0.18, 3.2), sc(0.74, 1.00, 0.92, 0.10), sc(0.80, 1.00, 0.96, 0.03)] },
      { mat: 'paint2', mirror: true, secs: [sc(-0.44, 0.90, 0.78, 0.02, 3, 0.18), sc(-0.38, 0.98, 0.66, 0.07, 4, 0.19), sc(-0.18, 0.90, 0.66, 0.06, 4, 0.19), sc(-0.06, 0.80, 0.70, 0.02, 3, 0.17)] },
      { mat: 'engine', secs: [sc(-0.34, 0.62, 0.56, 0.05), sc(-0.28, 0.74, 0.36, 0.26, 4), sc(0.06, 0.72, 0.36, 0.28, 4), sc(0.14, 0.66, 0.44, 0.2, 3.5), sc(0.20, 0.58, 0.52, 0.04)] },
      { mat: 'trim', steer: true, id: 'mask', secs: [sc(-0.64, 0.96, 0.92, 0.04), sc(-0.60, 1.02, 0.84, 0.22, 3), sc(-0.52, 1.03, 0.84, 0.24, 3), sc(-0.48, 1.0, 0.88, 0.06)] },
      { mat: 'paint', steer: true, secs: [sc(-0.92, 0.56, 0.54, 0.03), sc(-0.86, 0.63, 0.60, 0.12), sc(-0.70, 0.66, 0.62, 0.13), sc(-0.56, 0.625, 0.595, 0.11), sc(-0.52, 0.59, 0.57, 0.03)] }
    ],
    lamps: [L_(0, 0.93, -0.645, 0.09, 0.065, 0.025, 'lens', true), L_(0, 0.89, -0.648, 0.07, 0.008, 0.008, 'glow', true), L_(0.15, 0.93, -0.55, 0.03, 0.015, 0.02, 'amber', true, true),
      L_(0, 0.965, 0.80, 0.07, 0.025, 0.02, 'tail'), L_(0.1, 0.9, 0.84, 0.022, 0.013, 0.013, 'amber', false, true)],
    rails: [[V(0, 0.62, 0.30), V(0, 0.86, 0.10), 0.025, 'gold']],
    leds: [], heads: [], tails: [], stripe: { s: 0, z: [-0.40, 0.74] }, carbon: [],
    exhaust: [V(0.12, 0.34, 0.02), V(0.16, 0.46, 0.42)], wing: [-0.30, 0.80, 0.22], fin: [0.66, 0.99], dash: [1.075, -0.48, 1.0, 0.15], mirrors: 'bar'
  },
  bromo: { // trail
    real: true, R: 0.35, RR: 0.33, zF: -0.78, zR: 0.66, tF: 0.09, tR: 0.12, head: [1.02, -0.52], bar: [1.17, -0.40, 0.40], seat: [1.0, 0.06, 0.78], peg: [0.44, 0.10], tuck: 0.1,
    wire: true,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.44, 1.04, 0.94, 0.05), sc(-0.38, 1.08, 0.88, 0.24, 3.2), sc(-0.18, 1.07, 0.86, 0.30, 3.4), sc(0.02, 1.00, 0.84, 0.24, 3.2), sc(0.24, 0.98, 0.80, 0.24, 3.2), sc(0.50, 0.99, 0.84, 0.22, 3.2), sc(0.74, 1.00, 0.92, 0.16), sc(0.92, 1.00, 0.96, 0.10), sc(1.02, 0.99, 0.97, 0.03)] },
      { mat: 'paint2', mirror: true, secs: [sc(-0.42, 1.02, 0.80, 0.02, 3, 0.16), sc(-0.36, 1.04, 0.68, 0.06, 4, 0.17), sc(-0.16, 0.96, 0.70, 0.05, 4, 0.17), sc(-0.06, 0.88, 0.76, 0.02, 3, 0.15)] },
      { mat: 'engine', secs: [sc(-0.30, 0.66, 0.60, 0.05), sc(-0.24, 0.76, 0.40, 0.24, 4), sc(0.08, 0.74, 0.40, 0.26, 4), sc(0.14, 0.68, 0.48, 0.18, 3.5), sc(0.20, 0.62, 0.56, 0.04)] },
      { mat: 'paint', steer: true, secs: [sc(-1.10, 0.84, 0.82, 0.03), sc(-1.02, 0.865, 0.825, 0.12), sc(-0.78, 0.88, 0.84, 0.13), sc(-0.58, 0.86, 0.82, 0.12), sc(-0.52, 0.83, 0.81, 0.03)] },
      { mat: 'paint2', steer: true, id: 'mask', secs: [sc(-0.66, 1.10, 0.92, 0.04), sc(-0.62, 1.14, 0.86, 0.22, 3), sc(-0.56, 1.12, 0.86, 0.22, 3), sc(-0.53, 1.08, 0.90, 0.04)] }
    ],
    lamps: [L_(0, 1.03, -0.668, 0.065, 0.045, 0.02, 'lens', true), L_(0.13, 1.0, -0.6, 0.025, 0.014, 0.02, 'amber', true, true),
      L_(0, 0.985, 1.0, 0.05, 0.022, 0.02, 'tail'), L_(0.08, 0.96, 0.98, 0.02, 0.012, 0.012, 'amber', false, true)],
    rails: [[V(0, 0.66, 0.32), V(0, 0.98, 0.08), 0.026, 'gold']],
    leds: [], heads: [], tails: [], stripe: { s: 0, z: [0.10, 0.96] }, carbon: [],
    exhaust: [V(0.12, 0.62, 0.0), V(0.15, 0.86, 0.60)], wing: [-0.30, 0.86, 0.18], fin: [0.84, 1.0], dash: [1.19, -0.48, 1.0, 0.12], mirrors: 'bar'
  },
  sprint: { // sport fairing
    real: true, R: 0.30, zF: -0.70, zR: 0.66, tF: 0.11, tR: 0.15, head: [0.92, -0.50], bar: [0.96, -0.40, 0.30], seat: [0.915, 0.20, 0.44], peg: [0.44, 0.16], tuck: 0.65,
    alloy: 5,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.98, 0.82, 0.74, 0.04), sc(-0.92, 0.90, 0.70, 0.24, 2.8), sc(-0.80, 0.98, 0.66, 0.40, 3.2), sc(-0.62, 1.02, 0.56, 0.46, 3.6), sc(-0.40, 1.00, 0.42, 0.48, 3.8), sc(-0.18, 0.98, 0.34, 0.44, 3.8), sc(0.02, 0.92, 0.38, 0.34, 3.6), sc(0.16, 0.88, 0.66, 0.26, 3.4), sc(0.34, 0.90, 0.80, 0.22, 3.2), sc(0.58, 1.00, 0.88, 0.18, 3.2), sc(0.76, 1.04, 0.97, 0.08), sc(0.82, 1.04, 1.0, 0.02)] },
      { mat: 'paint', steer: true, secs: [sc(-0.92, 0.56, 0.54, 0.03), sc(-0.86, 0.63, 0.60, 0.12), sc(-0.70, 0.66, 0.62, 0.13), sc(-0.56, 0.625, 0.595, 0.11), sc(-0.52, 0.59, 0.57, 0.03)] }
    ],
    lamps: [L_(0.105, 0.895, -0.925, 0.07, 0.028, 0.03, 'lens', false, true), L_(0.1, 0.862, -0.93, 0.055, 0.006, 0.01, 'glow', false, true), L_(0.24, 0.93, -0.70, 0.03, 0.012, 0.02, 'amber', false, true),
      L_(0, 1.005, 0.81, 0.08, 0.02, 0.02, 'tail'), L_(0.09, 0.93, 0.86, 0.02, 0.012, 0.012, 'amber', false, true)],
    rails: [[V(0, 0.62, 0.36), V(0, 0.90, 0.14), 0.025, 'gold']],
    leds: [], heads: [], tails: [], stripe: { s: 0, z: [-0.90, 0.78] }, carbon: [{ s: 0, z: [-0.58, 0.12], th: [4.8, 5.95] }],
    screen: [-0.86, -0.52, 0.10, 0.6], exhaust: [V(0.1, 0.34, 0.05), V(0.15, 0.50, 0.48)], wing: [-0.50, 0.84, 0.25], fin: [0.62, 1.04], dash: [1.0, -0.56, 1.1, 0.16], mirrors: 'fairing'
  },
  // ---- motor konsep ----
  arus: {
    R: 0.31, zF: -0.70, zR: 0.66, tF: 0.12, tR: 0.18, head: [0.92, -0.47], bar: [1.02, -0.36, 0.34], seat: [0.93, 0.24], peg: [0.40, 0.14], tuck: 0.35,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-0.53, 0.93, 0.87, 0.05), sc(-0.45, 1.00, 0.80, 0.30, 3.2), sc(-0.26, 1.05, 0.76, 0.44, 3.6), sc(-0.06, 0.99, 0.76, 0.40, 3.6), sc(0.10, 0.93, 0.79, 0.30, 3.4), sc(0.30, 0.93, 0.85, 0.24, 3.4), sc(0.50, 1.00, 0.91, 0.19, 3.2), sc(0.64, 1.045, 0.975, 0.12, 3), sc(0.71, 1.05, 1.025, 0.03)] },
      { mat: 'paint2', mirror: true, secs: [sc(-0.52, 0.83, 0.79, 0.02, 3, 0.22), sc(-0.45, 0.93, 0.70, 0.07, 4, 0.23), sc(-0.22, 0.84, 0.68, 0.06, 4, 0.22), sc(-0.04, 0.72, 0.68, 0.02, 3, 0.19)] },
      { mat: 'engine', secs: [sc(-0.34, 0.57, 0.51, 0.05), sc(-0.28, 0.70, 0.42, 0.26, 4), sc(0.04, 0.69, 0.40, 0.28, 4), sc(0.14, 0.66, 0.48, 0.2, 3.5), sc(0.20, 0.60, 0.56, 0.04)] },
      { mat: 'carbon', secs: [sc(-0.42, 0.40, 0.37, 0.04), sc(-0.33, 0.44, 0.33, 0.30, 3), sc(0.10, 0.42, 0.31, 0.30, 3), sc(0.22, 0.47, 0.42, 0.04)] },
      { mat: 'paint', steer: true, id: 'mask', secs: [sc(-0.68, 0.94, 0.90, 0.03), sc(-0.64, 1.00, 0.84, 0.24, 3.6), sc(-0.54, 1.04, 0.85, 0.26, 3.6), sc(-0.48, 1.01, 0.91, 0.05)] },
      { mat: 'paint', steer: true, secs: [sc(-0.86, 0.63, 0.61, 0.02), sc(-0.80, 0.675, 0.645, 0.15, 3), sc(-0.64, 0.70, 0.665, 0.16, 3), sc(-0.54, 0.65, 0.63, 0.02)] }
    ],
    leds: [{ s: 0, z: [-0.42, 0.06], th: [0.45, 0.1], m: 'glow' }, { s: 0, z: [0.32, 0.66], th: [0.05, 0.05], m: 'glow' }],
    heads: [{ s: 4, arc: -0.635, th: [0.45, 2.69], m: 'head' }, { s: 4, arc: -0.635, th: [3.7, 5.7], m: 'glow' }],
    tails: [{ s: 0, arc: 0.69, th: [0, 6.28], m: 'tail' }],
    stripe: { s: 0, z: [-0.44, 0.66] }, carbon: [{ s: 0, z: [-0.40, 0.08], th: [4.75, 6.0] }],
    exhaust: [V(0.12, 0.36, 0.0), V(0.15, 0.44, 0.36)], wing: [-0.46, 0.80, 0.27], fin: [0.58, 1.03], dash: [1.05, -0.55, 0.9, 0.18], mirrors: 'bar', frame: true
  },
  bayu: {
    R: 0.31, zF: -0.72, zR: 0.66, tF: 0.10, tR: 0.14, head: [1.02, -0.44], bar: [1.12, -0.34, 0.38], seat: [1.03, 0.18], peg: [0.44, 0.12], tuck: 0.25,
    shells: [
      { mat: 'paint', main: true, secs: [{ z: -0.44, y: 1.00, w: 0.04, t: 0.02 }, { z: -0.38, y: 1.00, w: 0.28, t: 0.09, b: 0.11, p: 2.8 }, { z: -0.18, y: 0.99, w: 0.32, t: 0.09, b: 0.13, p: 3 }, { z: 0.05, y: 0.97, w: 0.24, t: 0.05, b: 0.08, p: 3 }, { z: 0.38, y: 0.99, w: 0.20, t: 0.04, b: 0.05, p: 3 }, { z: 0.64, y: 1.05, w: 0.12, t: 0.03, b: 0.03 }, { z: 0.74, y: 1.07, w: 0.02, t: 0.01 }] },
      { mat: 'paint2', mirror: true, secs: [{ z: 0.10, y: 0.82, w: 0.02, t: 0.02, x: 0.12 }, { z: 0.18, y: 0.84, w: 0.04, t: 0.10, b: 0.06, p: 4, x: 0.13 }, { z: 0.50, y: 0.92, w: 0.04, t: 0.08, b: 0.05, p: 4, x: 0.12 }, { z: 0.58, y: 0.95, w: 0.02, t: 0.02, x: 0.11 }] },
      { mat: 'engine', secs: [{ z: -0.30, y: 0.54, w: 0.05, t: 0.03 }, { z: -0.24, y: 0.55, w: 0.24, t: 0.17, b: 0.13, p: 3.5 }, { z: 0.10, y: 0.53, w: 0.24, t: 0.17, b: 0.12, p: 3.5 }, { z: 0.16, y: 0.55, w: 0.05, t: 0.03 }] },
      { mat: 'paint', steer: true, secs: [{ z: -1.00, y: 0.68, w: 0.02, t: 0.01 }, { z: -0.95, y: 0.71, w: 0.14, t: 0.02, b: 0.01 }, { z: -0.75, y: 0.74, w: 0.16, t: 0.03, b: 0.01 }, { z: -0.55, y: 0.73, w: 0.14, t: 0.02, b: 0.01 }, { z: -0.48, y: 0.71, w: 0.02, t: 0.01 }] },
      { mat: 'paint2', steer: true, id: 'mask', secs: [{ z: -0.62, y: 1.0, w: 0.03, t: 0.02 }, { z: -0.58, y: 1.0, w: 0.2, t: 0.12, b: 0.1, p: 4 }, { z: -0.5, y: 1.0, w: 0.18, t: 0.1, b: 0.08, p: 4 }, { z: -0.47, y: 1.0, w: 0.03, t: 0.02 }] }
    ],
    leds: [{ s: 0, z: [-0.36, 0.02], th: [0.2, 0.2], m: 'glow' }, { s: 1, z: [0.2, 0.5], th: [0.0, 0.0], m: 'glow', mir: true }],
    heads: [{ s: 4, arc: -0.585, th: [0.9, 1.3], m: 'head', vert: true }, { s: 4, arc: -0.585, th: [1.85, 2.25], m: 'head', vert: true }, { s: 4, arc: -0.585, th: [3.6, 5.8], m: 'glow' }],
    tails: [{ s: 0, arc: 0.72, th: [0, 6.28], m: 'tail' }],
    stripe: { s: 0, z: [-0.36, 0.66] }, carbon: [],
    exhaust: [V(0.13, 0.42, 0.0), V(0.17, 0.78, 0.52)], wing: [-0.36, 0.95, 0.2], fin: [0.6, 1.08], dash: [1.13, -0.50, 1.0, 0.15], mirrors: 'bar', frame: true
  },
  garuda: {
    R: 0.33, RR: 0.34, zF: -0.84, zR: 0.78, tF: 0.13, tR: 0.26, head: [0.95, -0.52], bar: [1.06, -0.30, 0.38], seat: [0.85, 0.30], peg: [0.36, -0.12], tuck: 0.2,
    shells: [
      { mat: 'paint', main: true, secs: [{ z: -0.56, y: 0.86, w: 0.06, t: 0.03 }, { z: -0.46, y: 0.87, w: 0.40, t: 0.12, b: 0.12, p: 3 }, { z: -0.20, y: 0.88, w: 0.54, t: 0.15, b: 0.13, p: 3.2 }, { z: 0.06, y: 0.80, w: 0.44, t: 0.08, b: 0.10, p: 3 }, { z: 0.28, y: 0.80, w: 0.36, t: 0.05, b: 0.05, p: 3 }, { z: 0.52, y: 0.86, w: 0.32, t: 0.06, b: 0.05, p: 3 }, { z: 0.78, y: 0.90, w: 0.30, t: 0.05, b: 0.05, p: 3 }, { z: 0.90, y: 0.86, w: 0.05, t: 0.02 }] },
      { mat: 'paint2', mirror: true, id: 'intake', secs: [{ z: -0.50, y: 0.72, w: 0.02, t: 0.02, x: 0.3 }, { z: -0.44, y: 0.72, w: 0.12, t: 0.10, b: 0.10, p: 3, x: 0.31 }, { z: -0.20, y: 0.70, w: 0.12, t: 0.09, b: 0.09, p: 3, x: 0.30 }, { z: 0.02, y: 0.66, w: 0.05, t: 0.03, x: 0.26 }] },
      { mat: 'engine', secs: [{ z: -0.42, y: 0.50, w: 0.06, t: 0.04 }, { z: -0.34, y: 0.50, w: 0.40, t: 0.20, b: 0.16, p: 3.6 }, { z: 0.12, y: 0.48, w: 0.42, t: 0.20, b: 0.16, p: 3.6 }, { z: 0.22, y: 0.50, w: 0.06, t: 0.04 }] },
      { mat: 'paint', secs: [{ z: 0.46, y: 0.73, w: 0.30, t: 0.03, b: 0.01 }, { z: 0.72, y: 0.74, w: 0.33, t: 0.035, b: 0.01 }, { z: 0.98, y: 0.64, w: 0.31, t: 0.03, b: 0.01 }, { z: 1.10, y: 0.48, w: 0.05, t: 0.01 }] },
      { mat: 'paint', steer: true, id: 'mask', secs: [{ z: -0.71, y: 0.96, w: 0.03, t: 0.015 }, { z: -0.67, y: 0.96, w: 0.26, t: 0.12, b: 0.12, p: 2.2 }, { z: -0.56, y: 0.96, w: 0.26, t: 0.12, b: 0.12, p: 2.2 }, { z: -0.52, y: 0.96, w: 0.06, t: 0.03 }] }
    ],
    leds: [{ s: 1, z: [-0.44, -0.04], th: [1.0, 1.0], m: 'glow', mir: true }, { s: 0, z: [-0.44, 0.04], th: [0.55, 0.3], m: 'glow' }],
    heads: [{ s: 4, arc: -0.675, th: [0, 6.28], m: 'head' }],
    tails: [{ s: 0, arc: 0.86, th: [0.2, 2.94], m: 'tail' }],
    stripe: { s: 0, z: [-0.46, 0.86] }, carbon: [],
    exhaust: [V(0.22, 0.34, 0.1), V(0.26, 0.44, 0.92)], wing: [-0.42, 0.74, 0.39], fin: [0.7, 0.95], dash: [1.06, -0.55, 0.8, 0.2], mirrors: 'bar', vtwin: true
  },
  kilat: {
    R: 0.33, zF: -0.72, zR: 0.72, tF: 0.12, tR: 0.19, head: [0.95, -0.50], bar: [0.99, -0.40, 0.30], seat: [0.97, 0.28], peg: [0.46, 0.2], tuck: 0.75,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-1.03, 0.80, 0.76, 0.03), sc(-0.97, 0.87, 0.74, 0.20, 2.6), sc(-0.85, 0.98, 0.74, 0.38, 3.2), sc(-0.64, 1.05, 0.74, 0.50, 3.6), sc(-0.40, 1.03, 0.50, 0.52, 3.8), sc(-0.18, 0.98, 0.37, 0.48, 3.8), sc(0.04, 0.93, 0.40, 0.38, 3.6), sc(0.20, 0.91, 0.66, 0.30, 3.4), sc(0.36, 0.97, 0.86, 0.26, 3.2), sc(0.60, 1.08, 0.96, 0.21, 3.2), sc(0.80, 1.12, 1.06, 0.07, 3), sc(0.84, 1.12, 1.09, 0.02)] }
    ],
    leds: [{ s: 0, z: [-0.94, 0.70], th: [0.0, 0.25], m: 'glow' }, { s: 0, z: [-0.36, 0.02], th: [5.75, 5.6], m: 'glow' }],
    heads: [{ s: 0, z: [-0.99, -0.86], th: [0.15, 0.62], m: 'head', r: 0.01 }, { s: 0, z: [-1.0, -0.9], th: [-0.2, -0.05], m: 'glow', r: 0.006 }],
    tails: [{ s: 0, arc: 0.79, th: [0, 6.28], m: 'tail' }],
    stripe: { s: 0, z: [-0.98, 0.80] }, carbon: [{ s: 0, z: [-0.62, 0.16], th: [4.72, 6.08] }],
    screen: [-0.88, -0.50, 0.11, 0.62], exhaust: [V(0.1, 0.36, 0.1), V(0.13, 0.52, 0.5)], wing: [-0.56, 0.84, 0.26], fin: [0.62, 1.1], dash: [1.04, -0.56, 1.1, 0.2], mirrors: 'fairing'
  },
  nebula: {
    R: 0.34, zF: -0.76, zR: 0.76, tF: 0.15, tR: 0.2, hubless: true, head: [0.92, -0.50], bar: [0.99, -0.40, 0.30], seat: [0.93, 0.30], peg: [0.44, 0.2], tuck: 0.6,
    shells: [
      { mat: 'paint', main: true, secs: [sc(-1.06, 0.74, 0.70, 0.04), sc(-0.95, 0.84, 0.69, 0.30, 3), sc(-0.72, 0.97, 0.73, 0.40, 3.4), sc(-0.46, 0.99, 0.60, 0.46, 3.8), sc(-0.20, 0.95, 0.40, 0.48, 4), sc(0.06, 0.88, 0.40, 0.40, 4), sc(0.30, 0.88, 0.68, 0.30, 3.6), sc(0.56, 0.98, 0.80, 0.30, 3.6), sc(0.84, 0.99, 0.82, 0.26, 3.4), sc(0.99, 0.90, 0.84, 0.04)] }
    ],
    leds: [{ s: 0, z: [-1.0, 0.96], th: [0.08, 0.08], m: 'glow' }, { s: 0, z: [-0.44, 0.12], th: [5.6, 5.6], m: 'glow' }],
    heads: [{ s: 0, arc: -0.97, th: [0.25, 2.89], m: 'head', r: 0.009 }],
    tails: [{ s: 0, arc: 0.96, th: [0.15, 2.99], m: 'tail', r: 0.008 }],
    stripe: { s: 0, z: [-1.02, 0.96] }, carbon: [{ s: 0, z: [-0.46, 0.30], th: [4.72, 6.05] }],
    screen: [-0.90, -0.52, 0.09, 0.6], exhaust: null, wing: [-0.62, 0.84, 0.24], fin: [0.72, 0.99], dash: [1.0, -0.56, 1.1, 0.2], mirrors: 'fairing'
  }
};

/* ---------------- pembuat model ---------------- */
function rod(parent, a, b, r, mat, seg, r2) {
  const d = new T.Vector3().subVectors(b, a), L = d.length();
  const m = new T.Mesh(new T.CylinderGeometry(r2 != null ? r2 : r, r, L, seg || 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); parent.add(m); return m;
}
function ball(parent, p, r, mat, sx, sy, sz) { const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), mat); m.position.copy(p); if (sx) m.scale.set(sx, sy, sz); parent.add(m); return m; }
function wheel(R, w, M, hubless, G) {
  G = G || {};
  const g = new T.Group(), spin = new T.Group(); g.add(spin);
  const tire = new T.Mesh(new T.TorusGeometry(R - w * 0.42, w * 0.42, 10, 30), M.rubber); tire.rotation.y = Math.PI / 2; tire.scale.z = 1; spin.add(tire);
  if (hubless) {
    const ring = new T.Mesh(new T.TorusGeometry(R - w * 0.95, 0.03, 8, 40), M.rim); ring.rotation.y = Math.PI / 2; spin.add(ring);
    const glow = new T.Mesh(new T.TorusGeometry(R - w * 1.25, 0.008, 6, 48), M.glow); glow.rotation.y = Math.PI / 2; g.add(glow);
    for (const sx of [-1, 1]) { const g2 = glow.clone(); g2.position.x = sx * 0.02; g.add(g2); }
  } else {
    const rimR = R - w * 0.85;
    const ring = new T.Mesh(new T.TorusGeometry(rimR, 0.018, 6, 32), M.rim); ring.rotation.y = Math.PI / 2; spin.add(ring);
    const hub = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, w * 0.8, 12), M.rim); hub.rotation.z = Math.PI / 2; spin.add(hub);
    if (G.wire) for (let i = 0; i < 28; i++) {
      const a = i / 28 * Math.PI * 2, xo = (i % 2 ? 1 : -1) * w * 0.28, a2 = a + (i % 4 < 2 ? 0.32 : -0.32);
      rod(spin, V(xo, Math.cos(a) * 0.05, Math.sin(a) * 0.05), V(0, Math.cos(a2) * (rimR - 0.01), Math.sin(a2) * (rimR - 0.01)), 0.0035, M.metal, 4);
    }
    const nSp = G.wire ? 0 : G.alloy || 5;
    for (let i = 0; i < nSp; i++) {
      const a = i / nSp * Math.PI * 2;
      for (const da of [-0.09, 0.09]) {
        const sp = new T.Mesh(new T.BoxGeometry(0.018, rimR - 0.04, 0.026), M.rim);
        sp.position.set(0, Math.cos(a + da) * (rimR / 2 + 0.02), Math.sin(a + da) * (rimR / 2 + 0.02)); sp.rotation.x = a + da; spin.add(sp);
      }
    }
    const disc = new T.Mesh(new T.CylinderGeometry(R * 0.6, R * 0.6, 0.008, 28), M.metal); disc.rotation.z = Math.PI / 2; disc.position.x = w * 0.32; spin.add(disc);
    const cal = new T.Mesh(new T.BoxGeometry(0.035, 0.07, 0.05), G.real ? M.caliper : M.glow); cal.position.set(w * 0.42, R * 0.45, -R * 0.3); g.add(cal);
  }
  g.userData.spin = spin;
  return g;
}
function shadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
}
let SH_TEX = null, GLOW_TEX = null;
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
}

function build(id, look, o) {
  o = o || {};
  const G = GEO[id] || GEO.arus, M = makeMats(look, o), cock = !!o.cockpit;
  if (G.real) { M.suit = M.jacket; M.suit2 = M.jacket; }
  const outer = new T.Group(), g = new T.Group(); outer.add(g);
  const pivot = V(0, G.head[0], G.head[1]);
  const steer = new T.Group(); steer.position.copy(pivot); g.add(steer);
  const put = (geo, mat, inSteer) => { if (inSteer) geo.translate(-pivot.x, -pivot.y, -pivot.z); const m = new T.Mesh(geo, mat); (inSteer ? steer : g).add(m); return m; };
  const rel = (v) => v.clone().sub(pivot);
  const shells = G.shells;

  // badan
  shells.forEach((sh) => {
    put(loftGeo(sh.secs, 24, 5), M[sh.mat], sh.steer);
    if (sh.mirror) put(loftGeo(mirrorSecs(sh.secs), 24, 5), M[sh.mat], sh.steer);
  });
  const S = (i) => shells[i].secs;
  // panel karbon & striping
  for (const c of G.carbon) for (const side of [1, -1]) {
    const th0 = side > 0 ? c.th[0] : Math.PI * 3 - c.th[1], th1 = side > 0 ? c.th[1] : Math.PI * 3 - c.th[0];
    put(bandGeo(S(c.s), c.z[0], c.z[1], th0, th1, 0.003, 14, 6), M.carbon, shells[c.s].steer);
  }
  if (look.stripe !== 'none' && G.stripe) {
    const st = G.stripe, sec = S(st.s);
    const bands = look.stripe === 'ganda' ? [[1.43, 1.5], [1.64, 1.71]] : [[1.5, 1.64]];
    for (const [a, b] of bands) put(bandGeo(sec, st.z[0] + 0.02, st.z[1] - 0.02, a, b, 0.004, 30, 3), M.stripe, shells[st.s].steer);
  }
  // garis LED
  for (const l of G.leds) {
    const sec = S(l.s), inS = shells[l.s].steer;
    put(ledGeo(sec, l.z[0], l.z[1], l.th[0], l.th[1], l.r || 0.0055), M[l.m], inS);
    if (!l.mir) put(ledGeo(sec, l.z[0], l.z[1], Math.PI - l.th[0], Math.PI - l.th[1], l.r || 0.0055), M[l.m], inS);
    else put(ledGeo(mirrorSecs(sec), l.z[0], l.z[1], Math.PI - l.th[0], Math.PI - l.th[1], l.r || 0.0055), M[l.m], inS);
  }
  // lampu depan & belakang
  const arcLight = (l) => {
    const sec = prep(S(l.s)), inS = shells[l.s].steer;
    if (l.arc != null) {
      const s = secAt(sec, l.arc), pts = [], n = 24, closed = Math.abs(l.th[1] - l.th[0]) > 6;
      for (let i = 0; i < (closed ? n : n + 1); i++) { const p = ringPt(s, l.th[0] + (l.th[1] - l.th[0]) * i / n, 0.005); pts.push(V(p[0], p[1], p[2] - (l.arc < 0 ? 0.004 : -0.004))); }
      put(new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), 40, l.r || (l.vert ? 0.012 : 0.009), 6, closed), M[l.m], inS);
    } else {
      put(ledGeo(S(l.s), l.z[0], l.z[1], l.th[0], l.th[1], l.r || 0.008), M[l.m], inS);
      put(ledGeo(S(l.s), l.z[0], l.z[1], Math.PI - l.th[0], Math.PI - l.th[1], l.r || 0.008), M[l.m], inS);
    }
  };
  G.heads.forEach(arcLight); G.tails.forEach(arcLight);
  // jok
  const sz = G.seat[1], sy = G.seat[0], s0 = sz - 0.2, s1 = s0 + (G.seat[2] || 0.4), sw = G.real ? 0.27 : 0.25;
  put(loftGeo([{ z: s0, y: sy - 0.01, w: 0.04, t: 0.015 }, { z: s0 + 0.06, y: sy, w: sw, t: 0.035, b: 0.03, p: 3 }, { z: s1 - 0.08, y: sy + 0.01, w: sw - 0.02, t: 0.035, b: 0.03, p: 3 }, { z: s1, y: sy + 0.03, w: 0.04, t: 0.015 }], 16, 3), M.seat);
  // lampu (lensa, sein, stop) dan pipa/batang tambahan
  for (const l of G.lamps || []) for (const sx of l.mir ? [1, -1] : [1]) {
    const p = V(l.p[0] * sx, l.p[1], l.p[2]), m = new T.Mesh(new T.SphereGeometry(1, 14, 10), M[l.m]);
    m.scale.set(l.s[0], l.s[1], l.s[2]); m.position.copy(l.st ? rel(p) : p); (l.st ? steer : g).add(m);
  }
  for (const [a, b, r, mat, mir] of G.rails || []) for (const sx of mir ? [1, -1] : [1]) rod(g, V(a.x * sx, a.y, a.z), V(b.x * sx, b.y, b.z), r, M[mat], 8);

  // roda
  const RR = G.RR || G.R;
  const fw = wheel(G.R, G.tF, M, G.hubless, G); fw.position.copy(rel(V(0, G.R, G.zF))); steer.add(fw);
  const rw = wheel(RR, G.tR, M, G.hubless, G); rw.position.set(0, RR, G.zR); g.add(rw);
  const spins = [fw.userData.spin, rw.userData.spin];
  // garpu depan
  if (G.hubless) {
    for (const sx of [1]) {
      const a = V(sx * 0.1, G.head[0] - 0.12, G.head[1] + 0.02), b = V(sx * (G.tF / 2 + 0.05), G.R + 0.08, G.zF + 0.06), c = V(sx * (G.tF / 2 + 0.05), G.R, G.zF);
      rod(steer, rel(a), rel(b), 0.03, M.carbon, 10); rod(steer, rel(b), rel(c), 0.026, M.metal, 10);
    }
    const a = V(-(G.tR / 2 + 0.05), 0.5, 0.12), b = V(-(G.tR / 2 + 0.05), RR + 0.1, G.zR - 0.15), c = V(-(G.tR / 2 + 0.05), RR, G.zR);
    rod(g, a, b, 0.04, M.carbon, 10); rod(g, b, c, 0.032, M.metal, 10);
  } else {
    const top = G.head[0] - 0.02;
    for (const sx of [-1, 1]) {
      const a = V(sx * 0.085, top, G.head[1]), c = V(sx * 0.085, G.R, G.zF), mid = a.clone().lerp(c, 0.45);
      rod(steer, rel(a), rel(mid), 0.028, M.engine, 10); rod(steer, rel(mid), rel(c), 0.022, G.real && !G.wire ? M.metal : M.gold, 10);
    }
    // swingarm
    if (!G.noSwing) for (const sx of [-1, 1]) rod(g, V(sx * 0.1, G.R + 0.16, 0.1), V(sx * (G.tR / 2 + 0.03), RR, G.zR), 0.026, M.engine, 8);
  }
  // rangka teralis
  if (G.frame) for (const sx of [-1, 1]) {
    rod(g, V(sx * 0.11, G.head[0] - 0.04, G.head[1] + 0.06), V(sx * 0.14, 0.52, 0.06), 0.017, M.metal, 6);
    rod(g, V(sx * 0.12, 0.78, -0.2), V(sx * 0.1, 0.84, 0.5), 0.012, M.engine, 6);
  }
  if (G.vtwin) for (const sx of [-1, 1]) {
    const c = new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 0.22, 16), M.metal); c.position.set(sx * 0.13, 0.62, -0.12 + sx * 0.04); c.rotation.z = sx * 0.6; g.add(c);
    for (let k = 0; k < 4; k++) { const f = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.012, 16), M.engine); f.position.set(sx * (0.13 + 0.03 * k * 0.6), 0.62 + 0.04 * k * 0.5, -0.12 + sx * 0.04); f.rotation.z = sx * 0.6; g.add(f); }
  }
  // stang, grip, spion
  const bh = G.bar[2], by = G.bar[0], bz = G.bar[1];
  rod(steer, rel(V(-bh, by, bz)), rel(V(bh, by, bz)), 0.014, M.engine, 8);
  rod(steer, rel(V(0, G.head[0], G.head[1])), rel(V(0, by - 0.01, bz)), 0.03, M.engine, 8);
  for (const sx of [-1, 1]) {
    rod(steer, rel(V(sx * (bh - 0.11), by, bz)), rel(V(sx * bh, by, bz)), 0.024, M.rubber, 10);
    if (G.mirrors === 'bar') {
      const s0 = V(sx * (bh - 0.08), by, bz), s1 = V(sx * (bh - 0.02), by + 0.2, bz + 0.03);
      rod(steer, rel(s0), rel(s1), 0.006, M.engine, 6);
      const mb = new T.Mesh(new T.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), G.real ? M.trim : M.paint); mb.scale.set(1.0, 0.45, 0.4); mb.rotation.x = -Math.PI / 2; mb.position.copy(rel(s1)); steer.add(mb);
      const mg = new T.Mesh(new T.CircleGeometry(0.056, 18), M.mirror); mg.scale.set(1.0, 0.45, 1); mg.position.copy(rel(s1)).add(V(0, 0, 0.004)); steer.add(mg);
    }
  }
  if (G.mirrors === 'fairing') {
    const sec = prep(S(0)), s = secAt(sec, -0.6);
    for (const sx of [-1, 1]) {
      const p = V(sx * (s.w / 2 + 0.07), s.y + s.t * 0.4, -0.6);
      rod(g, V(sx * s.w / 2 * 0.9, s.y + s.t * 0.3, -0.62), p, 0.008, M.carbon, 6);
      const mb = new T.Mesh(new T.SphereGeometry(0.055, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.paint); mb.scale.set(1.4, 0.5, 0.6); mb.rotation.x = -Math.PI / 2; mb.position.copy(p); g.add(mb);
      const mg = new T.Mesh(new T.CircleGeometry(0.05, 18), M.mirror); mg.scale.set(1.4, 0.5, 1); mg.position.copy(p).add(V(0, 0, 0.004)); g.add(mg);
      if (!cock) { const ind = new T.Mesh(new T.BoxGeometry(0.06, 0.008, 0.01), M.glow); ind.position.copy(p).add(V(sx * 0.02, 0, -0.03)); g.add(ind); }
    }
  }
  // kaca depan
  // kaca depan: gelembung yang menempel di atas fairing (atau di atas lampu untuk motor naked)
  const bubble = (base, z0, z1, rise, wf, inSteer) => {
    const B = prep(base), secs = [], n = 7;
    for (let i = 0; i <= n; i++) {
      const u = i / n, s = secAt(B, z0 + (z1 - z0) * u), top = s.y + s.t;
      const h = 0.012 + rise * Math.sin(u * Math.PI * 0.82), bot = top - 0.035;
      secs.push({ z: s.z, y: (top + h + bot) / 2, t: (top + h - bot) / 2, b: (top + h - bot) / 2, w: Math.max(0.02, s.w * wf * (1 - 0.35 * u)), p: 2.3, x: 0 });
    }
    put(loftGeo(secs, 20, 3), M.glass, inSteer);
  };
  if (G.screen) bubble(S(0), G.screen[0], G.screen[1], G.screen[2], G.screen[3], false);
  else { const mk = shells.find(s => s.id === 'mask'); if (mk) bubble(mk.secs, -0.62, -0.5, 0.07, 0.62, true); }
  // dasbor
  if (o.dash && G.dash) {
    const [dy, dz, tilt, dw] = G.dash;
    const dm = new T.Mesh(new T.PlaneGeometry(dw, dw * 0.5), new T.MeshBasicMaterial({ map: o.dash }));
    dm.position.set(0, dy, dz); dm.rotation.x = -tilt; g.add(dm);
    const bez = new T.Mesh(new T.BoxGeometry(dw + 0.025, dw * 0.5 + 0.025, 0.02), M.carbon); bez.position.copy(dm.position); bez.rotation.copy(dm.rotation); bez.translateZ(-0.012); g.add(bez);
  }
  // knalpot
  if (G.exhaust) {
    const [a, b] = G.exhaust, sides = look.exhaust === 'quad' ? [1, -1] : [1];
    for (const sx of sides) {
      const A = V(a.x * sx, a.y, a.z), B = V(b.x * sx, b.y, b.z), mid = A.clone().lerp(B, 0.45);
      rod(g, A, mid, 0.022, M.metal, 8);
      if (look.exhaust === 'quad') {
        for (const dy of [-0.035, 0.035]) { const off = V(0, dy, 0); rod(g, mid.clone().add(off), B.clone().add(off), 0.034, M.exhaust, 12); }
        for (const dy of [-0.035, 0.035]) { const tip = new T.Mesh(new T.TorusGeometry(0.03, 0.007, 6, 14), M.glow); tip.position.copy(B).add(V(0, dy, 0)); tip.lookAt(B.clone().add(B.clone().sub(mid))); g.add(tip); }
      } else {
        const r = look.exhaust === 'ti' ? 0.055 : 0.05;
        rod(g, mid, B, r, M.exhaust, 16, look.exhaust === 'ti' ? r * 0.8 : r * 0.9);
        const cap = new T.Mesh(new T.TorusGeometry(r * 0.75, 0.008, 6, 18), look.exhaust === 'ti' ? M.carbon : M.metal); cap.position.copy(B); cap.lookAt(B.clone().add(B.clone().sub(mid))); g.add(cap);
      }
    }
  }
  // sayap aero
  if (look.wing === 'aero' && G.wing) {
    const [wz, wy, wx] = G.wing;
    for (const sx of [-1, 1]) {
      const wg = loftGeo([{ z: wz - 0.1, y: wy, w: 0.004, t: 0.003, x: sx * (wx + 0.02) }, { z: wz - 0.06, y: wy, w: 0.1, t: 0.012, b: 0.006, p: 2, x: sx * (wx + 0.05) }, { z: wz + 0.08, y: wy + 0.01, w: 0.12, t: 0.01, b: 0.006, p: 2, x: sx * (wx + 0.06) }, { z: wz + 0.11, y: wy + 0.012, w: 0.004, t: 0.003, x: sx * (wx + 0.07) }], 10, 3);
      const m = put(wg, M.carbon); m.rotation.z = 0;
      put(ledGeo([{ z: wz - 0.1, y: wy + 0.003, w: 0.01, x: sx * (wx + 0.02) }, { z: wz + 0.11, y: wy + 0.015, w: 0.01, x: sx * (wx + 0.13) }], wz - 0.09, wz + 0.1, 0, 0, 0.004, 0), M.glow);
    }
  }
  // sirip ekor
  if (look.fin === 'sirip' && G.fin) {
    const [fz, fy] = G.fin;
    put(loftGeo([{ z: fz - 0.14, y: fy, w: 0.012, t: 0.004 }, { z: fz, y: fy + 0.06, w: 0.016, t: 0.06, b: 0.02, p: 2.2 }, { z: fz + 0.12, y: fy + 0.1, w: 0.014, t: 0.05, b: 0.04 }, { z: fz + 0.16, y: fy + 0.12, w: 0.004, t: 0.004 }], 8, 3), M.carbon);
    put(ledGeo([{ z: fz - 0.12, y: fy + 0.01, w: 0.001, t: 0.001 }, { z: fz + 0.15, y: fy + 0.17, w: 0.001, t: 0.001 }], fz - 0.11, fz + 0.14, Math.PI / 2, Math.PI / 2, 0.004, 0), M.glow);
  }
  // lampu kolong
  if (look.glow === 'kolong' && !cock) {
    GLOW_TEX = GLOW_TEX || glowTex();
    const gm = new T.Mesh(new T.PlaneGeometry(1.2, 2.3), new T.MeshBasicMaterial({ map: GLOW_TEX, color: hexOf('accent', look.accent), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
    gm.rotation.x = -Math.PI / 2; gm.position.y = 0.025; gm.renderOrder = 2; outer.add(gm);
  }
  // bayangan
  if (!cock) {
    SH_TEX = SH_TEX || shadowTex();
    const sm = new T.Mesh(new T.PlaneGeometry(0.9, 2.3), new T.MeshBasicMaterial({ map: SH_TEX, transparent: true, depthWrite: false }));
    sm.rotation.x = -Math.PI / 2; sm.position.y = 0.02; sm.renderOrder = 1; outer.add(sm);
  }

  // pengendara
  const hip = V(0, sy + 0.1, sz);
  const barC = V(0, by, bz), toBar = barC.clone().sub(hip).normalize();
  const sh = hip.clone().add(V(0, 1, 0).lerp(toBar, G.tuck * 0.7).normalize().multiplyScalar(0.5));
  const neck = V(0, 1, 0).lerp(V(0, 0, -1), G.tuck * 0.6).normalize();
  const headC = sh.clone().addScaledVector(neck, 0.2);
  // mata kamera orang pertama: di belakang setang, sedikit lebih rendah kalau posisi menunduk
  const eye = V(0, by + 0.42 - 0.12 * G.tuck, bz + 0.64);
  const rider = new T.Group(); g.add(rider); rider.visible = o.rider !== false;
  const arms = new T.Group(); steer.add(arms); arms.visible = o.rider !== false;
  for (const sx of [-1, 1]) {
    const grip = V(sx * (bh - 0.05), by, bz), shoulder = sh.clone().add(V(sx * 0.18, -0.02, 0));
    const elbow = cock ? grip.clone().add(V(sx * 0.07, 0.06, 0.26)) : shoulder.clone().lerp(grip, 0.55).add(V(sx * 0.09, -0.05, 0.02));
    if (!cock) rod(rider, shoulder, elbow, 0.055, M.suit, 10);
    rod(arms, rel(elbow), rel(grip), 0.047, M.suit, 10, 0.04);
    rod(arms, rel(elbow.clone().lerp(grip, 0.25)), rel(elbow.clone().lerp(grip, 0.7)), 0.05, M.suit2, 10, 0.045);
    ball(arms, rel(grip.clone().add(V(0, 0.01, 0.01))), 0.045, M.suit, 1.0, 0.85, 1.3);
    if (!G.real) ball(arms, rel(grip.clone().add(V(0, 0.04, -0.005))), 0.03, M.glow, 1.2, 0.4, 1.2);
    if (!cock) {
      const hp = hip.clone().add(V(sx * 0.12, 0, 0)), foot = V(sx * 0.17, G.peg[0], G.peg[1]);
      const knee = V(sx * 0.25, (hp.y + foot.y) / 2 + 0.2, Math.min(hp.z, foot.z) - 0.22);
      const legM = G.real ? M.jeans : M.suit;
      rod(rider, hp, knee, 0.08, legM, 10, 0.07); rod(rider, knee, foot, 0.06, legM, 10, 0.05);
      ball(rider, knee, 0.06, G.real ? legM : M.suit2, 1, 1, 1.1);
      ball(rider, foot.clone().add(V(0, 0.02, -0.06)), 0.055, M.rubber, 0.8, 0.7, 1.8);
      rod(rider, V(sx * 0.17, G.peg[0] - 0.02, G.peg[1] - 0.05), V(sx * 0.12, G.peg[0] - 0.02, G.peg[1] + 0.05), 0.012, M.metal, 6);
      ball(rider, shoulder, 0.075, M.suit2, 1, 0.8, 1);
    }
  }
  if (!cock) {
    rod(rider, hip, sh, 0.15, M.suit, 14, 0.13);
    ball(rider, hip, 0.15, M.suit, 1.15, 0.8, 1);
    ball(rider, sh, 0.16, M.suit, 1.25, 0.7, 0.95);
    // punuk aerodinamis di punggung (hanya motor konsep)
    if (!G.real) {
    const hump = ball(rider, sh.clone().lerp(hip, 0.25).add(V(0, 0.09, 0.05)), 0.12, M.suit2, 0.8, 0.45, 1.3); hump.lookAt(hip.clone().add(V(0, 0.09, 0.05)));
    rod(rider, sh.clone().lerp(hip, 0.1).add(V(0, 0.13, 0)), sh.clone().lerp(hip, 0.7).add(V(0, 0.12, 0)), 0.008, M.glow, 6);
    }
    const helm = ball(rider, headC, 0.145, M.helm, 1, 1.02, 1.12);
    const vis = new T.Mesh(new T.SphereGeometry(0.148, 18, 10, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.26), M.visor);
    vis.scale.set(1, 1.02, 1.12); vis.position.copy(headC); rider.add(vis);
    if (!G.real) { const fin = new T.Mesh(new T.BoxGeometry(0.012, 0.04, 0.16), M.glow); fin.position.copy(headC).add(V(0, 0.14, 0.05)); rider.add(fin); }
    else { const nk = ball(rider, sh.clone().addScaledVector(neck, 0.08), 0.05, M.skin); nk.scale.set(1, 1.2, 1); }
    helm.userData.head = true;
  }

  // status
  outer.userData = { lean: g, steer, spins, R: G.R, RR, eye, mats: M, id };
  if (cock) outer.traverse(m => { if (m.material) m.material.fog = false; m.renderOrder = 10; });
  return outer;
}
function dispose(obj) {
  if (!obj) return;
  obj.traverse(m => {
    if (m.geometry) m.geometry.dispose();
    if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => x.dispose());
  });
}

window.NGEBUT_BIKES = { BIKES, OPT, SLOT_NAMES, DEFAULT_LOOK, lookFor, opt, stats, build, dispose, initEnv };
})();
