/* Ngebut Malang — balap motor FPV di jalan asli Kota Malang (data OpenStreetMap). */
(function () {
'use strict';
const $ = (id) => document.getElementById(id);
if (!window.THREE) { $('loading').textContent = 'Gagal memuat Three.js. Periksa koneksi internet lalu muat ulang halaman.'; return; }

const D = window.MAPDATA, LMS = window.LANDMARKS, ROUTES = window.ROUTES;
const TYPE_W = [16, 13, 11, 9, 7, 6, 5];
const TYPE_HW = TYPE_W.map(w => w / 2);
const TYPE_COLOR = [0x2f3237, 0x2f3237, 0x34373c, 0x393c41, 0x414448, 0x45474b, 0x4a4c50];
const TYPE_COST = [1, 1, 1.05, 1.2, 1.5, 1.9, 2.8];
const G = 9.81;

let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function proj(lat, lon) { return [(lon - D.origin[1]) * D.kx, -(lat - D.origin[0]) * D.kz]; }
const nextFrame = () => new Promise(r => setTimeout(r, 0));

/* =========================================================
   1. MAP DATA
   ========================================================= */
const NXY = new Float32Array(D.nodes);
const NN = NXY.length / 2;
const W = D.ways; // [type, nameIdx, oneway, [nodeIds]]
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (let i = 0; i < NN; i++) {
  const x = NXY[2 * i], z = NXY[2 * i + 1];
  if (x < minX) minX = x; if (x > maxX) maxX = x; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
}
minX -= 150; minZ -= 150; maxX += 150; maxZ += 150;

// segments
const SA = [], SB = [], SW = [];
W.forEach((w, wi) => { const ids = w[3]; for (let k = 0; k < ids.length - 1; k++) { SA.push(ids[k]); SB.push(ids[k + 1]); SW.push(wi); } });
const NS = SA.length;
const SC = 40, sgW = Math.ceil((maxX - minX) / SC) + 1, sgH = Math.ceil((maxZ - minZ) / SC) + 1;
const segCells = new Array(sgW * sgH);
for (let s = 0; s < NS; s++) {
  const a = SA[s], b = SB[s], hw = TYPE_HW[W[SW[s]][0]];
  const x0 = Math.min(NXY[2 * a], NXY[2 * b]) - hw, x1 = Math.max(NXY[2 * a], NXY[2 * b]) + hw;
  const z0 = Math.min(NXY[2 * a + 1], NXY[2 * b + 1]) - hw, z1 = Math.max(NXY[2 * a + 1], NXY[2 * b + 1]) + hw;
  for (let cz = Math.floor((z0 - minZ) / SC); cz <= Math.floor((z1 - minZ) / SC); cz++)
    for (let cx = Math.floor((x0 - minX) / SC); cx <= Math.floor((x1 - minX) / SC); cx++) {
      const k = cz * sgW + cx; (segCells[k] || (segCells[k] = [])).push(s);
    }
}
const NR = { d: 0, edge: 0, seg: -1, px: 0, pz: 0, tx: 1, tz: 0, hw: 0, way: -1 };
function nearestRoad(x, z, rad) {
  rad = rad || 40;
  NR.seg = -1; NR.d = Infinity; NR.edge = Infinity;
  const r = Math.ceil(rad / SC), ccx = Math.floor((x - minX) / SC), ccz = Math.floor((z - minZ) / SC);
  for (let dz = -r; dz <= r; dz++) {
    const cz = ccz + dz; if (cz < 0 || cz >= sgH) continue;
    for (let dx = -r; dx <= r; dx++) {
      const cx = ccx + dx; if (cx < 0 || cx >= sgW) continue;
      const list = segCells[cz * sgW + cx]; if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const s = list[i], a = SA[s], b = SB[s];
        const ax = NXY[2 * a], az = NXY[2 * a + 1], vx = NXY[2 * b] - ax, vz = NXY[2 * b + 1] - az;
        const L2 = vx * vx + vz * vz;
        const t = L2 > 0 ? clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1) : 0;
        const qx = ax + vx * t, qz = az + vz * t, d = Math.hypot(x - qx, z - qz);
        const hw = TYPE_HW[W[SW[s]][0]], e = d - hw;
        if (e < NR.edge) {
          const L = Math.sqrt(L2) || 1;
          NR.edge = e; NR.d = d; NR.seg = s; NR.px = qx; NR.pz = qz; NR.tx = vx / L; NR.tz = vz / L; NR.hw = hw; NR.way = SW[s];
        }
      }
    }
  }
  return NR;
}

// graph (CSR)
const deg = new Int32Array(NN);
for (let s = 0; s < NS; s++) { deg[SA[s]]++; deg[SB[s]]++; }
const adjStart = new Int32Array(NN + 1);
for (let i = 0; i < NN; i++) adjStart[i + 1] = adjStart[i] + deg[i];
const adjTo = new Int32Array(adjStart[NN]), adjLen = new Float32Array(adjStart[NN]), adjType = new Uint8Array(adjStart[NN]);
{
  const cur = adjStart.slice(0, NN);
  for (let s = 0; s < NS; s++) {
    const a = SA[s], b = SB[s], t = W[SW[s]][0];
    const L = Math.hypot(NXY[2 * a] - NXY[2 * b], NXY[2 * a + 1] - NXY[2 * b + 1]);
    adjTo[cur[a]] = b; adjLen[cur[a]] = L; adjType[cur[a]++] = t;
    adjTo[cur[b]] = a; adjLen[cur[b]] = L; adjType[cur[b]++] = t;
  }
}
// largest connected component
const comp = new Int32Array(NN).fill(-1);
let mainComp = 0;
{
  let best = 0, c = 0; const stack = [];
  for (let i = 0; i < NN; i++) {
    if (comp[i] >= 0 || deg[i] === 0) continue;
    let size = 0; stack.push(i); comp[i] = c;
    while (stack.length) {
      const u = stack.pop(); size++;
      for (let e = adjStart[u]; e < adjStart[u + 1]; e++) { const v = adjTo[e]; if (comp[v] < 0) { comp[v] = c; stack.push(v); } }
    }
    if (size > best) { best = size; mainComp = c; }
    c++;
  }
}
function nearestMainNode(x, z, maxType) {
  if (maxType === undefined) maxType = 6;
  for (const rad of [40, 120, 400, 1200]) {
    let best = -1, bd = Infinity;
    const r = Math.ceil(rad / SC), ccx = Math.floor((x - minX) / SC), ccz = Math.floor((z - minZ) / SC);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const cx = ccx + dx, cz = ccz + dz; if (cx < 0 || cz < 0 || cx >= sgW || cz >= sgH) continue;
      const list = segCells[cz * sgW + cx]; if (!list) continue;
      for (const s of list) {
        if (W[SW[s]][0] > maxType) continue;
        for (const n of [SA[s], SB[s]]) {
          if (comp[n] !== mainComp) continue;
          const d = Math.hypot(NXY[2 * n] - x, NXY[2 * n + 1] - z);
          if (d < bd) { bd = d; best = n; }
        }
      }
    }
    if (best >= 0) return best;
  }
  return 0;
}
function astar(s, t) {
  if (s === t) return [s];
  const g = new Float64Array(NN).fill(Infinity), prev = new Int32Array(NN).fill(-1), closed = new Uint8Array(NN);
  const hk = [], hn = [];
  const tx = NXY[2 * t], tz = NXY[2 * t + 1];
  const push = (n, k) => {
    let i = hk.length; hk.push(k); hn.push(n);
    while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break;[hk[p], hk[i]] = [hk[i], hk[p]];[hn[p], hn[i]] = [hn[i], hn[p]]; i = p; }
  };
  const pop = () => {
    const n = hn[0], lk = hk.pop(), ln = hn.pop();
    if (hk.length) {
      hk[0] = lk; hn[0] = ln; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < hk.length && hk[l] < hk[m]) m = l; if (r < hk.length && hk[r] < hk[m]) m = r;
        if (m === i) break;[hk[m], hk[i]] = [hk[i], hk[m]];[hn[m], hn[i]] = [hn[i], hn[m]]; i = m;
      }
    }
    return n;
  };
  g[s] = 0; push(s, 0);
  while (hk.length) {
    const u = pop(); if (closed[u]) continue; closed[u] = 1; if (u === t) break;
    for (let e = adjStart[u]; e < adjStart[u + 1]; e++) {
      const v = adjTo[e]; if (closed[v]) continue;
      const ng = g[u] + adjLen[e] * TYPE_COST[adjType[e]];
      if (ng < g[v]) { g[v] = ng; prev[v] = u; push(v, ng + Math.hypot(NXY[2 * v] - tx, NXY[2 * v + 1] - tz)); }
    }
  }
  if (prev[t] < 0) return null;
  const path = []; for (let n = t; n >= 0; n = prev[n]) { path.push(n); if (n === s) break; }
  return path.reverse();
}

/* =========================================================
   2. RENDERER / SCENE
   ========================================================= */
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
const FOG_COLOR = 0xcdd7dc;
scene.background = new THREE.Color(0x8fbfe6);
scene.fog = new THREE.Fog(FOG_COLOR, 90, 850);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 3200);
camera.rotation.order = 'YXZ';
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xdde9ff, 0x5f6852, 0.8));
const sun = new THREE.DirectionalLight(0xfff0d8, 0.85); sun.position.set(300, 600, 150); scene.add(sun);

let gfx = 'high', viewDist = 850;
function applyGfx() {
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(gfx === 'high' ? Math.min(dpr, 1.5) : Math.min(dpr, 1) * 0.75);
  viewDist = gfx === 'high' ? 850 : 480;
  scene.fog.near = gfx === 'high' ? 90 : 60; scene.fog.far = viewDist;
  onResize();
}
function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  // HP tegak: setang & dasbor diturunkan sedikit supaya jalan di depan lebih terlihat
  placeCockpit();
}
window.addEventListener('resize', onResize);

/* ---------- sky with Malang's mountains ---------- */
function buildSky() {
  const cw = 2048, ch = 512, c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const x = c.getContext('2d');
  const grd = x.createLinearGradient(0, 0, 0, ch / 2);
  grd.addColorStop(0, '#8fbfe6'); grd.addColorStop(1, '#cdd7dc');
  x.fillStyle = grd; x.fillRect(0, 0, cw, ch);
  x.fillStyle = '#cdd7dc'; x.fillRect(0, ch / 2, cw, ch / 2);
  const hz = ch / 2;
  const uOf = b => (((180 - b) / 360) % 1 + 1) % 1 * cw;
  function mountain(bearing, widthDeg, height, color, shape) {
    const cx = uOf(bearing), half = widthDeg / 360 * cw / 2;
    for (const off of [-cw, 0, cw]) {
      x.beginPath(); x.moveTo(cx - half + off, hz);
      for (let i = 0; i <= 60; i++) {
        const t = i / 60 * 2 - 1;
        let h = shape === 'flat' ? Math.max(0, 1 - Math.pow(Math.abs(t), 6)) * 0.55 + Math.max(0, 1 - Math.abs(t) * 1.4) * 0.1
          : Math.pow(Math.max(0, 1 - Math.abs(t)), shape === 'cone' ? 1.25 : 1.8);
        h += Math.sin(i * 1.7 + bearing) * 0.025;
        x.lineTo(cx + t * half + off, hz - Math.max(0, h) * height);
      }
      x.lineTo(cx + half + off, hz); x.closePath(); x.fillStyle = color; x.fill();
    }
  }
  // distant ring of hills
  for (let b = 0; b < 360; b += 9) mountain(b, 26, 10 + (Math.sin(b * 0.7) + 1) * 8, '#aab8c2', 'round');
  mountain(255, 34, 52, '#93a5b3', 'round');   // Kawi
  mountain(278, 30, 64, '#8b9eae', 'round');   // Butak / Panderman
  mountain(335, 48, 92, '#869aab', 'round');   // Arjuno-Welirang
  mountain(70, 50, 48, '#95a6b4', 'flat');     // Tengger / Bromo
  mountain(112, 30, 98, '#8597a8', 'cone');    // Semeru
  // Semeru smoke
  x.fillStyle = 'rgba(240,240,240,.55)';
  const sx = uOf(112); x.beginPath(); x.ellipse(sx + 12, hz - 104, 16, 7, 0, 0, Math.PI * 2); x.fill();
  const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.CylinderGeometry(2600, 2600, 2400, 64, 1, true);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(geo, mat); sky.renderOrder = -20; sky.frustumCulled = false;
  scene.add(sky); return sky;
}
const sky = buildSky();

/* =========================================================
   3. GROUND LAYERS (roads, sidewalks, green, rail, river)
   ========================================================= */
function groundMesh(pos, color, order, opts) {
  opts = opts || {};
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (opts.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(opts.uv, 2));
  if (opts.colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(opts.colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    color, side: THREE.DoubleSide, depthWrite: false, vertexColors: !!opts.colors,
    transparent: !!opts.transparent, opacity: opts.opacity === undefined ? 1 : opts.opacity, map: opts.map || null
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false;
  scene.add(m); return m;
}
// ribbon between lateral offsets oL..oR along polyline xs/zs
function ribbon(out, xs, zs, oL, oR, y, uvOut, uvScale) {
  const n = xs.length; if (n < 2) return;
  const Lx = new Float32Array(n), Lz = new Float32Array(n), Rx = new Float32Array(n), Rz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let nx = 0, nz = 0, n0x = 0, n0z = 0;
    if (i > 0) { const dx = xs[i] - xs[i - 1], dz = zs[i] - zs[i - 1], l = Math.hypot(dx, dz) || 1; n0x = -dz / l; n0z = dx / l; nx += n0x; nz += n0z; }
    if (i < n - 1) { const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i], l = Math.hypot(dx, dz) || 1; const ax = -dz / l, az = dx / l; nx += ax; nz += az; if (i === 0) { n0x = ax; n0z = az; } }
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const sc = 1 / Math.max(0.5, nx * n0x + nz * n0z);
    Lx[i] = xs[i] + nx * oL * sc; Lz[i] = zs[i] + nz * oL * sc; Rx[i] = xs[i] + nx * oR * sc; Rz[i] = zs[i] + nz * oR * sc;
  }
  let cum = 0;
  for (let i = 0; i < n - 1; i++) {
    out.push(Lx[i], y, Lz[i], Rx[i], y, Rz[i], Lx[i + 1], y, Lz[i + 1], Rx[i], y, Rz[i], Rx[i + 1], y, Rz[i + 1], Lx[i + 1], y, Lz[i + 1]);
    if (uvOut) {
      const seg = Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]);
      const u0 = cum / uvScale, u1 = (cum + seg) / uvScale; cum += seg;
      uvOut.push(u0, 0, u0, 1, u1, 0, u0, 1, u1, 1, u1, 0);
    }
  }
}
function disc(out, x, z, r, y, segs) {
  segs = segs || 14;
  for (let i = 0; i < segs; i++) {
    const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2;
    out.push(x, y, z, x + Math.cos(a0) * r, y, z + Math.sin(a0) * r, x + Math.cos(a1) * r, y, z + Math.sin(a1) * r);
  }
}
function wayPts(w) {
  const ids = w[3], xs = new Array(ids.length), zs = new Array(ids.length);
  for (let i = 0; i < ids.length; i++) { xs[i] = NXY[2 * ids[i]]; zs[i] = NXY[2 * ids[i] + 1]; }
  return [xs, zs];
}
function flatPts(arr) { const xs = [], zs = []; for (let i = 0; i < arr.length; i += 2) { xs.push(arr[i]); zs.push(arr[i + 1]); } return [xs, zs]; }

