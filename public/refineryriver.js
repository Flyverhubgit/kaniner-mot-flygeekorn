// ===================================================================
//  [NY] ELVA PÅ RAFFINERIET 🌊🌾 (klient)
//  Vann i elveleiet, gjørmete kanter, grønn vestbredd med høyt siv og busker (gå gjennom dem, gjem deg),
//  betongbruer der veiene krysser, og vading: sakte (45 %) og du står lavt i vannet.
//  Form og bruer: DesertMap.RIVER / riverX / PROPS 'bridge' (desertmap.js + refinerygen.js). Bottene ser ikke gjennom sivet (server.js).
//  Slå av: REFINERY_RIVER = false (da blir det bare tørr elvedal).
// ===================================================================
const REFINERY_RIVER = true, RIVER_SWIM_K = 0.45, RIVER_SINK = 0.8;
let rrGroup = null, rrReedMat = null, rrWaterTex = null;
const rrTime = { value: 0 };

function rrOn() { return REFINERY_RIVER && typeof desertOn === 'function' && desertOn() && DesertMap.RIVER && DesertMap.RIVER.on; }
function rrInWater(x, z, y) { return rrOn() && y < 0.6 && (DesertMap.inRiver(x, z) || x > DesertMap.SEA_X + 0.5); }   // [NY] også i havet (gå ut av båten)

