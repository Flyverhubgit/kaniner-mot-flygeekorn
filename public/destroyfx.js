// ===================================================================
//  [NY] MER ØDELEGGELSE 🔥💨 (lastes etter prolook.js) – billige effekter, ingen tusenvis av fysikk-biter
//  DF_FIRE:  vrak av kjøretøy brenner og ryker en stund, sprengte hus ulmer (flate bilder = billig)
//  DF_DUST:  stor støvsky som henger igjen når bygninger raser / klumper faller
//  DF_REF:   raffineriet: oljetanker, gasskuler, liggende tanker og oljepumper kan sprenges (server REF_BIG):
//            ildkule som stiger, tanken blir en svidd stubb som brenner resten av runden. Kranene velter (fallblocks.js).
//  ANGRE: sett flaggene til false.
// ===================================================================
const DF_FIRE = true, DF_DUST = true, DF_REF = true;
const DF_MAX_FIRES = 16;
const dfTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const dfGroup = new THREE.Group(); scene.add(dfGroup);
const dfFires = [], dfDusts = [], dfBalls = [];
function dfSprite(color, add) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dfTex, color, transparent: true, opacity: 0, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true }));
  s.raycast = () => {}; dfGroup.add(s); return s;
}
function dfKill(o) { o.sprites.forEach(s => { dfGroup.remove(s); s.material.dispose(); }); }

// brann + røyksøyle. size ≈ meter. life i sekunder (Infinity = resten av runden)
function dfFire(x, y, z, size, life, dark) {
  if (!DF_FIRE) return null;
  const keep = dfFires.filter(f => f.life !== Infinity);
  if (life !== Infinity && keep.length >= DF_MAX_FIRES) { const old = keep[0]; dfKill(old); dfFires.splice(dfFires.indexOf(old), 1); }
  const flames = [], puffs = [], sprites = [];
  const nf = size > 2 ? 4 : 3, np = size > 2 ? 12 : 8;
  for (let i = 0; i < nf; i++) { const s = dfSprite(i % 2 ? 0xff6a10 : 0xffb030, true); flames.push({ s, o: Math.random() * 9, a: i / nf * 6.28 }); sprites.push(s); }
  for (let i = 0; i < np; i++) { const s = dfSprite(dark ? 0x201c18 : 0x4a4642, false); puffs.push({ s, t: i / np }); sprites.push(s); }
  const f = { x, y, z, size, life, t: 0, flames, puffs, sprites, dark };
  dfFires.push(f); return f;
}
// støvsky ved bakken som vokser og blir borte (radius r)
function dfDust(x, y, z, r, color) {
  if (!DF_DUST) return;
  const sprites = [], parts = [], n = Math.min(18, 6 + Math.round(r * 1.5));
  for (let i = 0; i < n; i++) {
    const s = dfSprite(color || 0xc8b08a, false), a = Math.random() * 6.28, d = Math.random() * r * 0.6;
    parts.push({ s, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, vx: Math.cos(a) * (1 + Math.random() * 2), vz: Math.sin(a) * (1 + Math.random() * 2), y: y + 0.5 + Math.random() * r * 0.3, sz: r * (0.5 + Math.random() * 0.5) });
    sprites.push(s);
  }
  dfDusts.push({ parts, sprites, t: 0, life: 9 + r * 0.4, r });
  while (dfDusts.length > 8) dfKill(dfDusts.shift());
}
// ildkule som stiger (stor tank / gasskule)
function dfFireball(x, y, z, size) {
  const sprites = [], parts = [];
  for (let i = 0; i < 22; i++) {
    const hot = i < 14, s = dfSprite(hot ? (i % 3 ? 0xff7a1a : 0xffd060) : 0x2a2420, hot), a = Math.random() * 6.28, d = Math.random() * size * 0.5;
    parts.push({ s, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: y + Math.random() * size * 0.3, vy: size * (0.5 + Math.random() * 0.7), hot, sz: size * (0.6 + Math.random() * 0.5) });
    sprites.push(s);
  }
  dfBalls.push({ parts, sprites, t: 0, size });
  const d = Math.hypot(camera.position.x - x, camera.position.z - z);
  if (typeof jzShake !== 'undefined' && d < 160) jzShake = Math.max(jzShake, 1.4 * (1 - d / 160));
}