const MEDIANS = []; // [x, z, lebar, tx, tz, nama jalan]
function buildGround() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000),
    new THREE.MeshBasicMaterial({ color: 0x7c8869, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -15; ground.frustumCulled = false; scene.add(ground);

  // green areas
  const gpos = [], gcol = [];
  for (const poly of D.green) {
    const [xs, zs] = flatPts(poly); if (xs.length < 4) continue;
    const contour = []; for (let i = 0; i < xs.length - 1; i++) contour.push(new THREE.Vector2(xs[i], zs[i]));
    let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch (e) { continue; }
    const shade = 0.85 + rnd() * 0.2;
    for (const t of tris) for (const k of t) { gpos.push(contour[k].x, 0, contour[k].y); gcol.push(0.36 * shade, 0.52 * shade, 0.29 * shade); }
  }
  groundMesh(gpos, 0xffffff, -14, { colors: gcol });

  // river
  const rpos = []; for (const r of D.river) { const [xs, zs] = flatPts(r); ribbon(rpos, xs, zs, -5, 5, 0); }
  groundMesh(rpos, 0x4f7d96, -13);

  // sidewalks for bigger roads
  const spos = [];
  W.forEach(w => { if (w[0] <= 3) { const [xs, zs] = wayPts(w); ribbon(spos, xs, zs, -TYPE_HW[w[0]] - 2.2, TYPE_HW[w[0]] + 2.2, 0); } });
  groundMesh(spos, 0x9c9c94, -12);

  // roads per type (minor first so major roads draw on top)
  const isEnd = new Uint8Array(NN), bestType = new Uint8Array(NN).fill(9), bestHW = new Float32Array(NN);
  for (const w of W) {
    const ids = w[3]; isEnd[ids[0]] = 1; isEnd[ids[ids.length - 1]] = 1;
    for (const n of ids) { if (w[0] < bestType[n]) bestType[n] = w[0]; if (TYPE_HW[w[0]] > bestHW[n]) bestHW[n] = TYPE_HW[w[0]]; }
  }
  const per = [[], [], [], [], [], [], []];
  for (const w of W) { const [xs, zs] = wayPts(w); ribbon(per[w[0]], xs, zs, -TYPE_HW[w[0]], TYPE_HW[w[0]], 0); }
  for (let n = 0; n < NN; n++) if (deg[n] && (deg[n] >= 3 || isEnd[n])) disc(per[bestType[n]], NXY[2 * n], NXY[2 * n + 1], bestHW[n], 0);
  for (let t = 6; t >= 0; t--) groundMesh(per[t], TYPE_COLOR[t], -11 + (6 - t) * 0.1);

  // lane markings (dashed center line on big roads)
  const mpos = [];
  for (const w of W) {
    if (w[0] > 2) continue;
    const [xs, zs] = wayPts(w);
    let acc = 0;
    for (let i = 0; i < xs.length - 1; i++) {
      const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i], L = Math.hypot(dx, dz); if (L < 0.01) continue;
      const ux = dx / L, uz = dz / L, nx = -uz * 0.08, nz = ux * 0.08;
      let s = 0;
      while (s < L - 1e-3) {
        const ph = (acc + s) % 9;
        if (ph < 3) {
          const a = s, b = Math.min(L, s + (3 - ph));
          const ax = xs[i] + ux * a, az = zs[i] + uz * a, bx = xs[i] + ux * b, bz = zs[i] + uz * b;
          mpos.push(ax - nx, 0, az - nz, ax + nx, 0, az + nz, bx - nx, 0, bz - nz, ax + nx, 0, az + nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz);
          s = b;
        } else s = Math.min(L, s + (9 - ph));
      }
      acc += L;
    }
  }
  groundMesh(mpos, 0xe8e6dc, -9);

  // rail
  const rl = [], rr = [];
  for (const r of D.rail) {
    const [xs, zs] = flatPts(r);
    ribbon(rl, xs, zs, -1.8, 1.8, 0);
    ribbon(rr, xs, zs, -0.78, -0.66, 0); ribbon(rr, xs, zs, 0.66, 0.78, 0);
  }
  groundMesh(rl, 0x6e665e, -8.5);
  groundMesh(rr, 0x2b2b2b, -8.4);

  // ---- detail jalan seperti di Malang: garis tepi, trotoar cat hitam-putih, zebra cross ----
  const quad = (out, ax, az, bx, bz, nx, nz, o0, o1, y) => {
    out.push(ax + nx * o0, y, az + nz * o0, ax + nx * o1, y, az + nz * o1, bx + nx * o0, y, bz + nz * o0,
      ax + nx * o1, y, az + nz * o1, bx + nx * o1, y, bz + nz * o1, bx + nx * o0, y, bz + nz * o0);
  };
  const epos = [], kpos = [], kuv = [], zpos = [];
  const junc = n => deg[n] >= 3;
  for (let s = 0; s < NS; s++) {
    const t = W[SW[s]][0]; if (t > 3) continue;
    const a = SA[s], b = SB[s], hw = TYPE_HW[t];
    const ax0 = NXY[2 * a], az0 = NXY[2 * a + 1], bx0 = NXY[2 * b], bz0 = NXY[2 * b + 1];
    const L = Math.hypot(bx0 - ax0, bz0 - az0); if (L < 0.5) continue;
    const ux = (bx0 - ax0) / L, uz = (bz0 - az0) / L, nx = -uz, nz = ux;
    const ta = junc(a) ? bestHW[a] + 1.6 : 0, tb = junc(b) ? bestHW[b] + 1.6 : 0;
    if (L - ta - tb < 1) continue;
    const ax = ax0 + ux * ta, az = az0 + uz * ta, bx = bx0 - ux * tb, bz = bz0 - uz * tb, l2 = L - ta - tb;
    if (t <= 2) for (const sd of [1, -1]) quad(epos, ax, az, bx, bz, nx, nz, sd * (hw - 0.52), sd * (hw - 0.38), 0);
    // trotoar dicat hitam-putih (tekstur belang, 1 persegi per sisi)
    for (const sd of [1, -1]) { quad(kpos, ax, az, bx, bz, nx, nz, sd * hw, sd * (hw + 0.32), 0); const u1 = l2 / 2; kuv.push(0, 0, 0, 1, u1, 0, 0, 1, u1, 1, u1, 0); }
  }
  // zebra cross di simpang jalan besar
  const junctions = [];
  for (let n = 0; n < NN; n++) {
    if (!junc(n) || bestType[n] > 2) continue;
    junctions.push(n);
    const cx = NXY[2 * n], cz = NXY[2 * n + 1];
    for (let e = adjStart[n]; e < adjStart[n + 1]; e++) {
      const t = adjType[e]; if (t > 3) continue;
      const m = adjTo[e], L = adjLen[e], d0 = bestHW[n] + 1.9;
      if (L < d0 + 6) continue;
      const ux = (NXY[2 * m] - cx) / L, uz = (NXY[2 * m + 1] - cz) / L, nx = -uz, nz = ux, hw = TYPE_HW[t];
      const ax = cx + ux * d0, az = cz + uz * d0, bx = cx + ux * (d0 + 3), bz = cz + uz * (d0 + 3);
      for (let o = -hw + 0.4; o < hw - 0.4; o += 1.0) quad(zpos, ax, az, bx, bz, nx, nz, o, o + 0.5, 0);
    }
  }
  groundMesh(epos, 0xe8e6dc, -9);
  groundMesh(zpos, 0xeeece4, -9);
  const kc = document.createElement('canvas'); kc.width = 8; kc.height = 2; const kx = kc.getContext('2d');
  kx.fillStyle = '#ecece8'; kx.fillRect(0, 0, 4, 2); kx.fillStyle = '#222326'; kx.fillRect(4, 0, 4, 2);
  const kt = new THREE.CanvasTexture(kc); kt.wrapS = THREE.RepeatWrapping; kt.magFilter = THREE.NearestFilter; kt.anisotropy = 4;
  groundMesh(kpos, 0xffffff, -9.5, { uv: kuv, map: kt });
  // median taman di jalan dua jalur (dua jalan searah yang sejajar, mis. Jl. Besar Ijen)
  const mpos2 = [];
  W.forEach((w, wi) => {
    if (w[0] > 2 || w[2] !== 1) return;
    const [xs, zs] = wayPts(w), hw = TYPE_HW[w[0]];
    let L = 0; for (let i = 0; i < xs.length - 1; i++) L += Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]);
    for (let d = 3; d < L - 3; d += 6) {
      const p = sampleAt(xs, zs, d); if (!p) break;
      const [px, pz, tx, tz] = p;
      for (const side of [1, -1]) {
        const rx = -tz * side, rz = tx * side; let gap = -1, other = -1;
        for (let k = 0.6; k < 24; k += 0.6) {
          const nr = nearestRoad(px + rx * (hw + k), pz + rz * (hw + k), 30);
          if (nr.edge < 0) { if (nr.way !== wi && W[nr.way][2] === 1 && W[nr.way][0] <= 2 && nr.tx * tx + nr.tz * tz < -0.8) { gap = k; other = nr.way; } break; }
        }
        if (gap < 1.6 || other < wi) continue;
        const cx = px + rx * (hw + gap / 2), cz = pz + rz * (hw + gap / 2), hwM = gap / 2 - 0.35;
        quad(mpos2, cx - tx * 3.2, cz - tz * 3.2, cx + tx * 3.2, cz + tz * 3.2, rx, rz, -hwM, hwM, 0);
        MEDIANS.push([cx, cz, gap, tx, tz, w[1] >= 0 ? D.names[w[1]] : '']);
      }
    }
  });
  groundMesh(mpos2, 0x5f8a45, -10.2);
  return junctions;
}

/* =========================================================
   4. OCCUPANCY + COLLIDERS
   ========================================================= */
const OC = 2, ocW = Math.ceil((maxX - minX) / OC), ocH = Math.ceil((maxZ - minZ) / OC);
const occ = new Uint8Array(ocW * ocH);
function markSeg(ax, az, bx, bz, hw) {
  const x0 = Math.floor((Math.min(ax, bx) - hw - minX) / OC), x1 = Math.floor((Math.max(ax, bx) + hw - minX) / OC);
  const z0 = Math.floor((Math.min(az, bz) - hw - minZ) / OC), z1 = Math.floor((Math.max(az, bz) + hw - minZ) / OC);
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1;
  for (let cz = Math.max(0, z0); cz <= Math.min(ocH - 1, z1); cz++)
    for (let cx = Math.max(0, x0); cx <= Math.min(ocW - 1, x1); cx++) {
      const px = minX + (cx + 0.5) * OC, pz = minZ + (cz + 0.5) * OC;
      const t = clamp(((px - ax) * vx + (pz - az) * vz) / L2, 0, 1);
      if (Math.hypot(px - ax - vx * t, pz - az - vz * t) <= hw) occ[cz * ocW + cx] = 1;
    }
}
function obbIter(cx, cz, hw, hd, yaw, fn) {
  const c = Math.cos(yaw), s = Math.sin(yaw), r = Math.hypot(hw, hd);
  const x0 = Math.max(0, Math.floor((cx - r - minX) / OC)), x1 = Math.min(ocW - 1, Math.floor((cx + r - minX) / OC));
  const z0 = Math.max(0, Math.floor((cz - r - minZ) / OC)), z1 = Math.min(ocH - 1, Math.floor((cz + r - minZ) / OC));
  for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
    const dx = minX + (gx + 0.5) * OC - cx, dz = minZ + (gz + 0.5) * OC - cz;
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) <= hw && Math.abs(lz) <= hd) { if (fn(gz * ocW + gx)) return true; }
  }
  return false;
}
const testOBB = (cx, cz, hw, hd, yaw) => obbIter(cx, cz, hw, hd, yaw, i => occ[i] === 1);
const markOBB = (cx, cz, hw, hd, yaw) => obbIter(cx, cz, hw, hd, yaw, i => { occ[i] = 1; return false; });
function markDisc(x, z, r) {
  for (let gz = Math.max(0, Math.floor((z - r - minZ) / OC)); gz <= Math.min(ocH - 1, Math.floor((z + r - minZ) / OC)); gz++)
    for (let gx = Math.max(0, Math.floor((x - r - minX) / OC)); gx <= Math.min(ocW - 1, Math.floor((x + r - minX) / OC)); gx++)
      if (Math.hypot(minX + (gx + 0.5) * OC - x, minZ + (gz + 0.5) * OC - z) <= r) occ[gz * ocW + gx] = 1;
}
function occFree(x, z) { const gx = Math.floor((x - minX) / OC), gz = Math.floor((z - minZ) / OC); return gx >= 0 && gz >= 0 && gx < ocW && gz < ocH && occ[gz * ocW + gx] === 0; }
function pointInPoly(x, z, xs, zs) {
  let inside = false;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++)
    if ((zs[i] > z) !== (zs[j] > z) && x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]) inside = !inside;
  return inside;
}

// colliders: OBB (hd>=0) or circle (hd<0, radius=hw)
const COL = { x: [], z: [], hw: [], hd: [], c: [], s: [] };
const CC = 32, cgW = Math.ceil((maxX - minX) / CC) + 1, cgH = Math.ceil((maxZ - minZ) / CC) + 1;
const colCells = new Array(cgW * cgH);
function addCollider(x, z, hw, hd, yaw) {
  const i = COL.x.length;
  COL.x.push(x); COL.z.push(z); COL.hw.push(hw); COL.hd.push(hd); COL.c.push(Math.cos(yaw || 0)); COL.s.push(Math.sin(yaw || 0));
  const r = hd < 0 ? hw : Math.hypot(hw, hd);
  for (let gz = Math.floor((z - r - minZ) / CC); gz <= Math.floor((z + r - minZ) / CC); gz++)
    for (let gx = Math.floor((x - r - minX) / CC); gx <= Math.floor((x + r - minX) / CC); gx++) {
      if (gx < 0 || gz < 0 || gx >= cgW || gz >= cgH) continue;
      const k = gz * cgW + gx; (colCells[k] || (colCells[k] = [])).push(i);
    }
}
// push circle (x,z,R) out of colliders; returns {nx,nz,depth} of strongest contact or null
const HIT = { nx: 0, nz: 0, depth: 0 };
function collide(pos, R) {
  let hit = false; HIT.depth = 0;
  const gx = Math.floor((pos.x - minX) / CC), gz = Math.floor((pos.z - minZ) / CC);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const cx = gx + dx, cz = gz + dz; if (cx < 0 || cz < 0 || cx >= cgW || cz >= cgH) continue;
    const list = colCells[cz * cgW + cx]; if (!list) continue;
    for (const i of list) {
      const ox = pos.x - COL.x[i], oz = pos.z - COL.z[i];
      let nx, nz, depth;
      if (COL.hd[i] < 0) {
        const d = Math.hypot(ox, oz), rr = COL.hw[i] + R; if (d >= rr || d < 1e-6) continue;
        nx = ox / d; nz = oz / d; depth = rr - d;
      } else {
        const c = COL.c[i], s = COL.s[i], hw = COL.hw[i], hd = COL.hd[i];
        const lx = ox * c - oz * s, lz = ox * s + oz * c;
        const qx = clamp(lx, -hw, hw), qz = clamp(lz, -hd, hd);
        let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
        if (d >= R) continue;
        if (d < 1e-6) { // inside: push along shallowest axis
          const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
          if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; d = 0; depth = px + R; } else { ex = 0; ez = Math.sign(lz) || 1; d = 0; depth = pz + R; }
        } else { ex /= d; ez /= d; depth = R - d; }
        // local -> world: world = (lx*c + lz*s, -lx*s + lz*c)
        nx = ex * c + ez * s; nz = -ex * s + ez * c;
      }
      pos.x += nx * depth; pos.z += nz * depth; hit = true;
      if (depth > HIT.depth) { HIT.depth = depth; HIT.nx = nx; HIT.nz = nz; }
    }
  }
  return hit ? HIT : null;
}

/* =========================================================
   5. TEXT TEXTURES
   ========================================================= */
function textTexture(text, opts) {
  opts = opts || {};
  const w = opts.w || 1024, h = opts.h || 192, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = opts.bg || '#1d2433'; x.fillRect(0, 0, w, h);
  if (opts.border) { x.strokeStyle = opts.border; x.lineWidth = h * 0.06; x.strokeRect(0, 0, w, h); }
  let fs = h * (opts.scale || 0.56);
  x.font = `700 ${fs}px Rajdhani, Arial, sans-serif`;
  while (x.measureText(text).width > w * 0.92 && fs > 10) { fs -= 2; x.font = `700 ${fs}px Rajdhani, Arial, sans-serif`; }
  x.fillStyle = opts.fg || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2 + fs * 0.05);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function labelSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 128;
  const x = c.getContext('2d');
  x.font = '700 58px Rajdhani, Arial, sans-serif';
  const tw = Math.min(600, x.measureText(text).width + 50);
  const ox = (640 - tw) / 2;
  x.fillStyle = 'rgba(12,16,24,.85)'; x.beginPath();
  if (x.roundRect) x.roundRect(ox, 18, tw, 92, 18); else x.rect(ox, 18, tw, 92); x.fill();
  x.fillStyle = color; x.fillRect(ox, 18, 12, 92);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 320 + 6, 66, 560);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), fog: false, depthWrite: false, transparent: true }));
  sp.scale.set(30, 6, 1); sp.renderOrder = 5; return sp;
}

/* =========================================================
   6. LANDMARKS
   ========================================================= */
const lam = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra || {}));
const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
function box(parent, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(boxGeo, typeof mat === 'number' ? lam(mat) : mat);
  m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m;
}
function cyl(parent, r1, r2, h, x, y, z, mat, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 12), typeof mat === 'number' ? lam(mat) : mat);
  m.position.set(x, y + h / 2, z); parent.add(m); return m;
}
function signPlane(parent, text, bg, w, h, x, y, z, fg) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshLambertMaterial({ map: textTexture(text, { bg, fg: fg || '#fff', w: 1024, h: Math.round(1024 * h / w) }), side: THREE.DoubleSide }));
  m.position.set(x, y, z); parent.add(m); return m;
}
// world helper for OBB colliders of a group-local box
function placeLocal(lm, lx, lz) {
  const c = Math.cos(lm.yaw), s = Math.sin(lm.yaw);
  return [lm.x + lx * c + lz * s, lm.z - lx * s + lz * c];
}

const landmarkObjs = [];
function placeLandmarks() {
  const treeSpots = [];
  for (const lm of LMS) {
    let [x, z] = proj(lm.lat, lm.lon);
    lm.x = x; lm.z = z;
    const g = new THREE.Group();
    const signCol = lm.sign || '#1d4f91';
    if (lm.kind === 'street') {
      // find the named street, put an arch at its middle
      let best = null, bl = 0;
      W.forEach(w => { if (w[1] >= 0 && D.names[w[1]] === lm.street) { const [xs] = wayPts(w); if (xs.length > bl) { bl = xs.length; best = w; } } });
      if (best) { const mid = best[3][Math.floor(best[3].length / 2)]; x = NXY[2 * mid]; z = NXY[2 * mid + 1]; }
      const r = nearestRoad(x, z, 60);
      lm.x = x = r.px; lm.z = z = r.pz;
      lm.yaw = Math.atan2(-r.tz, r.tx); // local x along road… we want arch across: rotate 90°
      lm.yaw += Math.PI / 2;
      const span = r.hw + 1.6;
      g.position.set(x, 0, z); g.rotation.y = lm.yaw;
      for (const sx of [-span, span]) {
        box(g, 0.8, 6.2, 0.8, sx, 0, 0, 0xf5f0e1);
        const [wx, wz] = placeLocal(lm, sx, 0); addCollider(wx, wz, 0.5, -1);
      }
      box(g, span * 2 + 1.4, 1.2, 0.6, 0, 6.0, 0, lam(0x2e7d32));
      const s1 = signPlane(g, 'JL. LANGSEP', signCol, span * 2, 1.0, 0, 6.6, 0.32);
      const s2 = signPlane(g, 'JL. LANGSEP', signCol, span * 2, 1.0, 0, 6.6, -0.32); s2.rotation.y = Math.PI;
      lm.h = 9;
    } else if (lm.kind === 'square') {
      const r = nearestRoad(x, z, 120);
      const R = Math.max(25, r.edge - 4);
      lm.yaw = Math.atan2(-r.tz, r.tx);
      g.position.set(x, 0, z);
      // lawn + paths
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.9, R * 1.9), new THREE.MeshBasicMaterial({ color: 0x5f8f45, depthWrite: false }));
      lawn.rotation.x = -Math.PI / 2; lawn.rotation.z = lm.yaw; lawn.renderOrder = -13.5; g.add(lawn);
      const path1 = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.9, 4), new THREE.MeshBasicMaterial({ color: 0xbdb5a5, depthWrite: false }));
      path1.rotation.x = -Math.PI / 2; path1.rotation.z = lm.yaw; path1.renderOrder = -13.4; g.add(path1);
      const path2 = path1.clone(); path2.rotation.z = lm.yaw + Math.PI / 2; g.add(path2);
      // fountain
      cyl(g, 7, 7.4, 0.7, 0, 0, 0, 0xd9d4c7, 24);
      const water = new THREE.Mesh(new THREE.CircleGeometry(6.5, 24), lam(0x5aa0c8)); water.rotation.x = -Math.PI / 2; water.position.y = 0.72; g.add(water);
      cyl(g, 0.6, 1.0, 4, 0, 0.7, 0, 0xeeeeee);
      addCollider(x, z, 7.4, -1);
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * Math.PI * 2, rr = R * (0.55 + (i % 2) * 0.25);
        treeSpots.push([x + Math.cos(a) * rr, z + Math.sin(a) * rr, 1.7 + rnd() * 0.5, true]);
      }
      markDisc(x, z, R);
      lm.h = 10;
    } else if (lm.kind === 'monument') {
      const r = nearestRoad(x, z, 80);
      const R = clamp(r.edge - 1, 8, 40);
      g.position.set(x, 0, z); lm.yaw = 0;
      const lawn = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshBasicMaterial({ color: 0x5f8f45, depthWrite: false }));
      lawn.rotation.x = -Math.PI / 2; lawn.renderOrder = -13.5; g.add(lawn);
      const pond = new THREE.Mesh(new THREE.RingGeometry(R * 0.3, R * 0.75, 40), new THREE.MeshBasicMaterial({ color: 0x4f8fb8, depthWrite: false }));
      pond.rotation.x = -Math.PI / 2; pond.renderOrder = -13.4; g.add(pond);
      cyl(g, R * 0.3, R * 0.32, 1.2, 0, 0, 0, 0xcfc8b8, 24);
      box(g, 3.2, 2.5, 3.2, 0, 1.2, 0, 0xe8e4da);
      cyl(g, 0.35, 1.1, 16, 0, 3.7, 0, 0xf4f4f0, 8);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2, 8), lam(0xf4f4f0)); tip.position.set(0, 20.7, 0); g.add(tip);
      addCollider(x, z, R * 0.75, -1);
      markDisc(x, z, R);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; treeSpots.push([x + Math.cos(a) * R * 0.88, z + Math.sin(a) * R * 0.88, 0.9, true]); }
      lm.h = 22;
    } else {
      // building-type landmark
      const dims = {
        mall: [lm.w || 60, lm.d || 45, lm.h || 20], bank: [40, 26, 15], campus: [46, 20, 16],
        station: [64, 16, 9], shop: [lm.w || 12, lm.d || 14, lm.h || 9]
      }[lm.kind];
      let [w, d, h] = dims;
      const gateSpace = lm.kind === 'campus' ? 12 : lm.kind === 'bank' ? 4 : 0;
      const r0 = nearestRoad(x, z, 120);
      let nx = x - r0.px, nz = z - r0.pz; let nl = Math.hypot(nx, nz);
      if (nl < 0.5) { nx = -r0.tz; nz = r0.tx; nl = 1; }
      nx /= nl; nz /= nl;
      const rpx = r0.px, rpz = r0.pz, rhw = r0.hw, rtx = r0.tx, rtz = r0.tz;
      let ok = false, slide = 0;
      for (let attempt = 0; attempt < 12 && !ok; attempt++) {
        const need = rhw + 2.5 + gateSpace + d / 2;
        const dist = Math.max(nl, need);
        x = rpx + nx * dist + rtx * slide; z = rpz + nz * dist + rtz * slide;
        lm.yaw = Math.atan2(-nx, -nz);
        // don't overlap a previously placed landmark: slide along the road
        if (testOBB(x, z, w / 2 + 1, d / 2 + 1, lm.yaw)) { slide = slide <= 0 ? -slide + w * 0.6 + 4 : -slide; continue; }
        ok = true;
        const c = Math.cos(lm.yaw), s = Math.sin(lm.yaw);
        for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0], [0, d / 2], [-w / 2, 0], [w / 2, 0]]) {
          const px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
          if (nearestRoad(px, pz, 60).edge < 0.8) { ok = false; break; }
        }
        if (!ok) { w *= 0.82; d *= 0.82; if (attempt > 3) h *= 0.9; }
      }
      lm.x = x; lm.z = z; lm.h = h;
      g.position.set(x, 0, z); g.rotation.y = lm.yaw;
      const bodyCol = new THREE.Color(lm.color || '#e9e4da');
      if (lm.kind === 'mall') {
        box(g, w, h, d, 0, 0, 0, lam(bodyCol));
        box(g, w + 0.3, h * 0.28, d + 0.3, 0, h * 0.45, 0, lam(0x3d5566));
        box(g, w * 0.3, 0.5, 2.4, 0, 4.5, d / 2 + 1.2, lam(signCol));
        box(g, w * 0.3, 4.3, 0.2, 0, 0, d / 2 + 0.1, lam(0x26323c));
        signPlane(g, lm.name.replace(/\s*\(.*\)/, '').toUpperCase(), signCol, w * 0.75, Math.min(5, h * 0.2), 0, h * 0.82, d / 2 + 0.2);
      } else if (lm.kind === 'bank') {
        box(g, w, h, d, 0, 0, 0, lam(0xf2efe6));
        box(g, w * 0.7, 2, 4, 0, h - 2, d / 2 + 2, lam(0xe6e1d4));
        for (let i = 0; i < 8; i++) cyl(g, 0.5, 0.55, h - 2, -w * 0.3 + i * (w * 0.6 / 7), 0, d / 2 + 3.5, 0xffffff);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(0x8c6d4f)); dome.position.set(0, h, 0); g.add(dome);
        signPlane(g, 'BANK INDONESIA', signCol, w * 0.6, 2.2, 0, h - 1, d / 2 + 4.05);
      } else if (lm.kind === 'campus') {
        box(g, w, h, d, 0, 0, 0, lam(bodyCol));
        for (let f = 1; f < 4; f++) box(g, w + 0.2, 0.25, d + 0.2, 0, f * h / 4, 0, lam(0xbdb7aa));
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 * 0.98, 7, 4), lam(new THREE.Color(signCol)));
        roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.41, 1, d / Math.hypot(w, d) * 1.41); roof.position.y = h + 3.5; g.add(roof);
        // gate near road
        const gz = d / 2 + gateSpace - 1.5;
        for (const sx of [-8, 8]) { box(g, 1.4, 6, 1.4, sx, 0, gz, 0x9e9e9e); const [wx, wz] = placeLocal(lm, sx, gz); addCollider(wx, wz, 0.8, -1); }
        box(g, 18, 1.6, 1, 0, 6, gz, lam(new THREE.Color(signCol)));
        signPlane(g, lm.name.toUpperCase(), signCol, 16.5, 1.4, 0, 6.8, gz + 0.55);
        signPlane(g, lm.name.toUpperCase(), signCol, Math.min(w * 0.8, 30), 2.4, 0, h * 0.62, d / 2 + 0.15);
      } else if (lm.kind === 'station') {
        box(g, w, h, d, 0, 0, 0, lam(0xf3efe4));
        const roof = new THREE.Mesh(prismGeo, lam(0x5d4037)); roof.scale.set(w + 1.5, 4, d + 2); roof.position.y = h; g.add(roof);
        box(g, 8, h + 7, 8, -w * 0.25, 0, 1, lam(0xf3efe4));
        signPlane(g, 'STASIUN MALANG KOTA BARU', signCol, w * 0.6, 2.2, 0, h - 1.6, d / 2 + 0.15);
      } else { // shop
        const cols = ['#e9e4da', '#f2ece0', '#dfe5e8', '#efe3d3'];
        box(g, w, h, d, 0, 0, 0, lam(lm.color || cols[Math.floor(rnd() * cols.length)]));
        box(g, w * 0.9, 3.2, 0.2, 0, 0, d / 2 + 0.1, lam(0x223040));
        box(g, w, 0.2, 2.4, 0, 3.4, d / 2 + 1.2, lam(new THREE.Color(signCol)));
        signPlane(g, lm.name.replace(/\s*\(.*\)/, '').toUpperCase(), signCol, w * 0.98, 2.4, 0, h - 1.6, d / 2 + 0.2,
          signCol === '#f9a825' || signCol === '#ff6d00' ? '#111' : '#fff');
      }
      addCollider(x, z, w / 2, d / 2, lm.yaw);
      markOBB(x, z, w / 2 + 3, d / 2 + 3 + gateSpace / 2, lm.yaw);
    }
    // label + beacon
    const sp = labelSprite((lm.approx ? '≈ ' : '') + lm.name, lm.sign || lm.color || '#ffb300');
    sp.position.set(lm.x, (lm.h || 10) + 7 + (landmarkObjs.length % 3) * 4, lm.z); scene.add(sp);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 140, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(lm.sign || '#ffb300'), transparent: true, opacity: 0.35, fog: false, depthWrite: false }));
    beacon.position.set(lm.x, 70 + (lm.h || 10), lm.z); scene.add(beacon);
    scene.add(g);
    landmarkObjs.push({ lm, sprite: sp, beacon });
  }
  return treeSpots;
}
// unit triangular prism, ridge along X
const prismGeo = (() => {
  const v = [
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0,
    0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 0, 0.5, -0.5, 1, 0, 0.5, 1, 0,
    -0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 1, 0,
    0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 1, 0
  ];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
})();

