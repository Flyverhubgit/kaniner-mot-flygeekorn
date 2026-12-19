// ===================================================================
//  [NY] OLJERAFFINERIET 🏭 – runde ting tegnet pent (klient)
//  Klossene inni tankene, tårnene og rørene er usynlige (de gir kollisjon). Her tegnes de som ekte runde former:
//  tanker, destillasjonstårn, gasskuler, liggende tanker/vogner, rør, gassfakler med flamme,
//  oljepumper som vipper, asfaltveier og jernbaneskinner. Data: DesertMap.PROPS (refinerygen.js).
//  Slå av: REFINERY_PROPS = false (da ser du bare klossene).
// ===================================================================
const REFINERY_PROPS = true;
let refPropGroup = null, refPumps = [], refFlames = [], refFires = [], refPropObjs = [];
// [NY] Røyk: myke grå/svarte skyer som stiger og blir større (gjenbrukes)
const REF_SMOKE_TEX = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
// Brann: flammer (kjegler som blafrer) + røyksøyle. big = størrelse. dark = svart oljerøyk.
function refFire(G, x, y, z, big, dark) {
  const cones = [];
  const n = big > 2 ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, rr = i ? big * 0.45 : 0;
    const m = new THREE.Mesh(new THREE.ConeGeometry(big * (i ? 0.45 : 0.7), big * (i ? 1.6 : 2.4), 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff7a1a : 0xffb030, transparent: true, opacity: 0.85, depthWrite: false }));
    m.position.set(x + Math.cos(a) * rr, y + big * (i ? 0.8 : 1.2), z + Math.sin(a) * rr); m.raycast = () => {}; G.add(m); cones.push({ m, s: Math.random() * 9, h: m.position.y });
  }
  const glow = new THREE.Mesh(new THREE.CircleGeometry(big * 1.4, 16), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.35, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.set(x, y + 0.06, z); glow.raycast = () => {}; G.add(glow);
  const puffs = [], N = big > 2 ? 16 : 11;
  for (let i = 0; i < N; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: REF_SMOKE_TEX, color: dark ? 0x1e1c1a : 0x55524e, transparent: true, opacity: 0, depthWrite: false }));
    sp.raycast = () => {}; G.add(sp); puffs.push({ sp, t: i / N });
  }
  refFires.push({ cones, glow, puffs, x, y, z, big, life: big > 2 ? 60 : 40 });
}