function rrReedTex() {                                          // siv: mange tynne strå + noen dunkjevler, gjennomsiktig bakgrunn
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const bx = 4 + Math.random() * 56, top = 4 + Math.random() * 40, lean = (Math.random() - 0.5) * 14;
    x.strokeStyle = ['#5f7a2e', '#6f8a36', '#7f9a44', '#55702a', '#8fa055'][i % 5]; x.lineWidth = 1.6 + Math.random() * 1.6;
    x.beginPath(); x.moveTo(bx, 128); x.quadraticCurveTo(bx + lean * 0.3, 70, bx + lean, top); x.stroke();
    if (i % 6 === 0) { x.fillStyle = '#6a4a2a'; x.fillRect(bx + lean - 2, top, 4, 12); }
  }
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
function rrWaterTexture() {                                     // svake krusninger som flyter med strømmen
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 60; i++) { x.fillStyle = Math.random() < 0.5 ? '#dfe8ea' : '#f4fbfc'; x.fillRect(Math.random() * 64, Math.random() * 64, 6 + Math.random() * 10, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function refineryRiverBuild() {
  if (rrGroup && rrGroup.parent) rrGroup.parent.remove(rrGroup);
  rrGroup = null;
  if (!REFINERY_RIVER || !DesertMap.RIVER || !DesertMap.RIVER.on) return;
  const R = DesertMap.RIVER, hw = R.W / 2, G = rrGroup = new THREE.Group(); G.name = 'refineryRiver';
  desertScene.add(G);
  const H = (x, z) => (typeof DESERT_TERR !== 'undefined' && DESERT_TERR ? DESERT_TERR.h(x, z) : 0);
  const roads = DesertMap.PROPS.filter(p => p.k === 'road');
  const nearRoad = (x, z, m) => roads.some(r => { const dx = r.x1 - r.x0, dz = r.z1 - r.z0, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - r.x0) * dx + (z - r.z0) * dz) / L2));
    return Math.hypot(x - r.x0 - dx * t, z - r.z0 - dz * t) < r.w / 2 + m; });
  const lim = DesertMap.BOUND;

  // --- vannet: et bånd langs elva ---
  { const pos = [], uv = [], idx = []; let n = 0;
    for (let z = -lim; z <= lim; z += 3) {
      const cx = DesertMap.riverX(z), w = hw + 4.5;
      pos.push(cx - w, R.WATER, z, cx + w, R.WATER, z); uv.push(0, z / 12, w * 2 / 12, z / 12);
      if (n) idx.push(n - 2, n, n - 1, n - 1, n, n + 1); n += 2;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    rrWaterTex = rrWaterTexture();
    const w = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x3d7a80, map: rrWaterTex, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.84, depthWrite: false }));
    w.raycast = () => {}; w.renderOrder = 2; w.name = 'riverWater'; G.add(w);
  }

  // --- bruer: betongdekke med sider (rekkverket er stålklosser) ---
  DesertMap.PROPS.filter(p => p.k === 'bridge').forEach(b => {
    let v0 = 1e9, v1 = -1e9;
    for (let v = -60; v <= 60; v += 0.5) if (Math.abs(DesertMap.riverS(b.x + b.ux * v, b.z + b.uz * v)) < hw + 3) { v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    if (v0 > v1) return;
    const len = v1 - v0 + 1, top = b.h + 0.06, cv = (v0 + v1) / 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, top + 0.4, len), new THREE.MeshStandardMaterial({ color: 0xa8a49a, roughness: 0.9 }));
    m.position.set(b.x + b.ux * cv, (top - 0.4) / 2, b.z + b.uz * cv); m.rotation.y = Math.atan2(b.ux, b.uz); m.receiveShadow = true; m.raycast = () => {}; G.add(m);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(b.w - 1, len), new THREE.MeshStandardMaterial({ color: 0x3b3b3d, roughness: 0.95 }));
    lane.rotation.order = 'YXZ'; lane.rotation.y = m.rotation.y; lane.rotation.x = -Math.PI / 2; lane.position.set(m.position.x, top + 0.01, m.position.z); lane.raycast = () => {}; G.add(lane);
  });

  // --- siv og busker: tett på vestsiden, noen få strå i vannkanten på østsiden ---
  const tex = rrReedTex();
  rrReedMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, color: 0xffffff });
  rrReedMat.onBeforeCompile = sh => {                            // vinden får toppen til å svaie
    sh.uniforms.uRT = rrTime;
    sh.vertexShader = 'uniform float uRT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float sw = position.y * position.y * 0.16; vec3 ip = instanceMatrix[3].xyz;
        transformed.x += sin(uRT * 1.6 + ip.x * 0.35 + ip.z * 0.21) * sw; transformed.z += cos(uRT * 1.2 + ip.z * 0.31) * sw * 0.6; }
      #endif`);
  };
  const reedGeo = (() => {                                       // to kryssende flater, 1 x 1 m, foten på bakken
    const g1 = new THREE.PlaneGeometry(1, 1); g1.translate(0, 0.5, 0);
    const g2 = g1.clone(); g2.rotateY(Math.PI / 2);
    const pos = [...g1.attributes.position.array, ...g2.attributes.position.array], uv = [...g1.attributes.uv.array, ...g2.attributes.uv.array];
    const ix = [...g1.index.array, ...Array.from(g2.index.array, i => i + 4)];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    return g;
  })();
  const spots = [], bushes = [];
  let seed = 4242; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let z = -lim + 2; z < lim - 2; z += 1.35) for (let s = -hw + 1.5; s > -hw - R.REED; s -= 1.35) {
    const x = DesertMap.riverX(z) + s + (rnd() - 0.5) * 1.2, zz = z + (rnd() - 0.5) * 1.2;
    if (nearRoad(x, zz, 3)) continue;
    if (s < -hw - R.REED + 5 && rnd() < 0.5) continue;
    if (s > -hw && rnd() < 0.35) continue;                         // litt glissent ute i vannkanten
    if (rnd() < 0.05) { bushes.push([x, zz]); continue; }
    spots.push([x, zz, s > -hw ? 0.75 : 1]);
  }
  for (let z = -lim + 2; z < lim - 2; z += 2.6) {                // østsiden: bare en smal stripe i vannkanten
    if (rnd() < 0.4) continue;
    const x = DesertMap.riverX(z) + hw - 1 + rnd() * 2.5; if (!nearRoad(x, z, 3)) spots.push([x, z, 0.6]);
  }
  const reeds = new THREE.InstancedMesh(reedGeo, rrReedMat, spots.length), d = new THREE.Object3D(), col = new THREE.Color();
  spots.forEach(([x, z, k], i) => {
    d.position.set(x, Math.max(H(x, z), 0) - 0.05, z); d.rotation.set(0, rnd() * Math.PI, 0);
    const hgt = (2.3 + rnd() * 1.0) * k; d.scale.set(1.5 + rnd() * 0.9, hgt, 1.5 + rnd() * 0.9); d.updateMatrix(); reeds.setMatrixAt(i, d.matrix);
    col.setHSL(0.2 + rnd() * 0.06, 0.45 + rnd() * 0.15, 0.42 + rnd() * 0.12); reeds.setColorAt(i, col);
  });
  reeds.raycast = () => {}; reeds.frustumCulled = false; reeds.name = 'riverReeds'; G.add(reeds);
  // busker: knudrete grønne klumper
  const bGeo = new THREE.IcosahedronGeometry(1, 1), bp = bGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) { const f = 0.8 + Math.sin(i * 12.9898) * 0.2; bp.setXYZ(i, bp.getX(i) * f, Math.max(-0.3, bp.getY(i) * f * 0.8), bp.getZ(i) * f); }
  bGeo.computeVertexNormals();
  for (let k = 0; k < 700; k++) { const z = -lim + rnd() * lim * 2, s = -hw - 2 - rnd() * (R.REED - 2), x = DesertMap.riverX(z) + s; if (!nearRoad(x, z, 3)) bushes.push([x, z]); }
  const bush = new THREE.InstancedMesh(bGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), bushes.length);
  bushes.forEach(([x, z], i) => {
    const sc = 1.1 + rnd() * 1.2; d.position.set(x, H(x, z) + sc * 0.45, z); d.rotation.set(0, rnd() * 6, 0); d.scale.set(sc * (1 + rnd() * 0.5), sc, sc * (1 + rnd() * 0.5)); d.updateMatrix(); bush.setMatrixAt(i, d.matrix);
    col.setHSL(0.24 + rnd() * 0.07, 0.42, 0.24 + rnd() * 0.1); bush.setColorAt(i, col);
  });
  bush.raycast = () => {}; bush.frustumCulled = false; bush.name = 'riverBushes'; G.add(bush);

  // --- farge på bakken: gjørme i kanten, grønt på vestsiden ---
  if (typeof desertHillMesh !== 'undefined' && desertHillMesh) {
    const P = desertHillMesh.geometry.attributes.position, C = desertHillMesh.geometry.attributes.color;
    const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) {
      const s = DesertMap.riverS(P.getX(i), P.getZ(i)); if (s < -hw - R.REED - 12 || s > hw + 12) continue;
      const a = Math.abs(s), mud = 1 - ss(hw + 1, hw + 5, a), green = s < 0 ? (1 - ss(hw + R.REED - 4, hw + R.REED + 10, a)) * ss(hw, hw + 3, a) : (1 - ss(hw + 2, hw + 9, a)) * 0.5;
      let r = C.getX(i), g = C.getY(i), b = C.getZ(i);
      r *= 1 - 0.45 * green; g *= 1 - 0.08 * green; b *= 1 - 0.55 * green;            // grønt (gress/mose under sivet)
      r *= 1 - 0.42 * mud; g *= 1 - 0.45 * mud; b *= 1 - 0.5 * mud;                     // våt, mørk gjørme
      C.setXYZ(i, r, g, b);
    }
    C.needsUpdate = true;
  }
}