/* =========================================================
   7. GENERIC CITY (buildings, roofs, trees) in tiles
   ========================================================= */
const TILE = 300;
const tiles = new Map();
function tileOf(x, z) {
  const tx = Math.floor((x - minX) / TILE), tz = Math.floor((z - minZ) / TILE), k = tz * 1000 + tx;
  let t = tiles.get(k);
  if (!t) { t = { cx: minX + (tx + 0.5) * TILE, cz: minZ + (tz + 0.5) * TILE, b: [], r: [], t: [], u: [], l: [], s: [], p: [], g: [], w: [], meshes: [] }; tiles.set(k, t); }
  return t;
}
// ruko & rumah di Malang: banyak cat krem, putih, dan pastel (hijau mint, kuning, biru muda, salem)
const BLD_COLORS = ['#cfc9bd', '#d6d0c3', '#c2c6c1', '#c9bfaf', '#d3cbbd', '#c6bcab', '#d2d4cc', '#e9e4d6', '#e8d9a8', '#bcd4c0', '#a9c6d8', '#e7c3a5', '#dcc0c8', '#f0eee6', '#d8c98f'].map(c => new THREE.Color(c));
// papan nama toko: warna-warna mencolok khas pinggir jalan
const SIGN_COLORS = ['#c62828', '#1565c0', '#f9a825', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f', '#d81b60', '#fdd835', '#e53935', '#0d47a1', '#ffffff'].map(c => new THREE.Color(c));
// rumah kolonial Belanda di kawasan Ijen: putih & krem
const COLONIAL_COLORS = ['#f4f2ea', '#efe9da', '#ece6d2', '#f7f5ef'].map(c => new THREE.Color(c));
const PLATE_COLORS = ['#ffffff', '#fafafa', '#1f1f1f', '#fff59d'].map(c => new THREE.Color(c));
const ROOF_COLORS = ['#a8634a', '#9b5a43', '#b26f52', '#8c5a48', '#7d6a5e', '#a0715c'].map(c => new THREE.Color(c));
const TREE_COLORS = ['#4f7a3a', '#5a8443', '#476f35', '#628a48', '#3f6b33'].map(c => new THREE.Color(c));
// tabebuya berbunga yang sering ada di pinggir jalan Malang
const BLOOM_COLORS = ['#e48fb8', '#f0c23f', '#d97aa9'].map(c => new THREE.Color(c));
const ROOFTOP_COLORS = ['#9aa0a6', '#b7bcc1', '#7d8389', '#c9c3b6'].map(c => new THREE.Color(c));
let buildingCount = 0;

function addTree(x, z, s, big) {
  tileOf(x, z).t.push([x, z, s, TREE_COLORS[Math.floor(rnd() * TREE_COLORS.length)], big]);
  addCollider(x, z, 0.35 * s, -1);
}
function genCity(treeSpots, junctions) {
  // lampu lalu lintas di simpang jalan besar (tiang dengan lengan di atas jalan)
  for (const n of junctions || []) {
    const cx = NXY[2 * n], cz = NXY[2 * n + 1]; let k = 0;
    for (let e = adjStart[n]; e < adjStart[n + 1] && k < 2; e++) {
      const t = adjType[e]; if (t > 3 || adjLen[e] < 14) continue;
      const m = adjTo[e], L = adjLen[e], ux = (NXY[2 * m] - cx) / L, uz = (NXY[2 * m + 1] - cz) / L, hw = TYPE_HW[t];
      // di sisi kiri jalan yang masuk ke simpang (lalu lintas Indonesia lajur kiri)
      const nx = uz, nz = -ux, d0 = hw + 5;
      const x = cx + ux * d0 + nx * (hw + 1.1), z = cz + uz * d0 + nz * (hw + 1.1);
      tileOf(x, z).l.push([x, z, Math.atan2(nz, -nx), 1]); addCollider(x, z, 0.25, -1); k++;
    }
  }
  // median: palem raja di Jl. Ijen, pohon kecil & tabebuya di median lain
  const isIjen = nm => /Ijen/.test(nm || '');
  MEDIANS.forEach(([x, z, gap, tx, tz, nm], i) => {
    markDisc(x, z, gap / 2);
    if (isIjen(nm)) { if (i % 2 === 0) { tileOf(x, z).p.push([x, z, 0.9 + rnd() * 0.25]); addCollider(x, z, 0.3, -1); } }
    else if (gap > 2.6 && i % 2 === 0) { addTree(x, z, 0.55 + rnd() * 0.25, false); if (rnd() < 0.3) { const tl = tileOf(x, z).t; tl[tl.length - 1][3] = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]; } }
  });
  // tiang listrik beton + kabel di jalan sedang dan kecil (khas kampung & pinggir kota)
  const GAP_COL = ['#f2f1ea', '#c62828', '#2e7d32', '#f2c230', '#1e63b5', '#e6e2d6'].map(c => new THREE.Color(c)), GDARK = new THREE.Color('#2a2a2a');
  for (const w of W) {
    if (w[0] < 3) continue;
    const [xs, zs] = wayPts(w), hw = TYPE_HW[w[0]]; let prev = null;
    walk(xs, zs, 30, 38, (px, pz, tx, tz) => {
      const nx = -tz, nz = tx, x = px + nx * (hw + 0.55), z = pz + nz * (hw + 0.55);
      if (nearestRoad(x, z, 30).edge < 0.25) { prev = null; return; }
      const yaw = Math.atan2(-nz, nx); // lengan tiang melintang jalan
      const tl = tileOf(x, z); tl.l.push([x, z, yaw, 2]); addCollider(x, z, 0.18, -1);
      const top = [[x - nx * 0.55, 7.3, z - nz * 0.55], [x + nx * 0.55, 7.3, z + nz * 0.55], [x, 6.6, z]];
      if (prev && Math.hypot(prev.x - x, prev.z - z) < 46) {
        for (let k = 0; k < 3; k++) {
          const [ax, ay, az] = prev.top[k], [bx, by, bz] = top[k], sag = 0.55;
          for (let j = 0; j < 4; j++) {
            const t0 = j / 4, t1 = (j + 1) / 4, y0 = lerp(ay, by, t0) - sag * 4 * t0 * (1 - t0), y1 = lerp(ay, by, t1) - sag * 4 * t1 * (1 - t1);
            tl.w.push(lerp(ax, bx, t0), y0, lerp(az, bz, t0), lerp(ax, bx, t1), y1, lerp(az, bz, t1));
          }
        }
      }
      prev = { x, z, top };
    });
  }
  // gapura kampung di mulut gang yang keluar dari jalan besar
  for (let n = 0; n < NN; n++) {
    if (deg[n] < 3) continue;
    let major = 9; for (let e = adjStart[n]; e < adjStart[n + 1]; e++) major = Math.min(major, adjType[e]);
    if (major > 3) continue;
    const cx0 = NXY[2 * n], cz0 = NXY[2 * n + 1];
    for (let e = adjStart[n]; e < adjStart[n + 1]; e++) {
      const t = adjType[e]; if (t < 5 || adjLen[e] < 16 || rnd() > 0.55) continue;
      const m = adjTo[e], L = adjLen[e], ux = (NXY[2 * m] - cx0) / L, uz = (NXY[2 * m + 1] - cz0) / L, nx = -uz, nz = ux;
      const d = TYPE_HW[major] + 5.5, cx = cx0 + ux * d, cz = cz0 + uz * d, half = TYPE_HW[t] + 0.75, yaw = Math.atan2(-nz, nx);
      const col = GAP_COL[Math.floor(rnd() * GAP_COL.length)], col2 = GAP_COL[Math.floor(rnd() * GAP_COL.length)], tl = tileOf(cx, cz);
      for (const sd of [1, -1]) { const px = cx + nx * half * sd, pz = cz + nz * half * sd; tl.g.push([px, pz, 0.5, 3.5, 0.5, yaw, col, 0]); addCollider(px, pz, 0.3, -1); markDisc(px, pz, 1); }
      tl.g.push([cx, cz, half * 2 + 0.5, 0.5, 0.42, yaw, col, 3.4]);
      tl.g.push([cx, cz, Math.min(2.4, half), 0.55, 0.44, yaw, col2, 3.9]);
      tl.g.push([cx, cz, Math.min(2.0, half * 1.4), 0.3, 0.46, yaw, GDARK, 3.48]);
    }
  }
  // lampu jalan (PJU) di jalan besar
  for (const w of W) {
    if (w[0] > 2) continue;
    const [xs, zs] = wayPts(w), hw = TYPE_HW[w[0]]; let side = 1;
    walk(xs, zs, 34, 42, (px, pz, tx, tz) => {
      side = -side;
      const nx = -tz * side, nz = tx * side, x = px + nx * (hw + 0.9), z = pz + nz * (hw + 0.9);
      if (nearestRoad(x, z, 30).edge < 0.4) return;
      tileOf(x, z).l.push([x, z, Math.atan2(nz, -nx), 0]); addCollider(x, z, 0.2, -1);
    });
  }
  // roads + rail + river into occupancy
  for (let s = 0; s < NS; s++) {
    const a = SA[s], b = SB[s], t = W[SW[s]][0];
    markSeg(NXY[2 * a], NXY[2 * a + 1], NXY[2 * b], NXY[2 * b + 1], TYPE_HW[t] + (t <= 3 ? 2.4 : 0.9));
  }
  for (const r of D.rail) { const [xs, zs] = flatPts(r); for (let i = 0; i < xs.length - 1; i++) markSeg(xs[i], zs[i], xs[i + 1], zs[i + 1], 4); }
  for (const r of D.river) { const [xs, zs] = flatPts(r); for (let i = 0; i < xs.length - 1; i++) markSeg(xs[i], zs[i], xs[i + 1], zs[i + 1], 7); }
  // landmark trees
  for (const [x, z, s, big] of treeSpots) if (nearestRoad(x, z, 40).edge > 2) addTree(x, z, s, big);
  // green polygons: trees + block buildings
  const greens = D.green.map(p => flatPts(p));
  for (const [xs, zs] of greens) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < xs.length; i++) { x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); z0 = Math.min(z0, zs[i]); z1 = Math.max(z1, zs[i]); }
    const area = (x1 - x0) * (z1 - z0);
    const nTrees = Math.min(40, Math.floor(area / 500));
    for (let i = 0; i < nTrees; i++) {
      const x = lerp(x0, x1, rnd()), z = lerp(z0, z1, rnd());
      if (pointInPoly(x, z, xs, zs) && occFree(x, z)) { addTree(x, z, 0.9 + rnd() * 0.6, false); markDisc(x, z, 1.5); }
    }
    for (let gz = Math.max(0, Math.floor((z0 - minZ) / OC)); gz <= Math.min(ocH - 1, Math.floor((z1 - minZ) / OC)); gz++)
      for (let gx = Math.max(0, Math.floor((x0 - minX) / OC)); gx <= Math.min(ocW - 1, Math.floor((x1 - minX) / OC)); gx++)
        if (pointInPoly(minX + (gx + 0.5) * OC, minZ + (gz + 0.5) * OC, xs, zs)) occ[gz * ocW + gx] = 1;
  }
  // street trees on bigger roads
  for (const w of W) {
    if (w[0] > 3) continue;
    const [xs, zs] = wayPts(w), hw = TYPE_HW[w[0]];
    if (isIjen(w[1] >= 0 ? D.names[w[1]] : '')) {
      walk(xs, zs, 12, 15, (px, pz, tx, tz) => {
        for (const side of [1, -1]) {
          const x = px - tz * side * (hw + 1.3), z = pz + tx * side * (hw + 1.3);
          if (nearestRoad(x, z, 30).edge > 0.6 && occFree(x, z)) { tileOf(x, z).p.push([x, z, 0.85 + rnd() * 0.3]); addCollider(x, z, 0.3, -1); markDisc(x, z, 1); }
        }
      });
      continue;
    }
    walk(xs, zs, 16, 26, (px, pz, tx, tz) => {
      for (const side of [1, -1]) {
        if (rnd() < 0.35) continue;
        const x = px - tz * side * (hw + 1.4), z = pz + tx * side * (hw + 1.4);
        if (nearestRoad(x, z, 30).edge > 0.6) { addTree(x, z, 0.8 + rnd() * 0.5, false); if (rnd() < 0.12) { const tl = tileOf(x, z).t; tl[tl.length - 1][3] = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]; } }
      }
    });
  }
  // buildings along roads (major roads first)
  const order = W.map((w, i) => i).sort((a, b) => W[a][0] - W[b][0]);
  for (const wi of order) {
    const w = W[wi], t = w[0], hw = TYPE_HW[t], ijen = isIjen(w[1] >= 0 ? D.names[w[1]] : '');
    const [xs, zs] = wayPts(w);
    let L = 0; for (let i = 0; i < xs.length - 1; i++) L += Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]);
    if (L < 10) continue;
    let s = 3 + rnd() * 4;
    while (s < L - 4) {
      const bw = ijen ? 13 + rnd() * 7 : (t <= 2 ? 9 : 7) + rnd() * 8;
      const p = sampleAt(xs, zs, s + bw / 2);
      if (!p) break;
      const yaw = Math.atan2(-p[3], p[2]);
      for (const side of [1, -1]) {
        if (rnd() < 0.08) continue;
        const setback = hw + (ijen ? 7.5 : t <= 3 ? 3.0 : 1.4);
        let off = setback;
        for (let row = 0; row < 2; row++) {
          const bd = 8 + rnd() * 8;
          const nx = -p[3] * side, nz = p[2] * side;
          const cx = p[0] + nx * (off + bd / 2), cz = p[1] + nz * (off + bd / 2);
          if (!testOBB(cx, cz, bw / 2, bd / 2, yaw)) {
            markOBB(cx, cz, bw / 2 + 0.4, bd / 2 + 0.4, yaw);
            const r2 = rnd() * rnd();
            const h = ijen ? 3.6 + rnd() * 0.8 : row === 1 ? 3.5 + r2 * 6 : t <= 2 ? 5 + r2 * 17 : t <= 4 ? 4 + r2 * 9 : 3.3 + r2 * 5;
            const tl = tileOf(cx, cz);
            const col = ijen ? COLONIAL_COLORS[Math.floor(rnd() * COLONIAL_COLORS.length)] : BLD_COLORS[Math.floor(rnd() * BLD_COLORS.length)];
            tl.b.push([cx, cz, bw, h, bd, yaw, col]);
            if (!ijen && row === 0 && t <= 5 && h >= 4.4 && rnd() < 0.6) {
              const fx = p[0] + nx * (off - 0.1), fz = p[1] + nz * (off - 0.1), sw = bw * (0.55 + rnd() * 0.35), sh = 0.8 + rnd() * 0.5, sy = 3.0 + rnd() * 0.5;
              tl.s.push([fx, fz, sw, sh, 0.16, yaw, SIGN_COLORS[Math.floor(rnd() * SIGN_COLORS.length)], sy]);
              tl.s.push([fx, fz, sw * (0.4 + rnd() * 0.3), sh * 0.32, 0.2, yaw, PLATE_COLORS[Math.floor(rnd() * PLATE_COLORS.length)], sy + sh * (0.2 + rnd() * 0.3)]);
            }
            if (ijen) tl.r.push([cx, cz, bw + 1.2, 2.8 + rnd() * 1.2, bd + 1.2, yaw, ROOF_COLORS[Math.floor(rnd() * ROOF_COLORS.length)], h]);
            else if (h < 9 && rnd() < 0.85) tl.r.push([cx, cz, bw + 0.8, 1.6 + rnd() * 1.2, bd + 0.8, yaw, ROOF_COLORS[Math.floor(rnd() * ROOF_COLORS.length)], h]);
            else {
              // atap datar: tangki air, unit AC, dan kadang lantai atas yang lebih kecil
              const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (lx, lz) => [cx + lx * cs + lz * sn, cz - lx * sn + lz * cs];
              if (h > 13 && rnd() < 0.45) { const [ux, uz] = at((rnd() - 0.5) * bw * 0.2, (rnd() - 0.5) * bd * 0.2); tl.b.push([ux, uz, bw * 0.62, 3 + rnd() * 5, bd * 0.62, yaw, col, h]); }
              const nU = 1 + Math.floor(rnd() * 3);
              for (let k = 0; k < nU; k++) { const [ux, uz] = at((rnd() - 0.5) * bw * 0.6, (rnd() - 0.5) * bd * 0.6); const us = 0.9 + rnd() * 1.4; tl.u.push([ux, uz, us, 0.7 + rnd() * 1.1, us * (0.7 + rnd() * 0.6), yaw, ROOFTOP_COLORS[Math.floor(rnd() * ROOFTOP_COLORS.length)], h]); }
            }
            addCollider(cx, cz, bw / 2, bd / 2, yaw);
            buildingCount++;
            off += bd + 1;
          } else break;
          if (rnd() < 0.4) break;
        }
      }
      s += bw + 0.6 + rnd() * 2.5;
    }
  }
}
function walk(xs, zs, minStep, maxStep, fn) {
  let L = 0; for (let i = 0; i < xs.length - 1; i++) L += Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]);
  for (let s = 4; s < L - 4; s += minStep + rnd() * (maxStep - minStep)) { const p = sampleAt(xs, zs, s); if (p) fn(p[0], p[1], p[2], p[3]); }
}
function sampleAt(xs, zs, s) {
  for (let i = 0; i < xs.length - 1; i++) {
    const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i], L = Math.hypot(dx, dz);
    if (s <= L) { if (L < 1e-6) return null; return [xs[i] + dx / L * s, zs[i] + dz / L * s, dx / L, dz / L]; }
    s -= L;
  }
  return null;
}
// Fasad gedung tanpa tekstur: jendela per lantai, etalase toko + kanopi di lantai dasar, list lantai, dan noda dekat tanah.
// Dihitung di shader dari ukuran tiap instance, jadi tetap satu draw call per petak kota.
function facadeMaterial() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec4 vFac;\nvarying float vSeed;\nvarying float vW;\nvarying float vBase;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 iP = instanceMatrix[3].xyz;
#else
  vec3 iS = vec3(1.0); vec3 iP = vec3(0.0);