function refineryPropsBuild() {
  refPumps = []; refFlames = []; refFires = [];   // [FIKS] brannene fra forrige gang ble aldri fjernet fra lista
  if (refPropGroup && refPropGroup.parent) refPropGroup.parent.remove(refPropGroup);   // (desertScene tømmes av desert.js)
  refPropGroup = null;
  if (!REFINERY_PROPS || DesertMap.LAYOUT === 'desert') return;   // [NY] også byen (veier, bruer)
  const G = refPropGroup = new THREE.Group();
  desertScene.add(G);
  const mat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.25 }, o || {}));
  const M = { steel: mat(0x8e959c), dark: mat(0x3a3e42), white: mat(0xe6e4dc), rust: mat(0x8a5a3a), pipe: mat(0x9a9488), road: mat(0x3b3b3d, { roughness: 0.95, metalness: 0 }),
    line: new THREE.MeshBasicMaterial({ color: 0xe8e0c0 }), sleeper: mat(0x5a4632, { roughness: 1, metalness: 0 }), rail: mat(0x6a6a70, { metalness: 0.6 }) };
  const add = (geo, m, x, y, z, shadow) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = !!shadow && !isTouch; o.receiveShadow = true; o.raycast = () => {}; G.add(o); return o; };
  const yAt = (x, z) => (typeof desertH === 'function' && DESERT_TERR ? DESERT_TERR.h(x, z) : 0);

  refPropObjs = [];
  DesertMap.PROPS.forEach((p, pi) => {
    const n0 = G.children.length, f0 = refFires.length;   // [NY] husk hvilke deler som hører til hvilken ting (store smell: destroyfx.js)
    refPropBody(p, pi, G, M, add, mat, yAt);
    refPropObjs[pi] = { objs: G.children.slice(n0), fires: refFires.slice(f0) };
  });
}
function refPropBody(p, pi, G, M, add, mat, yAt) {
  {
    if (p.k === 'tank') {                                 // oljetank: vegg, litt mørkere tak, stripe
      const m = mat(p.c), y0 = p.y0 || 0;
      add(new THREE.CylinderGeometry(p.r, p.r, p.h, 40, 1, true), m, p.x, y0 + p.h / 2, p.z, true).material.side = THREE.DoubleSide;
      add(new THREE.CylinderGeometry(p.r * 0.97, p.r, 0.6, 40), p.burn ? M.dark : M.steel, p.x, y0 + p.h + 0.3, p.z);
      if (!p.burn) add(new THREE.CylinderGeometry(p.r + 0.04, p.r + 0.04, 0.5, 40, 1, true), M.rust, p.x, y0 + p.h * 0.62, p.z);
      if (y0) add(new THREE.CylinderGeometry(p.r * 0.9, p.r, 0.4, 40), M.steel, p.x, y0 - 0.2, p.z);   // bunn (vanntårnet)
      if (p.burn) { refFire(G, p.x, y0 + p.h + 0.6, p.z, Math.min(5, p.r * 0.45), true);   // [NY] stor tank: flere flammer utover taket
        if (p.r > 6) for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.4; refFire(G, p.x + Math.cos(a) * p.r * 0.55, y0 + p.h + 0.6, p.z + Math.sin(a) * p.r * 0.55, p.r * 0.28, true); } }
    } else if (p.k === 'tower') {                         // destillasjonstårn: høy grå sylinder med ringer og kuppel
      add(new THREE.CylinderGeometry(p.r, p.r, p.h, 28), M.steel, p.x, p.h / 2, p.z, true);
      for (let y = 4; y < p.h; y += 4) add(new THREE.CylinderGeometry(p.r + 0.08, p.r + 0.08, 0.25, 28), M.dark, p.x, y, p.z);
      add(new THREE.SphereGeometry(p.r, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.steel, p.x, p.h, p.z);
      if (p.burn) { G.children.slice(-2 - Math.floor(p.h / 4)).forEach(o => { o.material = o.material === M.steel ? M.dark : M.rust; }); refFire(G, p.x, p.h + p.r * 0.6, p.z, 3.2, true); }   // [NY] brennende tårn: svartsvidd
    } else if (p.k === 'sphere') {
      add(new THREE.SphereGeometry(p.r, 32, 20), M.white, p.x, p.y, p.z, true);
    } else if (p.k === 'hcyl') {                          // liggende tank / jernbanevogn / varmeveksler
      const o = add(new THREE.CylinderGeometry(p.r, p.r, p.len, 24), mat(p.c), p.x, p.y, p.z, true);
      if (p.ax === 'x') o.rotation.z = Math.PI / 2; else o.rotation.x = Math.PI / 2;
    } else if (p.k === 'pipe') {
      const dx = p.x1 - p.x0, dz = p.z1 - p.z0, len = Math.hypot(dx, dz);
      const o = add(new THREE.CylinderGeometry(p.r, p.r, len, 10), M.pipe, (p.x0 + p.x1) / 2, p.y, (p.z0 + p.z1) / 2);
      if (Math.abs(dx) > Math.abs(dz)) o.rotation.z = Math.PI / 2; else o.rotation.x = Math.PI / 2;
    } else if (p.k === 'flare') {                         // gassfakkel: tynt tårn + flamme som blafrer
      add(new THREE.CylinderGeometry(0.9, 1.2, p.h, 12), M.steel, p.x, p.h / 2, p.z, true);
      for (let y = 3; y < p.h; y += 5) add(new THREE.CylinderGeometry(1.25, 1.25, 0.6, 12), new THREE.MeshStandardMaterial({ color: y % 10 < 5 ? 0xc83a2a : 0xeeeeee }), p.x, y, p.z);
      const f = add(new THREE.ConeGeometry(1.6, 6, 10), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.85, depthWrite: false }), p.x, p.h + 3, p.z);
      const f2 = add(new THREE.ConeGeometry(0.9, 4, 8), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.9, depthWrite: false }), p.x, p.h + 2.2, p.z);
      refFlames.push({ f, f2, y: p.h, s: Math.random() * 10 });
    } else if (p.k === 'pump') {                          // oljepumpe ("nikkende esel")
      const g = new THREE.Group(); g.position.set(p.x, yAt(p.x, p.z), p.z); g.rotation.y = p.yaw; G.add(g);
      const b = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = !isTouch; o.raycast = () => {}; g.add(o); return o; };
      b(0.3, 3.2, 0.3, 0, 1.6, -0.5, M.dark); b(0.3, 3.2, 0.3, 0, 1.6, 0.5, M.dark);          // A-bukken
      const beam = new THREE.Group(); beam.position.set(0, 3.3, 0); g.add(beam);
      const bb = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 0.4), mat(0x2a4a7a)); beam.add(bb);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 0.5), mat(0x2a4a7a)); head.position.set(2.9, -0.4, 0); beam.add(head);
      b(1.2, 1.0, 0.9, -2.4, 0.5, 0, M.rust);                                                   // motor/vekt
      const rod = b(0.08, 2.6, 0.08, 3.1, 1.3, 0, M.dark);
      refPumps.push({ beam, rod, s: Math.random() * 6, sp: 0.8 + Math.random() * 0.5 });
    } else if (p.k === 'road') {                          // asfaltvei med stiplet midtlinje
      const dx = p.x1 - p.x0, dz = p.z1 - p.z0, len = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
      const r = add(new THREE.PlaneGeometry(p.w, len), M.road, (p.x0 + p.x1) / 2, 0.035, (p.z0 + p.z1) / 2);
      r.rotation.order = 'YXZ'; r.rotation.y = a; r.rotation.x = -Math.PI / 2; r.material.polygonOffset = true; r.material.polygonOffsetFactor = -1;
      const n = Math.floor(len / 8);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, l = add(new THREE.PlaneGeometry(0.25, 3), M.line, p.x0 + dx * t, 0.045, p.z0 + dz * t);
        l.rotation.order = 'YXZ'; l.rotation.y = a; l.rotation.x = -Math.PI / 2;
      }
    } else if (p.k === 'fire') {                          // [NY] oljebrann på bakken: svart flekk + flammer + røyk
      const y = yAt(p.x, p.z), sc = new THREE.Mesh(new THREE.CircleGeometry(p.r * 1.8, 20), new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
      sc.rotation.x = -Math.PI / 2; sc.position.set(p.x, y + 0.04, p.z); sc.raycast = () => {}; G.add(sc);
      refFire(G, p.x, y, p.z, p.r * 0.45, true);
    } else if (p.k === 'rail') {                          // jernbane: to skinner + sviller
      const len = p.x1 - p.x0, cx = (p.x0 + p.x1) / 2;
      [-0.72, 0.72].forEach(o => add(new THREE.BoxGeometry(len, 0.16, 0.1), M.rail, cx, 0.26, p.z + o));
      const n = Math.floor(len / 0.9), sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.14, 2.3), M.sleeper, n), d = new THREE.Object3D();
      for (let k = 0; k < n; k++) { d.position.set(p.x0 + k * 0.9 + 0.45, 0.1, p.z); d.updateMatrix(); sl.setMatrixAt(k, d.matrix); }
      sl.receiveShadow = true; sl.raycast = () => {}; G.add(sl);
    }
  }
}