// ---------- vading: sakte og lavt i vannet (som jungel-elva) ----------
window.addEventListener('load', () => {
  if (typeof pirateSwimK === 'function') {
    const pirateSwimKRiver = pirateSwimK;
    pirateSwimK = function () { const k = pirateSwimKRiver.apply(this, arguments); return typeof player !== 'undefined' && rrInWater(player.x, player.z, player.feetY) ? k * RIVER_SWIM_K : k; };
  }
  if (typeof renderFrame === 'function') {
    const renderFrameRiver = renderFrame;
    renderFrame = function () {
      if (!rrOn()) return renderFrameRiver.apply(this, arguments);
      const sunk = [];
      const me = typeof player !== 'undefined' && rrInWater(player.x, player.z, player.feetY) && !(typeof inVehicle !== 'undefined' && inVehicle);
      if (me) camera.position.y -= RIVER_SINK;
      if (typeof others !== 'undefined') for (const id in others) { const r = others[id], g = r && r.root; if (g && g.visible && rrInWater(g.position.x, g.position.z, g.position.y)) { g.position.y -= RIVER_SINK; sunk.push(g); } }
      try { return renderFrameRiver.apply(this, arguments); }
      finally { if (me) camera.position.y += RIVER_SINK; sunk.forEach(g => g.position.y += RIVER_SINK); }
    };
  }
});

// ---------- hver ramme: vind i sivet, strøm i vannet ----------
(function rrLoop() {
  requestAnimationFrame(rrLoop);
  if (!rrGroup || !rrOn()) return;
  rrTime.value = performance.now() / 1000;
  if (rrWaterTex) rrWaterTex.offset.y = rrTime.value * 0.05;
})();

refineryRiverBuild();