function dfFrame(dt) {
  const cam = camera.position;
  for (let k = dfFires.length - 1; k >= 0; k--) {
    const f = dfFires[k]; f.t += dt;
    const fade = f.life === Infinity ? 1 : Math.max(0, Math.min(1, (f.life - f.t) / 6));
    if (fade <= 0) { dfKill(f); dfFires.splice(k, 1); continue; }
    const far = Math.hypot(cam.x - f.x, cam.z - f.z) > 420;
    const tt = performance.now() / 1000;
    f.flames.forEach((p, i) => {
      p.s.visible = !far; if (far) return;
      const fl = 1 + Math.sin(tt * 13 + p.o) * 0.18 + Math.sin(tt * 29 + p.o) * 0.1, r = i ? f.size * 0.35 : 0;
      p.s.position.set(f.x + Math.cos(p.a + tt * 0.5) * r, f.y + f.size * (0.5 + (i ? 0.1 : 0.3)) * fl, f.z + Math.sin(p.a + tt * 0.5) * r);
      p.s.scale.set(f.size * (i ? 1.1 : 1.6) * fl, f.size * (i ? 1.6 : 2.3) * fl, 1);
      p.s.material.opacity = 0.75 * fade;
    });
    const H = 10 + f.size * 9;
    f.puffs.forEach(p => {
      p.s.visible = !far; if (far) return;
      p.t += dt / (5 + f.size); if (p.t > 1) p.t -= 1;
      const u = p.t, s = f.size * (1.2 + u * 4.5);
      p.s.position.set(f.x + u * u * 9, f.y + f.size * 1.2 + u * H, f.z + u * u * 3);
      p.s.scale.set(s, s, 1); p.s.material.opacity = Math.min(1, u * 5) * (1 - u) * (f.dark ? 0.8 : 0.6) * fade;
    });
  }
  for (let k = dfDusts.length - 1; k >= 0; k--) {
    const D = dfDusts[k]; D.t += dt; const u = D.t / D.life;
    if (u >= 1) { dfKill(D); dfDusts.splice(k, 1); continue; }
    D.parts.forEach(p => {
      const slow = Math.exp(-D.t * 0.6);
      p.x += p.vx * dt * slow; p.z += p.vz * dt * slow; p.y += dt * 0.35;
      const s = p.sz * (1 + D.t * 0.35);
      p.s.position.set(p.x, p.y, p.z); p.s.scale.set(s * 1.4, s, 1);
      p.s.material.opacity = Math.min(1, D.t * 3) * (1 - u) * 0.55;
    });
  }
  for (let k = dfBalls.length - 1; k >= 0; k--) {
    const B = dfBalls[k]; B.t += dt; const u = B.t / 4.5;
    if (u >= 1) { dfKill(B); dfBalls.splice(k, 1); continue; }
    B.parts.forEach(p => {
      p.y += p.vy * dt * Math.exp(-B.t * 0.5);
      const s = p.sz * (1 + B.t * (p.hot ? 0.5 : 0.9));
      p.s.position.set(p.x, p.y, p.z); p.s.scale.set(s, s, 1);
      p.s.material.opacity = p.hot ? Math.max(0, 1 - B.t / 2.2) : Math.min(1, B.t * 2) * (1 - u) * 0.85;
      if (p.hot) p.s.material.color.setHex(B.t > 1.2 ? 0xc04010 : B.t > 0.6 ? 0xff7a1a : 0xffd060);
    });
  }
}
function dfClear() { [dfFires, dfDusts, dfBalls].forEach(L => { L.forEach(dfKill); L.length = 0; }); dfVehWas = {}; }
socket.on('map', dfClear);
socket.on('desertLayout', dfClear);