// ---------- Hver ramme: pumpene vipper, faklene blafrer ----------
(function refineryLoop() {
  requestAnimationFrame(refineryLoop);
  if (!refPropGroup || typeof desertOn !== 'function' || !desertOn()) return;
  const t = performance.now() / 1000;
  refPumps.forEach(p => { const a = Math.sin(t * p.sp + p.s) * 0.32; p.beam.rotation.z = a; p.rod.position.y = 1.3 + Math.sin(a) * 2.9; });
  const dt = Math.min(0.1, t - (refineryLoop.last || t)); refineryLoop.last = t;
  refFires.forEach(F => {
    F.cones.forEach(c => { const k = 1 + Math.sin(t * 12 + c.s) * 0.15 + Math.sin(t * 27 + c.s) * 0.08; c.m.scale.set(k, k * (1 + Math.sin(t * 8 + c.s) * 0.2), k); c.m.position.y = c.h + Math.sin(t * 9 + c.s) * 0.1 * F.big; });
    F.glow.material.opacity = 0.28 + Math.sin(t * 15) * 0.06;
    const near = Math.hypot(camera.position.x - F.x, camera.position.z - F.z) < 450;
    F.puffs.forEach(p => {
      p.sp.visible = near; if (!near) return;
      p.t += dt / (F.life / 4); if (p.t > 1) p.t -= 1;
      const u = p.t, s = F.big * (1.5 + u * 7);
      p.sp.position.set(F.x + u * u * 14 + Math.sin(u * 6 + p.t) * 1.5, F.y + F.big * 1.5 + u * F.life, F.z + u * u * 5);   // vinden tar røyken litt mot øst
      p.sp.scale.set(s, s, 1); p.sp.material.opacity = Math.min(1, u * 6) * (1 - u) * 0.75;
    });
  });
  refFlames.forEach(f => { const k = 1 + Math.sin(t * 11 + f.s) * 0.12 + Math.sin(t * 23 + f.s) * 0.08; f.f.scale.set(k, k * (1 + Math.sin(t * 7 + f.s) * 0.15), k); f.f2.scale.setScalar(k); f.f.rotation.y = t; });
})();

refineryPropsBuild();
