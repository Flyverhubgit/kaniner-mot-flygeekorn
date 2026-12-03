// ===================================================================
//  [NY] KRATERE 💥🕳️ (ørkenen + raffineriet)
//  Serveren sender 'crater' { x, z, r, d } når noe smeller nær bakken, og 'craters' [liste] når du kommer inn
//  (tom liste = ny runde, bakken er hel igjen). Samme regning som serveren (DesertMap.dent), så alle ser samme hull.
//  Her: bakke-flaten senkes (og blir mørk/svidd i bunnen), fysikken får ny bakke, og du kan gå ned i hullet.
//  ANGRE: CRATERS_CLIENT = false (hullene vises ikke; serveren har sin egen bryter CRATERS i server.js).
// ===================================================================
const CRATERS_CLIENT = true;
let crList = [], crColOrig = null, crColFor = null, crPhAt = 0, crPhTimer = null;

function crActive() {
  return CRATERS_CLIENT && crList.length > 0 && typeof currentMap !== 'undefined' && currentMap === 'desert';
}

// bakken under deg kan ligge under 0 i et krater (ellers starter bakken på 0)
if (CRATERS_CLIENT && typeof groundAt === 'function') {
  const groundAt0 = groundAt;
  groundAt = function (px, pz, fy) {
    const g = groundAt0(px, pz, fy);
    if (g > 0.001 || !crActive()) return g;
    const h = desertH(px, pz);
    return h < g ? h : g;
  };
}

function crMeshUpdate(i0, i1, j0, j1) {            // flytt punktene i bakke-flaten (i0..i1 x j0..j1) til den nye høyden
  const mesh = typeof desertHillMesh !== 'undefined' ? desertHillMesh : null, T = typeof DESERT_TERR !== 'undefined' ? DESERT_TERR : null;
  if (!mesh || !T) return;
  const { H, TN, TS } = T, H0 = T.H0 || H, geo = mesh.geometry;
  const pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color;
  if (crColFor !== geo) { crColOrig = Float32Array.from(col.array); crColFor = geo; }
  i0 = Math.max(0, i0 - 1); i1 = Math.min(TN - 1, i1 + 1); j0 = Math.max(0, j0 - 1); j1 = Math.min(TN - 1, j1 + 1);
  const P = pos.array, N = nor.array, C = col.array;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const k = i * TN + j;
    P[k * 3 + 1] = H[k];
    const hl = H[i > 0 ? k - TN : k], hr = H[i < TN - 1 ? k + TN : k], hd = H[j > 0 ? k - 1 : k], hu = H[j < TN - 1 ? k + 1 : k];
    const nx = hl - hr, ny = 2 * TS, nz = hd - hu, l = Math.hypot(nx, ny, nz) || 1;
    N[k * 3] = nx / l; N[k * 3 + 1] = ny / l; N[k * 3 + 2] = nz / l;
    const dep = H0[k] - H[k], f = dep > 0.05 ? 1 - Math.min(0.45, dep * 0.32) : 1;   // dypere = mørkere (svidd jord)
    C[k * 3] = crColOrig[k * 3] * f; C[k * 3 + 1] = crColOrig[k * 3 + 1] * f * (dep > 0.05 ? 0.95 : 1); C[k * 3 + 2] = crColOrig[k * 3 + 2] * f * (dep > 0.05 ? 0.9 : 1);
  }
  [pos, nor, col].forEach(a => { a.updateRange.offset = i0 * TN * 3; a.updateRange.count = (i1 - i0 + 1) * TN * 3; a.needsUpdate = true; });
}

function crPhysics() {                             // ny bakke i fysikken (maks to ganger i sekundet)
  if (typeof phHillsRefresh !== 'function') return;
  const now = performance.now();
  if (now - crPhAt > 500) { crPhAt = now; phHillsRefresh(); return; }
  if (!crPhTimer) crPhTimer = setTimeout(() => { crPhTimer = null; crPhAt = performance.now(); phHillsRefresh(); }, 500);
}

function crApply(c) {
  if (typeof DESERT_TERR === 'undefined' || !DESERT_TERR || typeof DesertMap === 'undefined' || !DesertMap.dent) return null;
  return DesertMap.dent(DESERT_TERR, c.x, c.z, c.r, c.d);
}

function crScorchClear(c) {                        // det flate svidde merket ville sveve over hullet: fjern det
  if (typeof bfxScorch === 'undefined') return;
  for (let n = bfxScorch.length - 1; n >= 0; n--) {
    const m = bfxScorch[n].m;
    if (Math.hypot(m.position.x - c.x, m.position.z - c.z) < c.r * 1.3) { m.parent && m.parent.remove(m); m.material.dispose(); m.geometry.dispose(); bfxScorch.splice(n, 1); }
  }
}

function crReplay() {                              // hele lista på nytt (ny spiller, ny runde, nytt utseende)
  if (typeof DESERT_TERR === 'undefined' || !DESERT_TERR || (!DESERT_TERR.H0 && !crList.length)) return;
  DesertMap.craterReset(DESERT_TERR);
  crList.forEach(crApply);
  crMeshUpdate(0, DESERT_TERR.TN - 1, 0, DESERT_TERR.TN - 1);
  crPhysics();
}

if (CRATERS_CLIENT) {
  socket.on('crater', c => {
    if (!c) return;
    crList.push(c);
    const rg = crApply(c);
    if (!rg) return;
    crMeshUpdate(rg[0], rg[1], rg[2], rg[3]);
    crScorchClear(c);
    crPhysics();
  });
  socket.on('craters', list => {
    crList = Array.isArray(list) ? list.slice() : [];
    crReplay();
  });
  if (typeof desertHillsRebuild === 'function') {   // nytt utseende (raffineriet): ny flate, legg hullene inn igjen
    const rebuild0 = desertHillsRebuild;
    desertHillsRebuild = function () { const r = rebuild0.apply(this, arguments); crColFor = null; if (crList.length) crReplay(); return r; };
  }
}