// ---------- vrak brenner ----------
let dfVehWas = {};
function dfVehicles() {
  if (typeof dvInfo === 'undefined' || typeof dvMeshes === 'undefined') return;
  for (const v of dvInfo) {
    const was = dfVehWas[v.id]; dfVehWas[v.id] = v.alive;
    if (was === true && !v.alive) {
      const m = dvMeshes[v.id], x = m ? m.position.x : v.x, z = m ? m.position.z : v.z;
      const g = typeof hillH === 'function' ? hillH(x, z) : 0, air = v.kind === 'jet' || v.kind === 'heli';
      const y = air ? g : Math.max(g, (m ? m.position.y : v.y) - 0.3);
      dfFire(x, y + 0.6, z, v.kind === 'tank' ? 2.2 : v.kind === 'boat' ? 1.2 : 1.6, 38, true);
      dfDust(x, y, z, v.kind === 'tank' ? 7 : 5, 0x8a7a66);
      dfWreck(x, y, z, v.kind, m ? m.rotation.y : 0);
    }
  }
}
// svidd vrak blir liggende til kjøretøyet er tilbake (40 s)
const dfWrecks = [];
function dfWreck(x, y, z, kind, yaw) {
  if (kind === 'jet' || kind === 'heli' || kind === 'boat') return;
  const S = DV_SPEC[kind] || { hw: 1, hl: 2 }, g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(S.hw * 2, kind === 'tank' ? 1.2 : 0.9, S.hl * 2), mat); body.position.y = kind === 'tank' ? 0.6 : 0.55; g.add(body);
  if (kind === 'tank') { const tur = new THREE.Mesh(new THREE.BoxGeometry(S.hw * 1.2, 0.7, S.hw * 1.4), mat); tur.position.set(0.3, 1.45, -0.2); tur.rotation.set(0.15, 0.7, 0.2); g.add(tur); }
  g.position.set(x, y, z); g.rotation.set(0.05, yaw + 0.2, -0.06); g.traverse(o => { o.raycast = () => {}; }); dfGroup.add(g);
  dfWrecks.push({ g, t: 0 });
}
function dfWreckFrame(dt) {
  for (let k = dfWrecks.length - 1; k >= 0; k--) { const w = dfWrecks[k]; w.t += dt; if (w.t > 39) { dfGroup.remove(w.g); w.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); dfWrecks.splice(k, 1); } }
}
socket.on('map', () => { dfWrecks.forEach(w => dfGroup.remove(w.g)); dfWrecks.length = 0; });

// ---------- hus som sprenges: støv + ulmende røyk ----------
socket.on('blocks', d => {
  if (!d || !d.gone || d.gone.length < 14) return;
  const W = typeof voxWorld === 'function' && voxWorld(); if (!W || !W.cellPos) return;
  let cx = 0, cz = 0, cy = 1e9, n = 0;
  for (let j = 0; j < d.gone.length; j += Math.max(1, Math.floor(d.gone.length / 40))) { const [x, y, z] = W.cellPos(d.gone[j]); cx += x; cz += z; cy = Math.min(cy, y); n++; }
  cx = cx / n + 0.5; cz = cz / n + 0.5;
  const g = typeof hillH === 'function' ? Math.max(0, hillH(cx, cz)) : 0, r = Math.min(10, 3 + d.gone.length / 25);
  dfDust(cx, Math.max(g, cy), cz, r);
  if (d.gone.length >= 30 && Math.random() < 0.6) dfFire(cx, Math.max(g, cy) + 0.3, cz, 0.9, 28, false);
});
socket.on('blocksFall', d => {
  if (!d || !d.cells || d.cells.length < 10) return;
  const W = typeof voxWorld === 'function' && voxWorld(); if (!W || !W.cellPos) return;
  let cx = 0, cz = 0, n = 0;
  for (let j = 0; j < d.cells.length; j += Math.max(1, Math.floor(d.cells.length / 40))) { const [x, , z] = W.cellPos(d.cells[j]); cx += x; cz += z; n++; }
  cx = cx / n + 0.5; cz = cz / n + 0.5;
  const r = Math.min(14, 4 + d.cells.length / 30);
  if (d.topple) { const [dx, dz] = d.topple; setTimeout(() => { for (let s = 4; s <= 28; s += 8) dfDust(cx + dx * s, 0, cz + dz * s, 6, 0xb0a080); }, 1600); }
  else setTimeout(() => dfDust(cx, typeof hillH === 'function' ? Math.max(0, hillH(cx, cz)) : 0, cz, r), 700);
});