#endif
  bool sideX = abs(normal.x) > 0.5;
  vFac = vec4(sideX ? (position.z + 0.5) * iS.z : (position.x + 0.5) * iS.x, position.y * iS.y, abs(normal.y) < 0.5 ? 1.0 : 0.0, iS.y);
  vW = sideX ? iS.z : iS.x; vBase = iP.y;
  vSeed = fract(sin(dot(iP.xz, vec2(12.9898, 78.233))) * 43758.5453);`);
    sh.fragmentShader = 'varying vec4 vFac;\nvarying float vSeed;\nvarying float vW;\nvarying float vBase;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (vFac.z > 0.5) {
    float H = vFac.w, v = vFac.y, u = vFac.x, W = vW;
    float floorH = 3.2 + vSeed * 0.5;
    float fy = fract(v / floorH);
    float bayW = 2.3 + fract(vSeed * 7.0) * 1.5;
    float nb = max(1.0, floor((W - 0.8) / bayW));
    float uu = (u - 0.4) / max(W - 0.8, 0.1) * nb;
    float fx = fract(uu);
    float inside = step(0.0, uu) * step(uu, nb);
    float winW = 0.5 + fract(vSeed * 13.0) * 0.3;
    float win = inside * step(0.5 - winW * 0.5, fx) * step(fx, 0.5 + winW * 0.5) * step(0.32, fy) * step(fy, 0.86);
    win *= step(floorH * 0.92, v) * step(v, H - 0.55);
    float hasShop = step(0.35, fract(vSeed * 3.1)) * step(4.5, H) * step(vBase, 0.5);
    float shop = hasShop * step(0.3, v) * step(v, 2.6) * inside * step(0.05, fx) * step(fx, 0.95);
    float awn = hasShop * step(2.62, v) * step(v, 3.05);
    float cell = fract(sin(dot(floor(vec2(uu, v / floorH)) + vSeed * 31.0, vec2(12.99, 78.23))) * 43758.55);
    vec3 glass = mix(vec3(0.12, 0.16, 0.21), vec3(0.45, 0.55, 0.66), clamp(fy * 0.8 + cell * 0.25, 0.0, 1.0));
    glass = mix(glass, vec3(0.66, 0.6, 0.5), step(0.84, cell) * 0.7);
    float k = fract(vSeed * 9.0);
    vec3 awnC = k < 0.4 ? vec3(0.62, 0.17, 0.14) : k < 0.7 ? vec3(0.13, 0.35, 0.56) : k < 0.85 ? vec3(0.16, 0.45, 0.25) : vec3(0.78, 0.62, 0.2);
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.17, 0.21), shop * 0.92);
    diffuseColor.rgb = mix(diffuseColor.rgb, awnC, awn);
    diffuseColor.rgb *= 1.0 - step(floorH * 0.92, v) * step(fy, 0.045) * step(v, H - 0.55) * 0.2;
    diffuseColor.rgb *= 1.0 + step(H - 0.32, v) * 0.14;
    diffuseColor.rgb *= vBase > 0.5 ? 1.0 : 0.8 + 0.2 * smoothstep(0.0, 1.6, v);
    totalEmissiveRadiance += glass * (win * 0.22 + shop * 0.12);
  } else {
    diffuseColor.rgb *= 0.84;
  }`);
  };
  return mat;
}
// mahkota pohon: beberapa gumpalan bulat dengan normal halus dan gradasi gelap-terang
function crownGeometry(kind) {
  const parts = kind === 0
    ? [[0, 0, 0, 1], [0.72, -0.22, 0.2, 0.72], [-0.62, -0.18, -0.32, 0.76], [0.1, 0.42, -0.5, 0.62], [-0.22, 0.36, 0.55, 0.6], [0.4, 0.15, 0.62, 0.55]]
    : [[0, -0.55, 0, 0.82], [0, 0.15, 0, 0.72], [0, 0.78, 0, 0.5]];
  const pos = [], nor = [], col = [];
  for (const [ox, oy, oz, r] of parts) {
    const g = new THREE.IcosahedronGeometry(2 * r, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1;
      const n = 1 + 0.13 * Math.sin(x * 3.1 + z * 2.3 + y * 1.7 + ox * 5);
      pos.push(x * n + ox * 2, y * n + oy * 2, z * n + oz * 2); nor.push(x / l, y / l, z / l);
      const sh = 0.62 + 0.5 * clamp((y / (2 * r) + 1) / 2 * 0.7 + (oy + 0.6) * 0.3, 0, 1);
      col.push(sh, sh, sh);
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
function buildTiles() {
  const bMat = facadeMaterial();
  const rMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const uMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5e4a3a });
  const crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.24, 3, 7); trunkGeo.translate(0, 1.5, 0);
  const crownGeos = [crownGeometry(0), crownGeometry(1)];
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const sMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const POLE = [0.52, 0.55, 0.58], DARK = [0.13, 0.14, 0.15];
  const poleGeos = [
    mergeParts([{ geo: new THREE.CylinderGeometry(0.06, 0.09, 7.2, 7), color: POLE, mat: MX(0, 3.6, 0) }, rodPart([0, 6.9, 0], [1.7, 7.15, 0], 0.04, POLE),
      { geo: new THREE.BoxGeometry(0.62, 0.12, 0.24), color: POLE, mat: MX(1.8, 7.12, 0) }, { geo: new THREE.BoxGeometry(0.5, 0.03, 0.18), color: [1, 0.96, 0.82], mat: MX(1.8, 7.05, 0) }]),
    mergeParts([{ geo: new THREE.CylinderGeometry(0.09, 0.12, 5.6, 8), color: DARK, mat: MX(0, 2.8, 0) }, rodPart([0, 5.4, 0], [3.6, 5.4, 0], 0.06, DARK),
      { geo: new THREE.BoxGeometry(0.34, 1.0, 0.3), color: DARK, mat: MX(3.3, 4.85, 0) },
      { geo: new THREE.SphereGeometry(0.11, 8, 6), color: [1, 0.12, 0.1], mat: MX(3.3, 5.17, 0, 0, 0, 0, 1, 1, 1.75) },
      { geo: new THREE.SphereGeometry(0.11, 8, 6), color: [0.45, 0.33, 0.05], mat: MX(3.3, 4.85, 0, 0, 0, 0, 1, 1, 1.75) },
      { geo: new THREE.SphereGeometry(0.11, 8, 6), color: [0.05, 0.3, 0.12], mat: MX(3.3, 4.53, 0, 0, 0, 0, 1, 1, 1.75) },
      { geo: new THREE.BoxGeometry(0.3, 0.7, 0.26), color: DARK, mat: MX(0.12, 2.6, 0) },
      { geo: new THREE.SphereGeometry(0.08, 8, 6), color: [1, 0.12, 0.1], mat: MX(0.12, 2.8, 0, 0, 0, 0, 1, 1, 1.9) },
      { geo: new THREE.SphereGeometry(0.08, 8, 6), color: [0.05, 0.3, 0.12], mat: MX(0.12, 2.42, 0, 0, 0, 0, 1, 1, 1.9) }]),
    // tiang listrik beton dengan palang & isolator
    mergeParts([{ geo: new THREE.CylinderGeometry(0.1, 0.16, 7.6, 6), color: [0.62, 0.62, 0.6], mat: MX(0, 3.8, 0) },
      { geo: new THREE.BoxGeometry(1.4, 0.1, 0.1), color: [0.35, 0.36, 0.38], mat: MX(0, 7.2, 0) },
      { geo: new THREE.CylinderGeometry(0.035, 0.035, 0.14, 6), color: [0.85, 0.85, 0.8], mat: MX(-0.55, 7.28, 0) },
      { geo: new THREE.CylinderGeometry(0.035, 0.035, 0.14, 6), color: [0.85, 0.85, 0.8], mat: MX(0.55, 7.28, 0) },
      { geo: new THREE.BoxGeometry(0.26, 0.36, 0.22), color: [0.4, 0.42, 0.44], mat: MX(0, 6.4, 0.16) }])
  ];
  // palem raja: batang abu-abu ramping, pelepah hijau tumpah ke segala arah
  const palmParts = [{ geo: new THREE.CylinderGeometry(0.15, 0.23, 11, 8), color: [0.74, 0.72, 0.68], mat: MX(0, 5.5, 0) },
    { geo: new THREE.CylinderGeometry(0.16, 0.19, 1.6, 8), color: [0.38, 0.55, 0.27], mat: MX(0, 11.7, 0) }];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + (i % 2) * 0.15, droop = i % 3 === 0 ? 0.25 : i % 2 ? 0.85 : 0.5;
    const mq = new THREE.Quaternion().setFromEuler(new THREE.Euler(droop, a, 0, 'YXZ'));
    const fg = new THREE.BoxGeometry(1.0, 0.05, 3.6); fg.translate(0, 0, 1.8);
    palmParts.push({ geo: fg, color: i % 3 ? [0.29, 0.5, 0.22] : [0.36, 0.56, 0.26], mat: new THREE.Matrix4().compose(new THREE.Vector3(0, 12.4, 0), mq, new THREE.Vector3(1, 1, 1)) });
  }
  const palmGeo = mergeParts(palmParts);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1d1f22 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const t of tiles.values()) {
    if (t.b.length) {
      const im = new THREE.InstancedMesh(boxGeo, bMat, t.b.length);
      t.b.forEach((b, i) => { q.setFromAxisAngle(up, b[5]); m.compose(p.set(b[0], b[7] || 0, b[1]), q, sc.set(b[2], b[3], b[4])); im.setMatrixAt(i, m); im.setColorAt(i, b[6]); });
      t.meshes.push(im);
    }
    if (t.u && t.u.length) {
      const im = new THREE.InstancedMesh(boxGeo, uMat, t.u.length);
      t.u.forEach((b, i) => { q.setFromAxisAngle(up, b[5]); m.compose(p.set(b[0], b[7], b[1]), q, sc.set(b[2], b[3], b[4])); im.setMatrixAt(i, m); im.setColorAt(i, b[6]); });
      t.meshes.push(im);
    }
    if (t.p.length) {
      const im = new THREE.InstancedMesh(palmGeo, poleMat, t.p.length);
      t.p.forEach((b, i) => { q.setFromAxisAngle(up, b[0] * 3.7 + b[1]); m.compose(p.set(b[0], 0, b[1]), q, sc.set(b[2], b[2], b[2])); im.setMatrixAt(i, m); });
      t.meshes.push(im);
    }
    if (t.g.length) {
      const im = new THREE.InstancedMesh(boxGeo, sMat, t.g.length);
      t.g.forEach((b, i) => { q.setFromAxisAngle(up, b[5]); m.compose(p.set(b[0], b[7], b[1]), q, sc.set(b[2], b[3], b[4])); im.setMatrixAt(i, m); im.setColorAt(i, b[6]); });
      t.meshes.push(im);
    }
    if (t.w.length) {
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(t.w, 3));
      t.meshes.push(new THREE.LineSegments(lg, wireMat));
    }
    for (const kind of [0, 1, 2]) {
      const L = t.l.filter(x => x[3] === kind); if (!L.length) continue;
      const im = new THREE.InstancedMesh(poleGeos[kind], poleMat, L.length);
      L.forEach((b, i) => { q.setFromAxisAngle(up, b[2]); m.compose(p.set(b[0], 0, b[1]), q, sc.set(1, 1, 1)); im.setMatrixAt(i, m); });
      t.meshes.push(im);
    }
    if (t.s.length) {
      const im = new THREE.InstancedMesh(boxGeo, sMat, t.s.length);
      t.s.forEach((b, i) => { q.setFromAxisAngle(up, b[5]); m.compose(p.set(b[0], b[7], b[1]), q, sc.set(b[2], b[3], b[4])); im.setMatrixAt(i, m); im.setColorAt(i, b[6]); });
      t.meshes.push(im);
    }
    if (t.r.length) {
      const im = new THREE.InstancedMesh(prismGeo, rMat, t.r.length);
      t.r.forEach((b, i) => { q.setFromAxisAngle(up, b[5]); m.compose(p.set(b[0], b[7], b[1]), q, sc.set(b[2], b[3], b[4])); im.setMatrixAt(i, m); im.setColorAt(i, b[6]); });
      t.meshes.push(im);
    }
    if (t.t.length) {
      const tr = new THREE.InstancedMesh(trunkGeo, trunkMat, t.t.length);
      const kinds = t.t.map(b => (b[4] ? 0 : (b[0] * 7.3 + b[1] * 3.1) % 1 < 0.22 ? 1 : 0));
      const crs = [0, 1].map(k => { const n = kinds.filter(x => x === k).length; return n ? new THREE.InstancedMesh(crownGeos[k], crownMat, n) : null; });
      const ci = [0, 0];
      t.t.forEach((b, i) => {
        const s = b[2], big = b[4], k = kinds[i], cr = crs[k];
        q.setFromAxisAngle(up, rnd() * 6);
        m.compose(p.set(b[0], 0, b[1]), q, sc.set(s * (big ? 2 : 1), s * (big ? 1.4 : k ? 1.25 : 1), s * (big ? 2 : 1))); tr.setMatrixAt(i, m);
        if (k === 1) m.compose(p.set(b[0], 4.4 * s, b[1]), q, sc.set(s * 0.75, s * 1.15, s * 0.75));
        else m.compose(p.set(b[0], (big ? 5.5 : 3.7) * s, b[1]), q, sc.set(s * (big ? 2.4 : 1.0), s * (big ? 1.5 : 1.0), s * (big ? 2.4 : 1.0)));
        cr.setMatrixAt(ci[k], m); cr.setColorAt(ci[k], b[3]); ci[k]++;
      });
      t.meshes.push(tr, ...crs.filter(Boolean));
    }
    for (const mesh of t.meshes) { mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); }
    t.radius = TILE * 0.75 + 20;
    t.b = t.r = t.t = t.u = t.l = t.s = t.p = t.g = t.w = null;
  }
}
const frustum = new THREE.Frustum(), projM = new THREE.Matrix4(), tmpSphere = new THREE.Sphere();
function updateTiles() {
  projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projM);
  const cx = camera.position.x, cz = camera.position.z;
  for (const t of tiles.values()) {
    const d = Math.hypot(t.cx - cx, t.cz - cz);
    let vis = d < viewDist + t.radius;
    if (vis && d > t.radius) { tmpSphere.center.set(t.cx, 10, t.cz); tmpSphere.radius = t.radius; vis = frustum.intersectsSphere(tmpSphere); }
    for (const m of t.meshes) m.visible = vis;
  }
  for (const o of landmarkObjs) {
    const d = Math.hypot(o.lm.x - cx, o.lm.z - cz);
    o.sprite.visible = d < 900;
    const s = clamp(d / 25, 1, 7); o.sprite.scale.set(30 * s / 2.2, 6 * s / 2.2, 1);
  }
}

/* =========================================================
   8. VEHICLE MODELS
   ========================================================= */
// Model motor, cat, dan aksesori ada di bikes.js (window.NGEBUT_BIKES).
const NB = window.NGEBUT_BIKES;
const ENVMAP = NB.initEnv(renderer);
const dashCan = document.createElement('canvas'); dashCan.width = 256; dashCan.height = 128;
const dashTex = new THREE.CanvasTexture(dashCan);
let dashAccent = '#00e5ff';
function drawDash(kmh, gear, rpm) {
  const x = dashCan.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#0d141c'); gr.addColorStop(1, '#05080b');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
  // busur rpm
  x.lineWidth = 9; x.lineCap = 'round';
  x.strokeStyle = 'rgba(255,255,255,0.08)'; x.beginPath(); x.arc(128, 132, 112, Math.PI * 1.08, Math.PI * 1.92); x.stroke();
  x.strokeStyle = rpm > 0.86 ? '#ff3d55' : dashAccent; x.beginPath(); x.arc(128, 132, 112, Math.PI * 1.08, Math.PI * (1.08 + 0.84 * rpm)); x.stroke();
  x.fillStyle = '#f2f8ff'; x.font = '700 62px Rajdhani, Arial'; x.textAlign = 'center'; x.fillText(String(kmh), 128, 92);
  x.font = '600 16px Rajdhani, Arial'; x.fillStyle = '#7f98ad'; x.fillText('KM/J', 128, 114);
  x.fillStyle = dashAccent; x.font = '700 34px Rajdhani, Arial'; x.textAlign = 'left'; x.fillText(gear, 14, 116);
  x.fillStyle = '#7f98ad'; x.font = '600 14px Rajdhani, Arial'; x.textAlign = 'right'; x.fillText(NB.BIKES.find(b => b.id === GAR.bike).nama.toUpperCase(), 246, 116);
  dashTex.needsUpdate = true;
}

/* ---------- garasi: simpanan motor, kepemilikan, koin portal ---------- */
const GARASI_KEY = 'ngebut-garasi-v1';
function loadGarasi() {
  let s = null; try { s = JSON.parse(localStorage.getItem(GARASI_KEY)); } catch (e) { s = null; }
  if (!s || typeof s !== 'object') s = {};
  s.owned = Array.isArray(s.owned) ? s.owned : []; s.looks = s.looks && typeof s.looks === 'object' ? s.looks : {};
  if (!NB.BIKES.some(b => b.id === s.bike)) s.bike = 'gesit';
  return s;
}
const GAR = loadGarasi();
function saveGarasi() { try { localStorage.setItem(GARASI_KEY, JSON.stringify(GAR)); } catch (e) { /* abaikan */ } }
const bikeOf = id => NB.BIKES.find(b => b.id === id) || NB.BIKES[0];
function owns(slot, id) {
  if (slot === 'bike') return !bikeOf(id).harga || GAR.owned.includes('bike:' + id);
  if (!NB.opt(slot, id).harga || GAR.owned.includes(slot + ':' + id)) return true;
  // warna & aksesori bawaan motor yang sudah dimiliki ikut jadi milikmu
  return NB.BIKES.some(b => (b.look || {})[slot] === id && owns('bike', b.id));
}
// tampilan tersimpan, tapi hanya bagian yang sudah dimiliki
function savedLook(id) {
  const l = NB.lookFor(id, GAR.looks[id]), d = NB.lookFor(id);
  for (const k in l) if (k in NB.OPT && !owns(k, l[k])) l[k] = d[k];
  return l;
}
// Koin milik Amajing Portal (localStorage 'amj_portal_v1', domain yang sama). sdk.js dipakai kalau sudah dimuat.
const KOIN = {
  sdk() { return window.amajing && window.amajing.ubah ? window.amajing : null; },
  raw() { let d = null; try { d = JSON.parse(localStorage.getItem('amj_portal_v1')); } catch (e) { d = null; } d = d && typeof d === 'object' ? d : {}; d.koin = +d.koin || 0; d.riwayat = Array.isArray(d.riwayat) ? d.riwayat : []; return d; },
  saldo() { const s = this.sdk(); return s ? s.koin() : this.raw().koin; },
  spend(n, why) {
    const s = this.sdk();
    if (s) return s.ubah(d => { if (d.koin < n) return false; s.beri(d, -n, why); return true; });
    const d = this.raw(); if (d.koin < n) return false;
    d.koin -= n; d.riwayat.unshift({ t: Date.now(), n: -n, s: why }); d.riwayat = d.riwayat.slice(0, 30);
    try { localStorage.setItem('amj_portal_v1', JSON.stringify(d)); return true; } catch (e) { return false; }
  }
};
const onPortal = location.protocol.indexOf('http') === 0 && location.pathname.split('/').length > 2;

/* =========================================================
   9. MINIMAP & BIG MAP
   ========================================================= */
const MS = 0.4;
let mapCan;
function buildMapCanvas() {
  mapCan = document.createElement('canvas');
  mapCan.width = Math.ceil((maxX - minX) * MS); mapCan.height = Math.ceil((maxZ - minZ) * MS);
  const x = mapCan.getContext('2d');
  const mx = v => (v - minX) * MS, mz = v => (v - minZ) * MS;
  x.fillStyle = '#26302a'; x.fillRect(0, 0, mapCan.width, mapCan.height);
  x.fillStyle = '#35512f';
  for (const p of D.green) { x.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? x.lineTo : x.moveTo).call(x, mx(p[i]), mz(p[i + 1])); x.fill(); }
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = '#3f7393'; x.lineWidth = 10 * MS;
  for (const p of D.river) { x.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? x.lineTo : x.moveTo).call(x, mx(p[i]), mz(p[i + 1])); x.stroke(); }
  x.strokeStyle = '#6e6259'; x.lineWidth = 3; x.setLineDash([4, 3]);
  for (const p of D.rail) { x.beginPath(); for (let i = 0; i < p.length; i += 2) (i ? x.lineTo : x.moveTo).call(x, mx(p[i]), mz(p[i + 1])); x.stroke(); }
  x.setLineDash([]);
  const colors = ['#f2c14e', '#f2c14e', '#efd98f', '#e2e2dc', '#b7bec2', '#a9b0b4', '#9aa1a5'];
  for (let t = 6; t >= 0; t--) {
    x.strokeStyle = colors[t]; x.lineWidth = Math.max(1.3, TYPE_W[t] * MS);
    x.beginPath();
    for (const w of W) { if (w[0] !== t) continue; const ids = w[3]; x.moveTo(mx(NXY[2 * ids[0]]), mz(NXY[2 * ids[0] + 1])); for (let i = 1; i < ids.length; i++) x.lineTo(mx(NXY[2 * ids[i]]), mz(NXY[2 * ids[i] + 1])); }
    x.stroke();
  }
}
const mm = $('minimap'), mctx = mm.getContext('2d');
function drawMinimap() {
  const R = mm.width / 2;
  mctx.clearRect(0, 0, mm.width, mm.height);
  mctx.save(); mctx.beginPath(); mctx.arc(R, R, R, 0, Math.PI * 2); mctx.clip();
  mctx.fillStyle = '#26302a'; mctx.fillRect(0, 0, mm.width, mm.height);
  const Z = (1.15 - Math.min(0.55, Math.abs(P.speed) / 70)) * (R / 105);
  mctx.translate(R, R); mctx.rotate(P.yaw); mctx.scale(Z, Z); mctx.translate(-(P.x - minX) * MS, -(P.z - minZ) * MS);
  mctx.drawImage(mapCan, 0, 0);
  const view = 260 / Z;
  if (route) {
    mctx.strokeStyle = '#00e5ff'; mctx.lineWidth = 4; mctx.beginPath();
    let started = false;
    for (let i = Math.max(0, pIdx - 40); i < route.n; i += 2) {
      const x = route.x[i], z = route.z[i];
      if (Math.abs(x - P.x) > view * 2.5 || Math.abs(z - P.z) > view * 2.5) { started = false; continue; }
      if (!started) { mctx.moveTo((x - minX) * MS, (z - minZ) * MS); started = true; } else mctx.lineTo((x - minX) * MS, (z - minZ) * MS);
    }
    mctx.stroke();
    if (route.cps && cpIndex < route.cps.length) {
      const c = route.cps[cpIndex]; mctx.fillStyle = '#ffb300';
      mctx.beginPath(); mctx.arc((route.x[c.i] - minX) * MS, (route.z[c.i] - minZ) * MS, 5 / Z, 0, Math.PI * 2); mctx.fill();
    }
  }
  for (const o of landmarkObjs) {
    const lm = o.lm; if (Math.abs(lm.x - P.x) > 600 || Math.abs(lm.z - P.z) > 600) continue;
    mctx.fillStyle = lm.sign || '#4caf50'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5 / Z;
    mctx.beginPath(); mctx.arc((lm.x - minX) * MS, (lm.z - minZ) * MS, 4.5 / Z, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
  }
  for (const r of rivals) {
    mctx.fillStyle = '#' + r.color.toString(16).padStart(6, '0');
    mctx.beginPath(); mctx.arc((r.x - minX) * MS, (r.z - minZ) * MS, 4 / Z, 0, Math.PI * 2); mctx.fill();
  }
  mctx.fillStyle = '#ddd';
  for (const c of traffic) { if (!c.active) continue; mctx.fillRect((c.x - minX) * MS - 1.2 / Z, (c.z - minZ) * MS - 1.2 / Z, 2.4 / Z, 2.4 / Z); }
  mctx.restore();
  // player arrow
  mctx.fillStyle = '#ff5252'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(R, R - 9); mctx.lineTo(R + 7, R + 7); mctx.lineTo(R, R + 3); mctx.lineTo(R - 7, R + 7); mctx.closePath(); mctx.fill(); mctx.stroke();
  // north marker
  const na = P.yaw; mctx.fillStyle = '#fff'; mctx.font = '700 13px Rajdhani, Arial'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  mctx.fillText('U', R + Math.sin(-na) * (R - 10) * -1, R - Math.cos(na) * (R - 10));
}
const bm = $('bigmapCanvas');
let bmView = null;
function drawBigMap() {
  const cw = bm.clientWidth, ch = bm.clientHeight; bm.width = cw; bm.height = ch;
  const x = bm.getContext('2d');
  const s = Math.min(cw / mapCan.width, ch / mapCan.height);
  const ox = (cw - mapCan.width * s) / 2, oy = (ch - mapCan.height * s) / 2;
  bmView = { s, ox, oy };
  x.fillStyle = '#10151b'; x.fillRect(0, 0, cw, ch);
  x.drawImage(mapCan, ox, oy, mapCan.width * s, mapCan.height * s);
  const wx = v => ox + (v - minX) * MS * s, wz = v => oy + (v - minZ) * MS * s;
  if (route) {
    x.strokeStyle = '#00e5ff'; x.lineWidth = 3; x.beginPath();
    for (let i = 0; i < route.n; i += 3) (i ? x.lineTo : x.moveTo).call(x, wx(route.x[i]), wz(route.z[i])); x.stroke();
  }
  x.font = '600 12px Rajdhani, Arial'; x.textBaseline = 'middle';
  for (const o of landmarkObjs) {
    const lm = o.lm; x.fillStyle = lm.sign || '#4caf50'; x.strokeStyle = '#fff'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(wx(lm.x), wz(lm.z), 5, 0, Math.PI * 2); x.fill(); x.stroke();
    if (s > 0.25) { x.fillStyle = '#fff'; x.fillText(lm.name, wx(lm.x) + 8, wz(lm.z)); }
  }
  x.save(); x.translate(wx(P.x), wz(P.z)); x.rotate(-P.yaw);
  x.fillStyle = '#ff5252'; x.strokeStyle = '#fff'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
}

/* =========================================================
   10. ROUTES & CHECKPOINTS
   ========================================================= */
let route = null, routeMesh = null, cpIndex = 0, pIdx = 0;
const chevTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64); x.strokeStyle = 'rgba(0,229,255,.95)'; x.lineWidth = 10; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(18, 10); x.lineTo(42, 32); x.lineTo(18, 54); x.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
})();
function buildPath(nodeSeq) {
  // nodeSeq: array of node ids -> resampled polyline at 3m
  const xs = [], zs = [];
  for (const n of nodeSeq) {
    const x = NXY[2 * n], z = NXY[2 * n + 1];
    if (xs.length && Math.hypot(x - xs[xs.length - 1], z - zs[zs.length - 1]) < 0.1) continue;
    xs.push(x); zs.push(z);
  }
  const STEP = 3, rx = [xs[0]], rz = [zs[0]];
  let carry = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const dx = xs[i + 1] - xs[i], dz = zs[i + 1] - zs[i], L = Math.hypot(dx, dz);
    let s = STEP - carry;
    while (s <= L) { rx.push(xs[i] + dx / L * s); rz.push(zs[i] + dz / L * s); s += STEP; }
    carry = L - (s - STEP);
  }
  rx.push(xs[xs.length - 1]); rz.push(zs[zs.length - 1]);
  const n = rx.length, cum = new Float32Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(rx[i] - rx[i - 1], rz[i] - rz[i - 1]);
  // corner speed limit
  const vlim = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3);
    const a1 = Math.atan2(rz[i] - rz[a], rx[i] - rx[a]), a2 = Math.atan2(rz[b] - rz[i], rx[b] - rx[i]);
    const ang = Math.abs(angDiff(a1, a2)), len = Math.max(1, cum[b] - cum[a]);
    const k = ang / len;
    vlim[i] = k > 1e-4 ? Math.min(45, Math.sqrt(7 / k)) : 45;
  }
  for (let i = n - 2; i >= 0; i--) vlim[i] = Math.min(vlim[i], Math.sqrt(vlim[i + 1] ** 2 + 2 * 7 * (cum[i + 1] - cum[i])));
  return { x: rx, z: rz, cum, vlim, n, total: cum[n - 1] };
}
function routeFromStops(points) {
  // points: [{x,z,name}] -> path through all
  const nodes = points.map(p => nearestMainNode(p.x, p.z));
  let seq = [nodes[0]]; const stopAt = [0];
  for (let i = 1; i < nodes.length; i++) {
    const part = astar(nodes[i - 1], nodes[i]);
    if (part) seq = seq.concat(part.slice(1));
    stopAt.push(seq.length - 1);
  }
  // remove short out-and-back spurs at intermediate stops (landmark node on a dead end) so races have no U-turns
  const nd = (a, b) => Math.hypot(NXY[2 * a] - NXY[2 * b], NXY[2 * a + 1] - NXY[2 * b + 1]);
  for (let si = stopAt.length - 2; si >= 1; si--) {
    const k = stopAt[si];
    let j = 0, len = 0;
    while (k - j - 1 >= 0 && k + j + 1 < seq.length && seq[k - j - 1] === seq[k + j + 1]) {
      len += nd(seq[k - j - 1], seq[k - j]); j++;
      if (len > 350) break;
    }
    if (j > 0 && len <= 350) seq.splice(k - j + 1, 2 * j);
  }
  const path = buildPath(seq);
  // map stops to resampled indices (nearest point, monotonic)
  const stopIdx = [];
  let from = 0;
  for (let k = 0; k < nodes.length; k++) {
    const nx = NXY[2 * nodes[k]], nz = NXY[2 * nodes[k] + 1];
    let best = from, bd = Infinity;
    for (let i = from; i < path.n; i++) { const d = Math.hypot(path.x[i] - nx, path.z[i] - nz); if (d < bd) { bd = d; best = i; } if (d < 2 && i > from + 2) break; }
    if (k === nodes.length - 1) best = path.n - 1;
    stopIdx.push(best); from = best;
  }
  path.stops = stopIdx;
  return path;
}
function setRouteMesh() {
  if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; }
  if (!route) return;
  const pos = [], uv = [];
  ribbon(pos, route.x, route.z, -0.9, 0.9, 0, uv, 2.2);
  routeMesh = groundMesh(pos, 0xffffff, -7, { uv, map: chevTex, transparent: true, opacity: 0.85 });
}
function makeCheckpoints(path, stopNames) {
  const cps = [];
  for (let k = 1; k < path.stops.length; k++) {
    const a = path.stops[k - 1], b = path.stops[k];
    const segLen = path.cum[b] - path.cum[a];
    const nMid = Math.floor(segLen / 320);
    for (let j = 1; j <= nMid; j++) {
      const target = path.cum[a] + segLen * j / (nMid + 1);
      let i = a; while (i < b && path.cum[i] < target) i++;
      cps.push({ i, name: null });
    }
    cps.push({ i: b, name: stopNames[k], final: k === path.stops.length - 1 });
  }
  // add a "Putar balik" gate at every U-turn that isn't already at a checkpoint
  for (let i = 2; i < path.n - 2; i++) {
    const a1 = Math.atan2(path.z[i] - path.z[i - 2], path.x[i] - path.x[i - 2]), a2 = Math.atan2(path.z[i + 2] - path.z[i], path.x[i + 2] - path.x[i]);
    if (Math.abs(angDiff(a1, a2)) > 2.6) {
      if (!cps.some(c => Math.abs(c.i - i) < 12)) cps.push({ i, name: '↩ Putar balik' });
      i += 6;
    }
  }
  cps.sort((a, b) => a.i - b.i);
  // drop mid checkpoints that crowd a named one
  return cps.filter((c, k) => c.name || c.final || !cps.some((o, j) => j !== k && o.name && Math.abs(o.i - c.i) < 25));
}
// gates
function makeGate() {
  const g = new THREE.Group();
  const poleMat = lam(0xffb300);
  g.userData.poles = [cyl(g, 0.25, 0.25, 6.5, -5, 0, 0, poleMat), cyl(g, 0.25, 0.25, 6.5, 5, 0, 0, poleMat)];
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.4), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  banner.position.y = 6; g.add(banner); g.userData.banner = banner;
  g.visible = false; scene.add(g); return g;
}
const gates = [makeGate(), makeGate()];
function setGate(gate, cp) {
  if (!cp) { gate.visible = false; return; }
  const i = cp.i, n = route.n;
  const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
  const tx = route.x[b] - route.x[a], tz = route.z[b] - route.z[a], l = Math.hypot(tx, tz) || 1;
  const r = nearestRoad(route.x[i], route.z[i], 40);
  const half = Math.min(r.hw + 1.2, 10);
  gate.position.set(route.x[i], 0, route.z[i]);
  gate.rotation.y = Math.atan2(-tx / l, -tz / l);
  gate.userData.poles[0].position.x = -half; gate.userData.poles[1].position.x = half;
  const banner = gate.userData.banner; banner.scale.x = (half * 2) / 10;
  if (banner.material.map) banner.material.map.dispose();
  const txt = cp.final ? 'FINISH' : cp.name ? cp.name.toUpperCase() : 'CHECKPOINT';
  banner.material.map = textTexture(txt, { bg: cp.final ? '#111' : '#ffb300', fg: cp.final ? '#fff' : '#111', w: 1024, h: 144 });
  banner.material.needsUpdate = true;
  gate.visible = true;
}

/* =========================================================
   11. PLAYER, RIVALS, TRAFFIC
   ========================================================= */
const P = { x: 0, z: 0, yaw: 0, speed: 0, steer: 0, lean: 0, boost: 1, offroad: false, shake: 0, bobT: 0 };
const VMAX = 38.9;
let PH = bikeOf(GAR.bike).phys;  // fisika motor yang dipakai
let playerBike = null, cockpit = null, builtKey = '';
const cockpitHolder = new THREE.Group(); cockpitHolder.rotation.x = 0.1; camera.add(cockpitHolder);
function placeCockpit() { try { cockpitHolder; } catch (e) { return; } const tegak = camera.aspect < 0.8; cockpitHolder.position.set(0, tegak ? -0.075 : 0, tegak ? -0.03 : 0); }
function rebuildPlayer(force) {
  const b = bikeOf(GAR.bike), look = savedLook(b.id), lite = gfx !== 'high';
  const key = b.id + JSON.stringify(look) + lite;
  PH = b.phys; dashAccent = NB.opt('accent', look.accent).hex;
  if (!force && key === builtKey) return;
  builtKey = key;
  if (playerBike) { scene.remove(playerBike); NB.dispose(playerBike); }
  if (cockpit) { cockpitHolder.remove(cockpit); NB.dispose(cockpit); }
  playerBike = NB.build(b.id, look, { dash: dashTex, lite }); playerBike.visible = false; scene.add(playerBike);
  cockpit = NB.build(b.id, look, { cockpit: true, dash: dashTex, lite });
  const e = cockpit.userData.eye; cockpit.position.set(-e.x, -e.y, -e.z); cockpitHolder.add(cockpit); placeCockpit();
}
let camMode = 0;
// lawan memakai motor yang kelasnya mirip dengan motor pemain (jalanan lawan jalanan, konsep lawan konsep)
function rivalBikeFor(k) {
  const me = bikeOf(GAR.bike);
  const pool = NB.BIKES.filter(b => !!b.real === !!me.real && Math.abs(b.phys.vmax - me.phys.vmax) < 5.5);
  return (pool.length ? pool : [me])[(k + 1) % (pool.length || 1)].id;
}
const RIVAL_ACC = ['#00e5ff', '#ffb300', '#ff1744', '#00e676', '#b388ff', '#ff4fd8'];
function spinBike(obj, v, dt, steer) {
  const u = obj.userData; if (!u.spins) return;
  u.spins[0].rotation.x -= v * dt / u.R; u.spins[1].rotation.x -= v * dt / u.RR;
  if (steer != null) u.steer.rotation.y = steer;
}