// ---------- raffineriet: tanker, kuler, pumper ----------
socket.on('blocksQuiet', d => { if (d && d.cells && typeof removeCells === 'function') removeCells(d.cells.filter(i => { const W = voxWorld(); return W && W.grid[i]; }), true); });
function dfRefBlow(i, fx) {
  if (!DF_REF || typeof refPropObjs === 'undefined' || !refPropObjs[i] || typeof refPropGroup === 'undefined' || !refPropGroup) return;
  const P = DesertMap.PROPS[i], R = refPropObjs[i]; if (!P || R.blown) return;
  R.blown = true;
  if (P.k === 'pump') {                                           // pumpa velter og blir svart
    const g = R.objs[0]; if (g) { g.rotation.z = 1.35; g.position.y -= 0.3; g.traverse(o => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.3); } }); }
    if (typeof refPumps !== 'undefined') for (let k = refPumps.length - 1; k >= 0; k--) if (g && refPumps[k].beam.parent === g) refPumps.splice(k, 1);
    if (fx) dfDust(P.x, 0, P.z, 4, 0x5a4a3a);
    dfFire(P.x, (typeof hillH === 'function' ? hillH(P.x, P.z) : 0) + 0.3, P.z, 1.0, fx ? 45 : 20, true);
    return;
  }
  R.objs.forEach(o => { o.visible = false; });
  R.fires.forEach(F => { F.cones.forEach(c => { c.m.visible = false; }); F.glow.visible = false; F.puffs.forEach(p => { p.sp.material.opacity = 0; }); });
  const G = refPropGroup, burnt = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 1, side: THREE.DoubleSide });
  const y0 = P.k === 'sphere' ? 0 : P.k === 'hcyl' ? P.y - P.r : (P.y0 || 0);
  if (P.k === 'tank') {                                           // svidd stubb med takkete kant
    const h = Math.min(4, P.h * 0.35), stub = new THREE.Mesh(new THREE.CylinderGeometry(P.r, P.r, h, 28, 1, true), burnt);
    const pos = stub.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) if (pos.getY(k) > 0) pos.setY(k, pos.getY(k) - Math.random() * h * 0.6);
    stub.position.set(P.x, y0 + h / 2, P.z); stub.raycast = () => {}; G.add(stub);
  }
  if (P.k === 'hcyl') { const o = new THREE.Mesh(new THREE.CylinderGeometry(P.r * 0.9, P.r, P.len * 0.8, 16, 1, true), burnt); o.position.set(P.x, P.y - P.r * 0.3, P.z); if (P.ax === 'x') o.rotation.z = Math.PI / 2 + 0.1; else o.rotation.x = Math.PI / 2 + 0.1; o.raycast = () => {}; G.add(o); }
  const sc = new THREE.Mesh(new THREE.CircleGeometry((P.k === 'hcyl' ? P.len / 2 : P.r) * 1.6 + 2, 24), new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  sc.rotation.x = -Math.PI / 2; sc.position.set(P.x, (typeof hillH === 'function' ? hillH(P.x, P.z) : 0) + 0.05, P.z); sc.raycast = () => {}; G.add(sc);
  const big = Math.min(5, (P.k === 'hcyl' ? P.r * 1.3 : P.r * 0.45)), fy = P.k === 'sphere' ? 0.3 : y0 + (P.k === 'tank' ? Math.min(4, P.h * 0.35) : 0.5);
  dfFire(P.x, fy, P.z, big, Infinity, true);
  if (P.k === 'tank' && P.r > 6) for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.5; dfFire(P.x + Math.cos(a) * P.r * 0.6, fy, P.z + Math.sin(a) * P.r * 0.6, P.r * 0.25, Infinity, true); }
  if (fx) { dfFireball(P.x, (P.k === 'sphere' ? P.y : y0 + (P.h || P.r * 2) * 0.6), P.z, P.k === 'hcyl' ? 8 : Math.min(18, P.r * 1.6 + 4)); dfDust(P.x, 0, P.z, Math.min(16, P.r * 1.4 + 5), 0x6a5a48); }
}
socket.on('refBlast', d => { if (d) dfRefBlow(d.i, true); });
socket.on('refBlown', list => {
  if (!Array.isArray(list)) return;
  if (!list.length) { if (typeof refineryPropsBuild === 'function' && typeof refPropObjs !== 'undefined' && refPropObjs.some(r => r && r.blown)) { refineryPropsBuild(); dfFires.filter(f => f.life === Infinity).forEach(f => { dfKill(f); dfFires.splice(dfFires.indexOf(f), 1); }); } return; }
  const go = () => list.forEach(r => { if (DesertMap.PROPS[r.i] && DesertMap.PROPS[r.i].k !== 'crane') dfRefBlow(r.i, false); });
  if (typeof refPropGroup !== 'undefined' && refPropGroup) go(); else setTimeout(go, 1500);
});

// ---------- kobles inn ----------
if (typeof renderFrame === 'function') {
  const renderFrameDF = renderFrame;
  let last = performance.now();
  renderFrame = function () {
    const r = renderFrameDF.apply(this, arguments);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    try { dfVehicles(); dfFrame(dt); dfWreckFrame(dt); } catch (e) { console.warn('destroyfx', e); }
    return r;
  };
}