const RIVAL_DEFS = [['Bayu', 0x1e88e5, 0.95], ['Dimas', 0x43a047, 0.92], ['Rizky', 0xfdd835, 0.97], ['Cak Har', 0x8e24aa, 0.9], ['Wahyu', 0xf4511e, 0.94]];
let rivals = [];
function clearRivals() { for (const r of rivals) { scene.remove(r.obj); NB.dispose(r.obj); } rivals = []; }
function spawnRivals(count, startS) {
  clearRivals();
  for (let k = 0; k < count; k++) {
    const [name, color, skill] = RIVAL_DEFS[k];
    const hex = '#' + color.toString(16).padStart(6, '0');
    const rb = rivalBikeFor(k);
    const obj = NB.build(rb, NB.lookFor(rb, { paint: hex, accent: RIVAL_ACC[k % RIVAL_ACC.length], helm: 'hitam', finish: k % 2 ? 'metalik' : 'kilap' }), { lite: true });
    const tag = labelSprite(name, '#' + color.toString(16).padStart(6, '0')); tag.scale.set(6, 1.2, 1); tag.position.y = 2.4; obj.add(tag);
    scene.add(obj);
    // starting grid: rivals line up ahead of the player, two abreast
    const row = 1 + Math.floor(k / 2), lane = k % 2 === 0 ? 0.9 : 3.5;
    rivals.push({ name, color, skill, obj, s: startS + row * 7, v: 0, lane, x: 0, z: 0, yaw: 0, lean: 0, finished: false, finishTime: 0, wob: rnd() * 10 });
  }
}
function pathAt(s) {
  const r = route; s = clamp(s, 0, r.total);
  let lo = 0, hi = r.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.cum[m] <= s) lo = m; else hi = m; }
  const seg = r.cum[hi] - r.cum[lo] || 1, t = (s - r.cum[lo]) / seg;
  const tx = (r.x[hi] - r.x[lo]) / seg, tz = (r.z[hi] - r.z[lo]) / seg;
  return [lerp(r.x[lo], r.x[hi], t), lerp(r.z[lo], r.z[hi], t), tx, tz, lo];
}
function updateRivals(dt) {
  if (!route) return;
  const pS = route.cum[pIdx];
  for (const r of rivals) {
    if (r.finished && r.s >= route.total) { r.v = Math.max(0, r.v - 8 * dt); }
    const look = pathAt(r.s + 6 + r.v * 0.5);
    let target = Math.min(route.vlim[look[4]], PH.vmax * (r.skill + 0.04));
    const gap = r.s - pS;
    if (gap > 120) target *= 0.85; else if (gap < -120) target *= 1.1;
    if (state !== 'race') target = 0;
    if (r.s >= route.total) target = 0;
    r.v += clamp(target - r.v, -10 * dt, 6.5 * dt);
    r.s += r.v * dt;
    if (!r.finished && r.s >= route.total) { r.finished = true; r.finishTime = raceTime; }
    const [x, z, tx, tz] = pathAt(r.s);
    const off = r.lane + Math.sin(r.wob + r.s * 0.02) * 0.6;
    const nx = tz, nz = -tx; // left side of travel
    r.x = x + nx * off; r.z = z + nz * off;
    const ny = Math.atan2(-tx, -tz);
    const yawRate = angDiff(r.yaw, ny) / Math.max(dt, 1e-3);
    r.yaw += angDiff(r.yaw, ny) * Math.min(1, dt * 8);
    r.lean = lerp(r.lean, clamp(Math.atan(r.v * clamp(yawRate, -1.5, 1.5) / G), -0.7, 0.7), Math.min(1, dt * 4));
    r.obj.position.set(r.x, 0, r.z); r.obj.rotation.y = r.yaw; r.obj.userData.lean.rotation.z = r.lean;
    spinBike(r.obj, r.v, dt, clamp(yawRate * 0.05, -0.3, 0.3));
    // bump with player
    const dx = P.x - r.x, dz = P.z - r.z, d = Math.hypot(dx, dz);
    if (d < 1.3 && d > 1e-3) { const push = (1.3 - d) / 2; P.x += dx / d * push; P.z += dz / d * push; r.v *= 0.97; P.speed *= 0.98; }
  }
}

// traffic
let traffic = [];
const TRAFFIC_MAX_TYPE = 4;
let trafficNodes = [];
// Kendaraan lalu lintas: sedan, MPV, angkot biru muda khas Malang, dan motor matic.
// Tiap jenis = 2 InstancedMesh: bodi (diberi warna per mobil) + detail (kaca, ban, lampu) dengan warna titik.
const TK = []; // [{ paint, detail }] per jenis
let trafficShadow;
function mergeParts(parts) {
  const pos = [], nor = [], col = [];
  for (const { geo, color, mat } of parts) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (mat) g.applyMatrix4(mat);
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(color[0], color[1], color[2]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
// profil samping (x = maju, y = tinggi) diekstrusi selebar w; hasil menghadap -z seperti semua kendaraan di game
function sideGeo(pts, w, bevel) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(w - 2 * bevel) / 2); g.rotateY(Math.PI / 2);
  return g;
}
const MX = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1));
function rodPart(a, b, r, color) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return { geo: new THREE.CylinderGeometry(r, r, L, 7), color, mat: new THREE.Matrix4().compose(A.clone().addScaledVector(d, 0.5), q, new THREE.Vector3(1, 1, 1)) };
}
function carKind(kind) {
  const W1 = [1, 1, 1], GLASS = [0.1, 0.13, 0.17], TIRE = [0.06, 0.06, 0.07], HUB = [0.62, 0.64, 0.68], HEAD = [1, 0.98, 0.88], TAIL = [0.75, 0.04, 0.06], DARK = [0.12, 0.12, 0.13];
  const paint = [], detail = [];
  let L, Wd, wheelX, R = 0.31, wz;
  if (kind === 0) { // sedan / hatchback
    L = 4.3; Wd = 1.74; wheelX = 1.35; wz = 0.8;
    paint.push({ geo: sideGeo([[-2.15, 0.4], [-2.2, 0.62], [-2.08, 0.9], [-1.2, 0.94], [0.85, 0.92], [1.95, 0.77], [2.18, 0.58], [2.12, 0.4]], Wd, 0.07), color: W1 });
    detail.push({ geo: sideGeo([[-1.28, 0.9], [-0.86, 1.37], [0.3, 1.41], [0.98, 0.9]], 1.52, 0.05), color: GLASS });
    paint.push({ geo: new THREE.BoxGeometry(1.42, 0.05, 1.18), color: W1, mat: MX(0, 1.42, 0.27) });
  } else if (kind === 1) { // MPV
    L = 4.4; Wd = 1.74; wheelX = 1.4; wz = 0.8; R = 0.32;
    paint.push({ geo: sideGeo([[-2.2, 0.42], [-2.23, 0.98], [-2.02, 1.02], [0.95, 1.0], [2.02, 0.82], [2.2, 0.6], [2.14, 0.42]], Wd, 0.07), color: W1 });
    detail.push({ geo: sideGeo([[-2.14, 0.98], [-2.08, 1.62], [0.22, 1.67], [1.02, 0.99]], 1.6, 0.05), color: GLASS });
    paint.push({ geo: new THREE.BoxGeometry(1.5, 0.06, 2.3), color: W1, mat: MX(0, 1.68, 0.92) });
    for (const sx of [-1, 1]) paint.push({ geo: new THREE.BoxGeometry(0.05, 0.62, 0.12), color: W1, mat: MX(sx * 0.81, 1.32, 0.35) });
  } else { // angkot
    L = 3.95; Wd = 1.62; wheelX = 1.2; wz = 0.74; R = 0.29;
    paint.push({ geo: sideGeo([[-1.95, 0.48], [-1.96, 1.08], [1.52, 1.08], [1.97, 0.96], [2.0, 0.48]], Wd, 0.05), color: W1 });
    detail.push({ geo: sideGeo([[1.3, 1.06], [1.42, 1.78], [-1.92, 1.8], [-1.94, 1.06]], 1.56, 0.03), color: GLASS });
    paint.push({ geo: new THREE.BoxGeometry(1.62, 0.07, 3.45), color: W1, mat: MX(0, 1.83, 0.24) });
    for (const sx of [-1, 1]) for (const z of [-1.0, -0.35, 0.3, 0.95, 1.75]) paint.push({ geo: new THREE.BoxGeometry(0.04, 0.72, 0.13), color: W1, mat: MX(sx * 0.785, 1.43, z) });
    detail.push({ geo: new THREE.BoxGeometry(0.9, 0.16, 0.05), color: [0.95, 0.95, 0.9], mat: MX(0, 1.94, -1.72) }); // papan trayek
    detail.push({ geo: new THREE.BoxGeometry(0.05, 0.85, 0.9), color: [0.2, 0.22, 0.25], mat: MX(0.8, 1.02, 1.2) }); // pintu belakang terbuka
  }
  for (const sx of [-1, 1]) {
    detail.push({ geo: new THREE.BoxGeometry(0.3, 0.1, 0.05), color: HEAD, mat: MX(sx * (Wd / 2 - 0.25), kind === 2 ? 0.8 : 0.66, -L / 2 + 0.02) });
    detail.push({ geo: new THREE.BoxGeometry(0.26, 0.1, 0.05), color: TAIL, mat: MX(sx * (Wd / 2 - 0.22), kind === 2 ? 0.75 : 0.74, L / 2 - 0.02) });
    for (const x of [-wheelX, wheelX]) {
      detail.push({ geo: new THREE.CylinderGeometry(R, R, 0.22, 14), color: TIRE, mat: MX(sx * wz, R, x, 0, 0, Math.PI / 2) });
      detail.push({ geo: new THREE.CylinderGeometry(R * 0.55, R * 0.55, 0.23, 10), color: HUB, mat: MX(sx * wz, R, x, 0, 0, Math.PI / 2) });
    }
  }
  detail.push({ geo: new THREE.BoxGeometry(Wd * 0.5, 0.18, 0.05), color: DARK, mat: MX(0, 0.48, -L / 2 + 0.01) }); // gril
  detail.push({ geo: new THREE.BoxGeometry(Wd - 0.1, 0.1, L - 0.3), color: DARK, mat: MX(0, 0.3, 0) }); // kolong
  return { paint: mergeParts(paint), detail: mergeParts(detail) };
}
function motoKind() {
  const W1 = [1, 1, 1], TIRE = [0.07, 0.07, 0.08], DARK = [0.14, 0.14, 0.15], SKIN = [0.55, 0.42, 0.33];
  const paint = [], detail = [];
  // bodi matic: profil samping, maju = -z
  paint.push({ geo: sideGeo([[-0.82, 0.32], [-0.88, 0.58], [-0.55, 0.78], [-0.12, 0.66], [0.12, 0.44], [0.44, 0.48], [0.6, 0.95], [0.72, 1.0], [0.8, 0.84], [0.64, 0.34], [0.3, 0.26]], 0.3, 0.04), color: W1 });
  detail.push({ geo: new THREE.BoxGeometry(0.26, 0.08, 0.62), color: DARK, mat: MX(0, 0.8, 0.38) });
  for (const z of [-0.62, 0.55]) detail.push({ geo: new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12), color: TIRE, mat: MX(0, 0.24, z, 0, 0, Math.PI / 2) });
  detail.push(rodPart([-0.3, 1.08, -0.62], [0.3, 1.08, -0.62], 0.02, DARK));
  detail.push({ geo: new THREE.BoxGeometry(0.2, 0.08, 0.05), color: [1, 0.98, 0.88], mat: MX(0, 0.92, -0.81) });
  // pengendara (jaket diberi warna per motor lewat warna instance)
  detail.push(rodPart([0, 0.88, 0.35], [0, 1.42, 0.2], 0.17, W1));
  detail.push({ geo: new THREE.SphereGeometry(0.15, 10, 8), color: [0.85, 0.85, 0.85], mat: MX(0, 1.6, 0.12) });
  for (const sx of [-1, 1]) {
    detail.push(rodPart([sx * 0.17, 1.35, 0.18], [sx * 0.26, 1.08, -0.58], 0.05, W1));
    detail.push(rodPart([sx * 0.1, 0.86, 0.3], [sx * 0.17, 0.82, -0.18], 0.07, DARK));
    detail.push(rodPart([sx * 0.17, 0.82, -0.18], [sx * 0.15, 0.38, -0.2], 0.055, DARK));
    detail.push({ geo: new THREE.SphereGeometry(0.04, 6, 5), color: SKIN, mat: MX(sx * 0.27, 1.08, -0.6) });
  }
  return { paint: mergeParts(paint), detail: mergeParts(detail) };
}
const CAR_COLORS = ['#4fc3f7', '#4fc3f7', '#4fc3f7', '#eeeeee', '#bdbdbd', '#424242', '#c62828', '#1565c0', '#2e7d32', '#f9a825', '#ffffff', '#6d4c41'].map(c => new THREE.Color(c));
const JACKETS = ['#263238', '#37474f', '#1a237e', '#4e342e', '#b71c1c', '#33691e', '#0d47a1', '#212121'].map(c => new THREE.Color(c));
function initTrafficMeshes() {
  for (let n = 0; n < NN; n++) {
    if (comp[n] !== mainComp) continue;
    for (let e = adjStart[n]; e < adjStart[n + 1]; e++) if (adjType[e] <= TRAFFIC_MAX_TYPE) { trafficNodes.push(n); break; }
  }
  const MAX = [70, 70, 40, 90];
  const pMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const dMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const white = new THREE.Color(1, 1, 1);
  [carKind(0), carKind(1), carKind(2), motoKind()].forEach((k, i) => {
    const paint = new THREE.InstancedMesh(k.paint, pMat, MAX[i]), detail = new THREE.InstancedMesh(k.detail, dMat, MAX[i]);
    for (const m of [paint, detail]) { for (let j = 0; j < MAX[i]; j++) m.setColorAt(j, white); m.frustumCulled = false; m.count = 0; scene.add(m); }
    TK.push({ paint, detail, max: MAX[i], n: 0 });
  });
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
  trafficShadow = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }), MAX.reduce((a, b) => a + b, 0));
  trafficShadow.frustumCulled = false; trafficShadow.count = 0; trafficShadow.renderOrder = 1; scene.add(trafficShadow);
}
function spawnTraffic(nCars) {
  traffic = [];
  const nMoto = Math.round(nCars * 0.6);
  for (let i = 0; i < nCars + nMoto; i++) {
    const moto = i >= nCars, ci = Math.floor(rnd() * CAR_COLORS.length);
    const kind = moto ? 3 : ci < 3 ? 2 : rnd() < 0.5 ? 1 : 0;
    traffic.push({ moto, kind, active: false, a: 0, b: 0, t: 0, len: 1, type: 4, v: 0, cruise: moto ? 9 + rnd() * 5 : 7 + rnd() * 5, x: 0, z: 0, yaw: 0,
      color: moto ? CAR_COLORS[3 + Math.floor(rnd() * 9)] : CAR_COLORS[ci], jacket: JACKETS[Math.floor(rnd() * JACKETS.length)], lane: 0 });
  }
  for (const k of TK) { k.paint.count = k.detail.count = 0; }
  for (const c of traffic) respawnCar(c, true);
}
function pickEdge(c, from, avoid) {
  const opts = [];
  for (let e = adjStart[from]; e < adjStart[from + 1]; e++) if (adjType[e] <= TRAFFIC_MAX_TYPE && adjTo[e] !== avoid) opts.push(e);
  if (!opts.length) for (let e = adjStart[from]; e < adjStart[from + 1]; e++) if (adjType[e] <= TRAFFIC_MAX_TYPE) opts.push(e);
  if (!opts.length) return false;
  // prefer bigger roads
  let e = opts[Math.floor(rnd() * opts.length)];
  if (opts.length > 1 && rnd() < 0.5) e = opts.reduce((a, b) => adjType[a] <= adjType[b] ? a : b);
  c.a = from; c.b = adjTo[e]; c.len = Math.max(0.1, adjLen[e]); c.type = adjType[e]; c.t = 0;
  c.lane = TYPE_HW[c.type] * (c.moto ? 0.7 : 0.45);
  return true;
}
function respawnCar(c, initial) {
  for (let tries = 0; tries < 40; tries++) {
    const n = trafficNodes[Math.floor(rnd() * trafficNodes.length)];
    const d = Math.hypot(NXY[2 * n] - P.x, NXY[2 * n + 1] - P.z);
    if (d < (initial ? 40 : 160) || d > 650) continue;
    if (pickEdge(c, n, -1)) { c.t = rnd() * c.len; c.active = true; c.v = c.cruise; placeCar(c); c.yaw = c.tyaw; return; }
  }
  c.active = false;
}
function placeCar(c) {
  const ax = NXY[2 * c.a], az = NXY[2 * c.a + 1], bx = NXY[2 * c.b], bz = NXY[2 * c.b + 1];
  const dx = (bx - ax) / c.len, dz = (bz - az) / c.len;
  c.x = ax + dx * c.t + dz * c.lane; c.z = az + dz * c.t - dx * c.lane;
  c.tyaw = Math.atan2(-dx, -dz);
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function updateTraffic(dt) {
  let si = 0; for (const K of TK) K.n = 0;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  for (const c of traffic) {
    if (!c.active) { respawnCar(c); if (!c.active) continue; }
    // slow down for player in front
    const dx = P.x - c.x, dz = P.z - c.z;
    const cfx = -Math.sin(c.yaw), cfz = -Math.cos(c.yaw);
    const ahead = dx * cfx + dz * cfz, lat = Math.abs(dx * cfz - dz * cfx);
    let target = c.cruise * (c.type <= 2 ? 1.25 : 1);
    if (ahead > 0 && ahead < 12 && lat < 2.6) target = 0;
    c.v += clamp(target - c.v, -9 * dt, 3 * dt);
    c.t += c.v * dt;
    while (c.t > c.len) { const over = c.t - c.len, prev = c.a; if (!pickEdge(c, c.b, prev)) { c.active = false; break; } c.t = over; }
    if (!c.active) continue;
    placeCar(c);
    c.yaw += angDiff(c.yaw, c.tyaw) * Math.min(1, dt * 5);
    if (Math.hypot(c.x - P.x, c.z - P.z) > 720) { c.active = false; continue; }
    // collision with player (OBB vs circle)
    const hw = c.moto ? 0.4 : 0.95, hd = c.moto ? 1.0 : 2.15;
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
    const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
    const qx = clamp(lx, -hw, hw), qz = clamp(lz, -hd, hd), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
    if (d < 0.6) {
      let nx, nz, depth;
      if (d > 1e-4) { const wx = ex * cs + ez * sn, wz = -ex * sn + ez * cs; nx = wx / d; nz = wz / d; depth = 0.6 - d; }
      else { nx = dx; nz = dz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; depth = 0.6; }
      P.x += nx * depth; P.z += nz * depth;
      const into = -(fx * nx + fz * nz);
      if (into > 0.2 && Math.abs(P.speed) > 4) { crash(Math.abs(P.speed) * into); P.speed *= 1 - 0.75 * into; c.v = 0; }
    }
    // render
    _q.setFromAxisAngle(_up, c.yaw);
    const K = TK[c.kind];
    if (K.n < K.max) {
      _m.compose(_p.set(c.x, 0, c.z), _q, _s.set(1, 1, 1));
      K.paint.setMatrixAt(K.n, _m); K.paint.setColorAt(K.n, c.color);
      K.detail.setMatrixAt(K.n, _m); if (c.moto) K.detail.setColorAt(K.n, c.jacket);
      K.n++;
      _m.compose(_p.set(c.x, 0.03, c.z), _q, _s.set(c.moto ? 1.0 : 2.4, 1, c.moto ? 2.2 : 5.0)); trafficShadow.setMatrixAt(si++, _m);
    }
  }
  for (const K of TK) {
    K.paint.count = K.detail.count = K.n;
    for (const m of [K.paint, K.detail]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  trafficShadow.count = si; trafficShadow.instanceMatrix.needsUpdate = true;
}

/* =========================================================
   12. AUDIO
   ========================================================= */
const AU = { ctx: null };
function initAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.ctx = ctx;
    const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); AU.master = master;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 2;
    const eg = ctx.createGain(); eg.gain.value = 0; filt.connect(eg); eg.connect(master);
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; const o2 = ctx.createOscillator(); o2.type = 'square';
    const g2 = ctx.createGain(); g2.gain.value = 0.5;
    o1.connect(filt); o2.connect(g2); g2.connect(filt); o1.start(); o2.start();
    // noise (wind)
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 600; nf.Q.value = 0.6;
    const ng = ctx.createGain(); ng.gain.value = 0; noise.connect(nf); nf.connect(ng); ng.connect(master); noise.start();
    Object.assign(AU, { o1, o2, filt, eg, ng, buf });
  } catch (e) { AU.ctx = null; }
}
function updateAudio(rpm, thr, speed, on) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime;
  const f = 38 + rpm * 150;
  AU.o1.frequency.setTargetAtTime(f, t, 0.05); AU.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  AU.filt.frequency.setTargetAtTime(500 + rpm * 1600 + thr * 400, t, 0.05);
  AU.eg.gain.setTargetAtTime(on ? 0.1 + thr * 0.08 + rpm * 0.05 : 0, t, 0.08);
  AU.ng.gain.setTargetAtTime(on ? Math.min(0.35, speed / 120) : 0, t, 0.2);
}
function beep(freqs, dur, type, vol) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime;
  freqs.forEach((f, i) => {
    const o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * dur); g.gain.linearRampToValueAtTime(vol || 0.25, t + i * dur + 0.01); g.gain.linearRampToValueAtTime(0, t + (i + 1) * dur);
    o.connect(g); g.connect(AU.master); o.start(t + i * dur); o.stop(t + (i + 1) * dur + 0.05);
  });
}
function horn() {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime;
  for (const f of [415, 520]) {
    const o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.08, t); g.gain.setValueAtTime(0.08, t + 0.35); g.gain.linearRampToValueAtTime(0, t + 0.4);
    o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + 0.45);
  }
}
function thump(strength) {
  if (!AU.ctx) return;
  const t = AU.ctx.currentTime, src = AU.ctx.createBufferSource(); src.buffer = AU.buf;
  const f = AU.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
  const g = AU.ctx.createGain(); g.gain.setValueAtTime(Math.min(0.9, strength / 15), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  src.connect(f); f.connect(g); g.connect(AU.master); src.start(t); src.stop(t + 0.4);
}
let lastCrash = 0;
function crash(impact) {
  P.shake = Math.min(1, P.shake + impact / 15);
  const now = performance.now();
  if (impact > 3 && now - lastCrash > 250) { thump(impact); lastCrash = now; }
}

/* =========================================================
   13. INPUT
   ========================================================= */
const input = { up: false, down: false, left: false, right: false, boost: false };
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'down' };
window.addEventListener('keydown', e => {
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  else if (e.code === 'KeyC') toggleCam();
  else if (e.code === 'KeyM') toggleMap();
  else if (e.code === 'KeyR') resetToRoad();
  else if (e.code === 'KeyH') horn();
});
window.addEventListener('keyup', e => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });
window.addEventListener('blur', () => { for (const k in input) input[k] = false; });
function bindTouch(id, key, fn) {
  const el = $(id);
  const on = e => { e.preventDefault(); el.classList.add('on'); if (key) input[key] = true; if (fn) fn(); };
  const off = e => { e.preventDefault(); el.classList.remove('on'); if (key) input[key] = false; };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
}
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
bindTouch('tLeft', 'left'); bindTouch('tRight', 'right'); bindTouch('tGas', 'up'); bindTouch('tBrake', 'down'); bindTouch('tBoost', 'boost');
bindTouch('tPause', null, () => togglePause()); bindTouch('tReset', null, () => resetToRoad());
document.body.classList.toggle('sentuh', isTouch);

/* =========================================================
   14. GAME STATE
   ========================================================= */
let state = 'loading', prevState = null, currentRoute = null, raceTime = 0, countdown = 0, gpsTarget = null;
let toastTimer = 0, lastLmToast = null, hudTick = 0, streetTick = 0, finishedRace = false, mmFrame = 0;
const best = id => { try { return parseFloat(localStorage.getItem('ngebut-best-' + id)) || 0; } catch (e) { return 0; } };
const setBest = (id, t) => { try { localStorage.setItem('ngebut-best-' + id, String(t)); } catch (e) { /* ignore */ } };
function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0'); }
function toast(msg, ms) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); toastTimer = (ms || 2500) / 1000; }
function show(id, on) { $(id).classList.toggle('hidden', !on); }

function placePlayerAt(x, z, yaw) { P.x = x; P.z = z; P.yaw = yaw; P.speed = 0; P.steer = 0; P.yawRate = 0; P.lean = 0; P.boost = 1; P.shake = 0; }
function startRace(rt) {
  currentRoute = rt; gpsTarget = null;
  const pts = rt.stops.map(id => LMS.find(l => l.id === id));
  route = routeFromStops(pts.map(l => ({ x: l.x, z: l.z })));
  route.cps = makeCheckpoints(route, pts.map(l => l.name));
  setRouteMesh();
  cpIndex = 0; pIdx = 0; raceTime = 0; finishedRace = false;
  const s0 = Math.min(8, route.total * 0.05);
  const [x, z, tx, tz, idx] = pathAt(s0);
  placePlayerAt(x + tz * 2.2, z - tx * 2.2, Math.atan2(-tx, -tz));
  pIdx = idx;
  spawnRivals(parseInt($('rivalSel').value, 10), s0);
  for (const r of rivals) { const [rx, rz, rtx, rtz] = pathAt(r.s); r.x = rx + rtz * r.lane; r.z = rz - rtx * r.lane; r.yaw = Math.atan2(-rtx, -rtz); r.v = 0; r.obj.position.set(r.x, 0, r.z); r.obj.rotation.y = r.yaw; }
  spawnTraffic(parseInt($('trafficSel').value, 10));
  setGate(gates[0], route.cps[0]); setGate(gates[1], route.cps[1]);
  countdown = 3; state = 'countdown';
  enterGame();
  $('cp').textContent = `Checkpoint 0/${route.cps.length} · ${(route.total / 1000).toFixed(1)} km`;
}
function startFree() {
  currentRoute = null; route = null; setRouteMesh(); gpsTarget = null;
  clearRivals(); gates.forEach(g => g.visible = false);
  const a = LMS.find(l => l.id === 'alun');
  const r = nearestRoad(a.x, a.z, 200);
  placePlayerAt(r.px + r.tz * 2, r.pz - r.tx * 2, Math.atan2(-r.tx, -r.tz));
  spawnTraffic(parseInt($('trafficSel').value, 10));
  state = 'free'; enterGame();
  $('timer').textContent = 'Mode bebas'; $('pos').textContent = ''; $('cp').textContent = 'Tekan M untuk peta & GPS';
  toast('Selamat datang di Alun-Alun Kota Malang!');
}
function enterGame() {
  initAudio();
  gfx = $('gfxSel').value; applyGfx(); rebuildPlayer();
  show('menu', false); show('result', false); show('pause', false); show('bigmap', false);
  show('hud', true); show('touch', isTouch);
  $('center').textContent = '';
}
function toMenu() {
  state = 'menu'; clearRivals(); route = null; setRouteMesh(); gates.forEach(g => g.visible = false);
  show('hud', false); show('touch', false); show('pause', false); show('result', false); show('bigmap', false); show('menu', true);
  updateAudio(0, 0, 0, false); renderRouteList(); updateMyBike();
}
function togglePause() {
  if (state === 'paused') { state = prevState; show('pause', false); return; }
  if (['race', 'free', 'countdown'].includes(state)) { prevState = state; state = 'paused'; show('pause', true); show('restartBtn', !!currentRoute); updateAudio(0, 0, 0, false); }
}
function toggleMap() {
  if (state === 'map') { state = prevState; show('bigmap', false); return; }
  if (['race', 'free', 'countdown', 'paused'].includes(state)) {
    prevState = state === 'paused' ? prevState : state; state = 'map'; show('pause', false); show('bigmap', true);
    $('bigmapHint').textContent = currentRoute ? 'Peta rute balapan (GPS hanya di mode bebas)' : 'Klik landmark atau pilih di bawah untuk mengaktifkan GPS';
    updateAudio(0, 0, 0, false); requestAnimationFrame(drawBigMap);
  }
}
function toggleCam() { camMode = 1 - camMode; cockpitHolder.visible = camMode === 0; playerBike.visible = camMode === 1; }
function resetToRoad() {
  if (!['race', 'free'].includes(state)) return;
  if (route && currentRoute) {
    const [x, z, tx, tz] = pathAt(route.cum[pIdx]);
    placePlayerAt(x + tz * 2, z - tx * 2, Math.atan2(-tx, -tz));
  } else {
    const r = nearestRoad(P.x, P.z, 400); if (r.seg < 0) return;
    let tx = r.tx, tz = r.tz; if (-Math.sin(P.yaw) * tx - Math.cos(P.yaw) * tz < 0) { tx = -tx; tz = -tz; }
    placePlayerAt(r.px + tz * 2, r.pz - tx * 2, Math.atan2(-tx, -tz));
  }
  toast('Kembali ke jalan', 1200);
}
function setGps(lm) {
  if (currentRoute) return;
  gpsTarget = lm;
  route = routeFromStops([{ x: P.x, z: P.z }, { x: lm.x, z: lm.z }]);
  route.cps = [{ i: route.n - 1, name: lm.name, final: true }];
  cpIndex = 0; pIdx = 0; setRouteMesh(); setGate(gates[0], route.cps[0]); gates[1].visible = false;
  $('cp').textContent = `GPS ➜ ${lm.name} · ${(route.total / 1000).toFixed(1)} km`;
  toggleMap(); toast('GPS: ' + lm.name);
}
function clearGps() { gpsTarget = null; if (!currentRoute) { route = null; setRouteMesh(); gates.forEach(g => g.visible = false); $('cp').textContent = 'Tekan M untuk peta & GPS'; } }

function finishRace() {
  finishedRace = true; state = 'finished';
  const place = 1 + rivals.filter(r => r.finished && r.finishTime < raceTime).length;
  const b = best(currentRoute.id), isBest = !b || raceTime < b;
  if (isBest) setBest(currentRoute.id, raceTime);
  beep([660, 880, 1320], 0.14, 'triangle', 0.3);
  const rt = currentRoute, km = (route.total / 1000).toFixed(1);
  setTimeout(() => {
    if (state !== 'finished' || currentRoute !== rt) return;
    $('resRoute').textContent = rt.name + ' · ' + km + ' km';
    $('resPos').textContent = rivals.length ? `Juara ${place}` : 'FINISH!';
    $('resTime').textContent = fmt(raceTime);
    $('resBest').textContent = isBest ? '🏆 Rekor baru!' : 'Rekor terbaik: ' + fmt(b);
    show('result', true); show('touch', false); updateAudio(0, 0, 0, false);
  }, 1200);
}

/* =========================================================
   15. MAIN UPDATE
   ========================================================= */
const GEARS = [0, 18, 38, 60, 85, 115, 999];
function updatePlayer(dt) {
  const canMove = state === 'race' || state === 'free';
  const thr = canMove && input.up ? 1 : 0, brk = canMove && input.down ? 1 : 0;
  const st = canMove ? (input.left ? 1 : 0) - (input.right ? 1 : 0) : 0;
  const v0 = Math.abs(P.speed), sRate = st === 0 ? 7 : lerp(5.5, 2.6, clamp(v0 / 35, 0, 1));
  P.steer += clamp(st - P.steer, -dt * sRate, dt * sRate);
  const r = nearestRoad(P.x, P.z, 40);
  P.offroad = r.edge > 2.2;
  const roadTx = r.tx, roadTz = r.tz, onRoad = r.edge < 0.5;
  const boosting = input.boost && thr && P.boost > 0.02 && !P.offroad;
  const vmax = P.offroad ? (PH.offVmax || 13) : boosting ? PH.vboost : PH.vmax;
  let a = 0;
  if (thr) a += P.speed < 0 ? 14 : (boosting ? PH.accB : PH.acc) * Math.pow(Math.max(0, 1 - P.speed / vmax), 0.55);
  if (brk) a -= P.speed > 0.5 ? PH.brake : 5;
  const sgn = Math.sign(P.speed);
  a -= sgn * (0.3 + 0.0008 * P.speed * P.speed + (P.offroad ? (PH.offDrag != null ? PH.offDrag : 3) : 0) + (!thr && !brk ? 1.1 : 0));
  if (P.speed > vmax) a -= 4;
  P.speed += a * dt;
  if (brk && P.speed < -6) P.speed = -6;
  if (!thr && !brk && Math.abs(P.speed) < 0.3) P.speed = 0;
  if (sgn > 0 && P.speed < 0 && !brk) P.speed = 0;
  if (boosting) P.boost = Math.max(0, P.boost - dt * PH.drain); else P.boost = Math.min(1, P.boost + dt * PH.regen);
  const v = Math.abs(P.speed);
  const yawTarget = P.steer * Math.min(v / 2.6, PH.yawK / Math.max(v, 0.1), 1.6 * PH.yawK / 11) * (P.speed < 0 ? -1 : 1);
  P.yawRate = lerp(P.yawRate || 0, yawTarget, Math.min(1, dt * 12));
  const yawRate = P.yawRate;
  P.yaw += yawRate * dt;
  // bantuan lurus: kalau tidak menyetir dan arah motor hampir searah jalan, pelan-pelan diluruskan
  if (st === 0 && onRoad && P.speed > 6 && P.assist !== false) {
    let ry = Math.atan2(-roadTx, -roadTz), d = angDiff(P.yaw, ry);
    if (Math.abs(d) > Math.PI / 2) d = angDiff(P.yaw, ry + Math.PI);
    if (Math.abs(d) < 0.22) P.yaw += d * Math.min(1, dt * 1.4);
  }
  P.lean = lerp(P.lean, clamp(Math.atan(v * yawRate / G), -0.75, 0.75), Math.min(1, dt * 6));
  // move with substeps + collisions
  const steps = v > 20 ? 3 : 1, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  for (let i = 0; i < steps; i++) {
    P.x += fx * P.speed * dt / steps; P.z += fz * P.speed * dt / steps;
    const h = collide(P, 0.55);
    if (h) {
      const into = -(fx * h.nx + fz * h.nz) * Math.sign(P.speed);
      if (into > 0) {
        if (v > 3) crash(v * into);
        if (into < 0.7 && P.speed > 0) {
          // glancing hit: scrape along the wall instead of stopping dead
          const tx = -h.nz, tz = h.nx, sgnT = (fx * tx + fz * tz) >= 0 ? 1 : -1;
          const wallYaw = Math.atan2(-tx * sgnT, -tz * sgnT);
          P.yaw += angDiff(P.yaw, wallYaw) * 0.5;
          P.speed *= 1 - 0.45 * into;
        } else P.speed *= Math.max(0.1, 1 - 0.9 * into);
      }
    }
  }
  P.x = clamp(P.x, minX + 10, maxX - 10); P.z = clamp(P.z, minZ + 10, maxZ - 10);
  P.shake = Math.max(0, P.shake - dt * 2.5);
  if (P.offroad && v > 3) P.shake = Math.max(P.shake, 0.12);
  P.bobT += dt * (2 + v * 0.35);
  // gear / rpm
  const kmh = v * 3.6;
  let gi = 0; while (gi < GEARS.length - 2 && kmh >= GEARS[gi + 1]) gi++;
  let rpm = kmh < 1 ? 0.12 + thr * 0.55 : 0.28 + 0.72 * clamp((kmh - GEARS[gi]) / (GEARS[gi + 1] - GEARS[gi]), 0, 1);
  if (gi === GEARS.length - 2) rpm = clamp(0.5 + (kmh - 115) / 80, 0.5, 1);
  P.rpm = lerp(P.rpm || 0, rpm, Math.min(1, dt * 8)); P.gear = kmh < 1 ? 'N' : P.speed < 0 ? 'R' : String(gi + 1);
  P.thr = thr; P.boosting = boosting;
  updateAudio(P.rpm, thr, kmh, true);
}
function updateCamera(dt) {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), lx = -Math.cos(P.yaw), lz = Math.sin(P.yaw);
  const sh = P.shake, nt = P.bobT * 3.1, jx = (Math.sin(nt * 1.7) + Math.sin(nt * 2.9 + 1.3)) * sh * 0.025, jy = (Math.sin(nt * 2.3 + 0.7) + Math.sin(nt * 3.7)) * sh * 0.025;
  const v = Math.abs(P.speed);
  const e = cockpit.userData.eye;
  spinBike(cockpit, P.speed, dt, P.steer * clamp(0.45 - v * 0.012, 0.06, 0.45));
  spinBike(playerBike, P.speed, dt, P.steer * clamp(0.45 - v * 0.012, 0.06, 0.45));
  if (camMode === 0) {
    const head = Math.sin(P.lean) * e.y;
    const bob = Math.sin(P.bobT) * Math.min(0.025, v * 0.0012);
    camera.position.set(P.x + lx * head - fx * e.z, e.y * Math.cos(P.lean) + bob + jy, P.z + lz * head - fz * e.z);
    // keep the head out of walls when leaning next to a building
    const headPos = { x: camera.position.x, z: camera.position.z };
    if (collide(headPos, 0.3)) camera.position.set(headPos.x, camera.position.y, headPos.z);
    camera.rotation.set(-0.1 + jy * 0.5, P.yaw + jx * 0.3, P.lean * 0.75 + jx * 0.4);
  } else {
    const back = 5.2;
    const tx = P.x - fx * back, tz = P.z - fz * back;
    camera.position.set(lerp(camera.position.x, tx, Math.min(1, dt * 8)), 2.3 + jy, lerp(camera.position.z, tz, Math.min(1, dt * 8)));
    camera.lookAt(P.x + fx * 3, 1.0, P.z + fz * 3);
    playerBike.position.set(P.x, 0, P.z); playerBike.rotation.y = P.yaw; playerBike.userData.lean.rotation.z = P.lean;
  }
  const targetFov = (camera.aspect < 0.8 ? 82 : 70) + Math.min(18, v * 0.3) + (P.boosting ? 8 : 0); // HP tegak: pandangan lebih lebar
  if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov = lerp(camera.fov, targetFov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
  sky.position.set(camera.position.x, 0, camera.position.z);
}
function updateProgress() {
  if (!route) return;
  // track nearest path index within window
  let best = pIdx, bd = Infinity;
  const nextCp = route.cps && cpIndex < route.cps.length ? route.cps[cpIndex].i : route.n - 1;
  const lo = Math.max(0, pIdx - 15), hi = Math.min(route.n - 1, Math.max(pIdx + 70, nextCp + 5));
  for (let i = lo; i <= hi; i++) { const d = (route.x[i] - P.x) ** 2 + (route.z[i] - P.z) ** 2; if (d < bd) { bd = d; best = i; } }
  pIdx = best; const distToPath = Math.sqrt(bd);
  // checkpoints
  const cps = route.cps;
  if (cpIndex < cps.length) {
    const cp = cps[cpIndex];
    const dcp = Math.hypot(route.x[cp.i] - P.x, route.z[cp.i] - P.z);
    if ((pIdx >= cp.i - 2 && distToPath < 30) || dcp < 14) {
      cpIndex++;
      if (cp.final) {
        if (currentRoute) { beep([880], 0.1); finishRace(); }
        else { toast('📍 Sampai di ' + cp.name + '!'); beep([660, 990], 0.12, 'triangle'); gpsTarget = null; route = null; setRouteMesh(); gates.forEach(g => g.visible = false); $('cp').textContent = 'Tekan M untuk peta & GPS'; return; }
      } else {
        beep([880, 1320], 0.08, 'triangle', 0.2);
        if (cp.name) toast('✔ ' + cp.name);
      }
      setGate(gates[0], cps[cpIndex]); setGate(gates[1], cps[cpIndex + 1]);
      if (currentRoute) $('cp').textContent = `Checkpoint ${cpIndex}/${cps.length} · sisa ${((route.total - route.cum[pIdx]) / 1000).toFixed(1)} km`;
    }
  }
  // warnings + arrow
  let warn = '';
  if (state === 'race' || state === 'free') {
    if (distToPath > 45) warn = 'Kembali ke rute! (tekan R)';
    else {
      const a = Math.max(0, pIdx - 2), b = Math.min(route.n - 1, pIdx + 2);
      const tx = route.x[b] - route.x[a], tz = route.z[b] - route.z[a];
      if (Math.abs(P.speed) > 6 && (-Math.sin(P.yaw) * tx - Math.cos(P.yaw) * tz) < -0.5 * Math.hypot(tx, tz)) warn = 'Arah salah! Putar balik';
    }
  }
  $('warn').textContent = warn; show('warn', !!warn);
  if (cpIndex < cps.length) {
    const c = cps[cpIndex];
    const tgt = Math.min(c.i, pIdx + 25);
    const ang = Math.atan2(-(route.x[tgt] - P.x), -(route.z[tgt] - P.z));
    $('arrowG').setAttribute('transform', `rotate(${(-angDiff(P.yaw, ang)) * 180 / Math.PI} 28 28)`);
    show('arrow', true);
  } else show('arrow', false);
}
function updateHud(dt) {
  const kmh = Math.round(Math.abs(P.speed) * 3.6);
  $('speed').textContent = kmh; $('gear').textContent = P.gear || 'N';
  $('rpmFill').style.width = (P.rpm * 100).toFixed(0) + '%';
  $('boostFill').style.width = (P.boost * 100).toFixed(0) + '%';
  if (camMode === 0 && (hudTick += dt) > 0.1) { hudTick = 0; drawDash(kmh, P.gear || 'N', P.rpm || 0); }
  if (state === 'race') {
    $('timer').textContent = fmt(raceTime);
    if (rivals.length) {
      const myS = route.cum[pIdx];
      const ahead = rivals.filter(r => r.finished || r.s > myS).length;
      $('pos').textContent = `Posisi ${ahead + 1}/${rivals.length + 1}`;
    } else $('pos').textContent = '';
  }
  if ((streetTick += dt) > 0.3) {
    streetTick = 0;
    const r = nearestRoad(P.x, P.z, 40);
    const nm = r.seg >= 0 && r.edge < 6 && W[r.way][1] >= 0 ? D.names[W[r.way][1]] : (r.edge < 6 ? 'Jalan tanpa nama' : '—');
    $('street').textContent = nm;
    let near = null, nd = 75;
    for (const o of landmarkObjs) { const d = Math.hypot(o.lm.x - P.x, o.lm.z - P.z); if (d < nd) { nd = d; near = o.lm; } }
    if (near && near !== lastLmToast) { lastLmToast = near; toast('📍 ' + near.name + (near.approx ? ' (lokasi perkiraan)' : '')); }
    if (!near && lastLmToast && Math.hypot(lastLmToast.x - P.x, lastLmToast.z - P.z) > 150) lastLmToast = null;
  }
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('show'); }
  // on low graphics (phones) redraw the minimap every other frame
  if (gfx === 'high' || (mmFrame = (mmFrame + 1) % 2) === 0) drawMinimap();
}

let lastT = performance.now(), tileTick = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  step(dt, now);
}
function step(dt, now, noRender) {
  if (state === 'loading') return;
  const playing = ['race', 'free', 'countdown', 'finished'].includes(state);
  if (state === 'garage') { stepGarage(dt); return; }
  cockpitHolder.visible = playing && camMode === 0;
  playerBike.visible = playing && camMode === 1;
  if (playing) {
    if (state === 'countdown') {
      const before = Math.ceil(countdown);
      countdown -= dt;
      const after = Math.ceil(countdown);
      if (after !== before && after > 0) beep([440], 0.15, 'square', 0.15);
      $('center').textContent = countdown > 0 ? String(after) : '';
      if (countdown <= 0) { state = 'race'; $('center').textContent = 'GO!'; beep([880], 0.35, 'square', 0.2); setTimeout(() => { if ($('center').textContent === 'GO!') $('center').textContent = ''; }, 900); }
    }
    if (state === 'race') raceTime += dt;
    updatePlayer(dt);
    if (state === 'finished') { P.speed *= Math.max(0, 1 - dt * 1.2); }
    updateRivals(dt);
    updateTraffic(dt);
    updateProgress();
    updateCamera(dt);
    updateHud(dt);
  } else if (state === 'menu') {
    // slow orbit over the city
    const t = now / 1000 * 0.05, a = LMS[0];
    camera.position.set(a.x + Math.cos(t) * 260, 120, a.z + Math.sin(t) * 260);
    camera.lookAt(a.x, 0, a.z); sky.position.set(camera.position.x, 0, camera.position.z);
  }
  if ((tileTick += dt) > 0.15 || state === 'menu') { tileTick = 0; camera.updateMatrixWorld(); updateTiles(); }
  if (!noRender && state !== 'map' && state !== 'paused') renderer.render(scene, camera);
}

/* =========================================================
   15b. GARASI (pilih motor, cat, aksesori; beli pakai koin portal)
   ========================================================= */
const GG = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(30, 1, 0.1, 200), turn: new THREE.Group(), bike: null, id: 'gesit', look: null, rot: 0.75, spinV: 0.18, drag: null, tab: 'motor' };
(function setupGarage() {
  const s = GG.scene;
  const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#1b2433'); gr.addColorStop(0.55, '#0b0f16'); gr.addColorStop(1, '#040507');
  x.fillStyle = gr; x.fillRect(0, 0, 16, 256); s.background = new THREE.CanvasTexture(c);
  s.add(new THREE.HemisphereLight(0xc4d6ff, 0x0b0d12, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.05); key.position.set(3, 5, 3.5); s.add(key);
  const rim = new THREE.DirectionalLight(0x7fd8ff, 0.9); rim.position.set(-4, 2.5, -3); s.add(rim);
  const warm = new THREE.DirectionalLight(0xffc27a, 0.55); warm.position.set(4, 1.5, -4); s.add(warm);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.7, 72), new THREE.MeshStandardMaterial({ color: 0x0d1219, metalness: 0.85, roughness: 0.32, envMap: ENVMAP }));
  floor.rotation.x = -Math.PI / 2; s.add(floor);
  GG.ring = new THREE.Mesh(new THREE.RingGeometry(2.62, 2.7, 96), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  GG.ring.rotation.x = -Math.PI / 2; GG.ring.position.y = 0.003; s.add(GG.ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.712, 96), new THREE.MeshBasicMaterial({ color: 0x2a3646 }));
  ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.003; s.add(ring2);
  const base = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshBasicMaterial({ color: 0x06080b }));
  base.rotation.x = -Math.PI / 2; base.position.y = -0.01; s.add(base);
  s.add(GG.turn);
})();
function layoutGarage() {
  const w = window.innerWidth, h = window.innerHeight, narrow = w < 820 || h > w;
  GG.cam.aspect = w / h;
  GG.cam.position.set(0, 1.25, Math.max(6.2, 1.3 / (Math.tan(15 * Math.PI / 180) * GG.cam.aspect))); GG.cam.lookAt(0, 0.55, 0);
  if (narrow) GG.cam.setViewOffset(w, h, 0, h * 0.24, w, h); else GG.cam.setViewOffset(w, h, Math.min(220, w * 0.2), 0, w, h);
  GG.cam.updateProjectionMatrix();
}
window.addEventListener('resize', () => { if (state === 'garage') layoutGarage(); });
function stepGarage(dt) {
  if (!GG.drag) GG.rot += GG.spinV * dt;
  GG.turn.rotation.y = GG.rot;
  if (GG.bike) spinBike(GG.bike, 0.6, dt);
  renderer.render(GG.scene, GG.cam);
}
function previewGarage() {
  if (GG.bike) { GG.turn.remove(GG.bike); NB.dispose(GG.bike); }
  GG.bike = NB.build(GG.id, GG.look, { dash: dashTex, lite: false, rider: false });
  GG.turn.add(GG.bike);
  GG.ring.material.color.set(NB.opt('accent', GG.look.accent).hex);
  dashAccent = NB.opt('accent', GG.look.accent).hex; drawDash(0, 'N', 0);
}
function unowned() {
  const list = [];
  if (!owns('bike', GG.id)) { const b = bikeOf(GG.id); list.push({ key: 'bike:' + b.id, nama: b.nama, harga: b.harga }); }
  const bawaan = bikeOf(GG.id).look || {};
  for (const slot in NB.OPT) { const o = NB.opt(slot, GG.look[slot]); if (!owns(slot, o.id) && bawaan[slot] !== o.id) list.push({ key: slot + ':' + o.id, nama: ['wing', 'fin', 'glow'].includes(slot) ? o.nama : NB.SLOT_NAMES[slot] + ' ' + o.nama, harga: o.harga }); }
  return list;
}
const coinHtml = n => '<i class="koin"></i>' + Number(n).toLocaleString('id-ID');
function optButton(slot, o) {
  const on = GG.look[slot] === o.id, mine = owns(slot, o.id);
  const hex = slot === 'rim' && o.id === 'aksen' ? NB.opt('accent', GG.look.accent).hex : (slot === 'helm' && o.id === 'cat') ? NB.opt('paint', GG.look.paint).hex : (slot === 'helm' && o.id === 'aksen') ? NB.opt('accent', GG.look.accent).hex : o.hex;
  const sw = hex ? `<span class="sw" style="background:${hex}"></span>` : '';
  return `<button class="opt${on ? ' on' : ''}${hex ? ' sw-opt' : ''}" data-slot="${slot}" data-id="${o.id}" title="${o.nama}${mine ? '' : ' · ' + o.harga + ' koin'}">${sw}<span class="on-nm">${o.nama}</span>${mine ? '' : `<span class="price">${coinHtml(o.harga)}</span>`}</button>`;
}
function renderGarage() {
  const b = bikeOf(GG.id), body = $('gBody');
  $('gName').textContent = b.nama; $('gKelas').textContent = b.kelas;
  $('gSaldo').innerHTML = coinHtml(KOIN.saldo());
  document.querySelectorAll('#gTabs button').forEach(t => t.classList.toggle('on', t.dataset.t === GG.tab));
  let h = '';
  if (GG.tab === 'motor') {
    const bkBtn = x => `<button class="bk${x.id === GG.id ? ' on' : ''}" data-bike="${x.id}"><b>${x.nama}</b><small>${x.id === GAR.bike ? 'Dipakai' : owns('bike', x.id) ? 'Milikmu' : coinHtml(x.harga)}</small></button>`;
    h += '<h3>Motor jalanan</h3><div class="bikes">' + NB.BIKES.filter(x => x.real).map(bkBtn).join('') + '</div>';
    h += '<h3>Motor konsep</h3><div class="bikes">' + NB.BIKES.filter(x => !x.real).map(bkBtn).join('') + '</div>';
    h += `<p class="bdesc">${b.desc}</p><div class="stats">` + NB.stats(b).map(([n, v, t]) => {
      const cur = NB.stats(bikeOf(GAR.bike)).find(s => s[0] === n)[1];
      return `<div class="st"><span>${n}</span><div class="bar"><i style="width:${(v * 100).toFixed(0)}%"></i><em style="left:${(cur * 100).toFixed(0)}%"></em></div><b>${t}</b></div>`;
    }).join('') + '</div>';
    if (GG.id !== GAR.bike) h += '<p class="note">Garis tipis di batang = motor yang sedang kamu pakai.</p>';
  } else {
    const groups = GG.tab === 'warna' ? ['paint', 'finish', 'accent', 'stripe'] : ['rim', 'glass', 'helm', 'exhaust', 'wing', 'fin', 'glow'];
    for (const slot of groups) h += `<h3>${NB.SLOT_NAMES[slot]}</h3><div class="opts">` + NB.OPT[slot].map(o => optButton(slot, o)).join('') + '</div>';
  }
  body.innerHTML = h;
  // bilah beli
  const need = unowned(), total = need.reduce((a, n) => a + n.harga, 0), saldo = KOIN.saldo();
  show('gBuy', need.length > 0);
  if (need.length) {
    $('gBuyText').innerHTML = `<small>Belum dimiliki</small>${need.map(n => n.nama).join(', ')}`;
    const btn = $('gBuyBtn'); btn.disabled = saldo < total;
    btn.innerHTML = saldo < total ? `Koin kurang ${coinHtml(total - saldo)}` : `Beli ${coinHtml(total)}`;
    show('gGetCoin', saldo < total && onPortal);
  }
  $('gBack').textContent = window.innerWidth < 520 ? '←' : need.length ? '← Batal & kembali' : '← Selesai';
}
function openGarage() {
  if (state !== 'menu') return;
  GG.id = GAR.bike; GG.look = savedLook(GG.id); GG.tab = GG.tab || 'motor';
  state = 'garage'; show('menu', false); show('garage', true);
  layoutGarage(); previewGarage(); renderGarage();
}
function closeGarage() {
  if (owns('bike', GG.id)) GAR.bike = GG.id;
  saveGarasi();
  if (GG.bike) { GG.turn.remove(GG.bike); NB.dispose(GG.bike); GG.bike = null; }
  show('garage', false); rebuildPlayer(); toMenu();
}
function commitLook() {
  // simpan hanya bagian yang sudah dimiliki
  const l = Object.assign({}, GG.look);
  for (const k in NB.OPT) if (!owns(k, l[k])) l[k] = savedLook(GG.id)[k];
  GAR.looks[GG.id] = l; saveGarasi();
}
$('gBody').addEventListener('click', e => {
  const bk = e.target.closest('[data-bike]'), op = e.target.closest('[data-slot]');
  if (bk) { GG.id = bk.dataset.bike; GG.look = savedLook(GG.id); previewGarage(); renderGarage(); }
  else if (op) { GG.look[op.dataset.slot] = op.dataset.id; previewGarage(); commitLook(); renderGarage(); }
});
document.querySelectorAll('#gTabs button').forEach(t => t.onclick = () => { GG.tab = t.dataset.t; renderGarage(); $('gBody').scrollTop = 0; });
$('gBuyBtn').onclick = () => {
  const need = unowned(), total = need.reduce((a, n) => a + n.harga, 0);
  if (!need.length) return;
  if (!KOIN.spend(total, 'Ngebut Malang: ' + need.map(n => n.nama).join(', ').slice(0, 60))) { renderGarage(); return; }
  for (const n of need) if (!GAR.owned.includes(n.key)) GAR.owned.push(n.key);
  commitLook(); saveGarasi(); beep([660, 990, 1320], 0.1, 'triangle', 0.25);
  renderGarage(); toastG('Berhasil! Sudah jadi milikmu.');
};
$('gBack').onclick = closeGarage;
$('gGetCoin').onclick = () => { location.href = '../5bip-xdq3-ghj1/#/koin'; };
function toastG(t) { const el = $('gToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastG.t); toastG.t = setTimeout(() => el.classList.remove('show'), 2200); }
canvas.addEventListener('pointerdown', e => { if (state === 'garage') { GG.drag = { x: e.clientX, r: GG.rot }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => { if (state === 'garage' && GG.drag) GG.rot = GG.drag.r + (e.clientX - GG.drag.x) * 0.012; });
const endDrag = () => { GG.drag = null; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
function updateMyBike() { const b = bikeOf(GAR.bike); $('myBike').textContent = b.nama; $('myBikeKelas').textContent = b.kelas; }

/* =========================================================
   16. MENU WIRING
   ========================================================= */
function renderRouteList() {
  const el = $('routeList'); el.innerHTML = '';
  for (const r of ROUTES) {
    const b = document.createElement('button'); b.className = 'rbtn';
    const bt = best(r.id);
    const names = r.stops.map(id => (LMS.find(l => l.id === id) || {}).name || id);
    b.innerHTML = `<b>${r.name}</b><small><span class="tag ${r.jarak}">${r.jarak}</span>${r.km ? r.km.toFixed(1) + ' km' : ''}${bt ? ' · rekor ' + fmt(bt) : ''}</small><small>${names[0]} ➜ ${names[names.length - 1]}</small>`;
    b.title = names.join(' ➜ ');
    b.onclick = () => startRace(r);
    el.appendChild(b);
  }
}
$('freeBtn').onclick = startFree;
$('garageBtn').onclick = openGarage;
$('resumeBtn').onclick = togglePause;
$('restartBtn').onclick = () => { show('pause', false); if (currentRoute) startRace(currentRoute); };
$('mapBtn').onclick = () => toggleMap();
$('quitBtn').onclick = toMenu;
$('againBtn').onclick = () => startRace(currentRoute);
$('menuBtn').onclick = toMenu;
$('bigmapClose').onclick = toggleMap;
$('gpsClear').onclick = () => { clearGps(); drawBigMap(); };
bm.addEventListener('click', e => {
  if (!bmView || currentRoute) return;
  const rect = bm.getBoundingClientRect(), cx = e.clientX - rect.left, cy = e.clientY - rect.top;
  let best = null, bd = 18;
  for (const o of landmarkObjs) {
    const sx = bmView.ox + (o.lm.x - minX) * MS * bmView.s, sy = bmView.oy + (o.lm.z - minZ) * MS * bmView.s;
    const d = Math.hypot(sx - cx, sy - cy); if (d < bd) { bd = d; best = o.lm; }
  }
  if (best) setGps(best);
});
window.addEventListener('resize', () => { if (state === 'map') drawBigMap(); });
function fillLandmarkList() {
  const el = $('lmList');
  for (const lm of LMS) {
    const b = document.createElement('button'); b.textContent = lm.name; b.onclick = () => { if (!currentRoute) setGps(lm); };
    el.appendChild(b);
  }
}

/* =========================================================
   17. BOOT
   ========================================================= */
async function boot() {
  const L = $('loading');
  applyGfx();
  L.textContent = 'Menggambar jalan-jalan Malang…'; await nextFrame();
  const junctions = buildGround();
  L.textContent = 'Menempatkan landmark…'; await nextFrame();
  const treeSpots = placeLandmarks();
  L.textContent = 'Membangun gedung & pepohonan…'; await nextFrame();
  genCity(treeSpots, junctions);
  buildTiles();
  L.textContent = 'Menyiapkan peta & lalu lintas…'; await nextFrame();
  buildMapCanvas();
  initTrafficMeshes();
  // pre-compute route lengths for the menu
  for (const r of ROUTES) {
    const pts = r.stops.map(id => LMS.find(l => l.id === id));
    const path = routeFromStops(pts.map(l => ({ x: l.x, z: l.z })));
    r.km = path.total / 1000;
  }
  rebuildPlayer(true); updateMyBike();
  fillLandmarkList();
  renderRouteList();
  show('loading', false); show('menuBody', true);
  state = 'menu';
  // debug hooks (used for automated testing)
  window.__ngebut = {
    P, routes: ROUTES, buildingCount: () => buildingCount, startRace, startFree, input,
    tick(seconds) { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) step(1 / 60, performance.now(), i < n - 1); return { state, raceTime, cpIndex, pIdx, rivals: rivals.map(r => r.s | 0) }; },
    route: () => route, traffic: () => traffic, info3d: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, ground: scene.children.filter(o => o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position).map(o => o.geometry.attributes.position.count / 3).sort((a, b) => b - a).slice(0, 8) }), garage: { open: openGarage, close: closeGarage, GG, GAR, KOIN, render: renderGarage },
    info: () => ({ state, cpIndex, cps: route && route.cps.length, pIdx, total: route && route.total, x: P.x, z: P.z, speed: P.speed })
  };
}
requestAnimationFrame(frame);
boot().catch(err => { console.error(err); $('loading').textContent = 'Terjadi kesalahan saat memuat: ' + err.message; });
})();
