// ===================================================================
//  [NY] EKTE MOTORLYD 🛡️🚙 (lastes etter craters.js)
//  Stridsvogn og jeep bruker ekte innspilte motor-løkker (sounds/eng_tank.wav, eng_jeep.wav, CC-BY 3.0 – se sounds/CREDITS.md).
//  - Ditt eget kjøretøy: motoren går opp i turtall når du gir gass (som før, bare ekte lyd).
//  - Andres stridsvogner og jeeper: du hører dem i 3D når de er nær (opptil 90 m, de 3 nærmeste) – venstre/høyre og nær/fjern.
//  Fly, helikopter og båt beholder den lagde lyden. ANGRE: ENG_REAL = false (gammel lyd), ENG_OTHERS = false (ikke andres).
// ===================================================================
const ENG_REAL = true, ENG_OTHERS = true;
const ENG_SPEC = {                                   // fil, grunnfart (avspilling), hvor mye den stiger, styrke
  tank: { f: 'eng_tank', r0: 0.78, rk: 0.55, vol: 0.55 },
  jeep: { f: 'eng_jeep', r0: 0.8, rk: 0.95, vol: 0.32 }
};
const engBuf = {};
let engLoading = false;
function engLoad() {
  if (engLoading || typeof audioCtx === 'undefined' || !audioCtx) return;
  engLoading = true;
  for (const k in ENG_SPEC) {
    fetch('sounds/' + ENG_SPEC[k].f + '.wav').then(r => r.arrayBuffer()).then(a => new Promise((ok, bad) => audioCtx.decodeAudioData(a, ok, bad)))
      .then(b => { engBuf[k] = b; }).catch(() => {});      // mangler fila: den gamle lyden brukes
  }
}
['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, () => setTimeout(engLoad, 0)));

function engLoop(kind, vol) {                        // én løkke: kilde → filter → panorering → styrke
  const S = ENG_SPEC[kind], src = audioCtx.createBufferSource(), lp = audioCtx.createBiquadFilter(), pan = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null, g = audioCtx.createGain();
  src.buffer = engBuf[kind]; src.loop = true; src.playbackRate.value = S.r0;
  lp.type = 'lowpass'; lp.frequency.value = 6000;
  g.gain.value = 0.0001; g.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.25);
  src.connect(lp); if (pan) { lp.connect(pan); pan.connect(g); } else lp.connect(g);
  g.connect(audioCtx.destination);
  src.start(0, Math.random() * src.buffer.duration);
  return { S, src, lp, pan, g };
}

// ---------- ditt eget kjøretøy ----------
if (ENG_REAL && typeof dvEngineStart === 'function') {
  const dvEngineStart0 = dvEngineStart;
  dvEngineStart = function (kind) {
    if (!ENG_SPEC[kind] || !engBuf[kind] || !audioCtx || dvEngine) return dvEngineStart0.apply(this, arguments);
    const L = engLoop(kind, ENG_SPEC[kind].vol), S = L.S;
    dvEngine = {
      set(k) { const t = audioCtx.currentTime; k = Math.max(0, Math.min(1.2, k)); L.src.playbackRate.setTargetAtTime(S.r0 + k * S.rk, t, 0.25); L.g.gain.setTargetAtTime(S.vol * (0.75 + k * 0.4), t, 0.25); },
      stop() { const t = audioCtx.currentTime; L.g.gain.setTargetAtTime(0.0001, t, 0.15); try { L.src.stop(t + 0.7); } catch (e) {} }
    };
  };
}

// ---------- andres kjøretøy i nærheten (3D) ----------
const engNear = {};                                   // id -> { L, px, pz, sp }
let engT = 0;
const engFwd = new THREE.Vector3(), engRight = new THREE.Vector3();
function engFrame(dt) {
  const on = ENG_OTHERS && ENG_REAL && typeof audioCtx !== 'undefined' && audioCtx && joined && typeof currentMap !== 'undefined' && currentMap === 'desert' && typeof dvInfo !== 'undefined';
  const want = new Set();
  if (on) {
    const cx = camera.position.x, cz = camera.position.z, list = [];
    for (const v of dvInfo) {
      if (!v.alive || !v.driver || v.id === myDv || !ENG_SPEC[v.kind] || !engBuf[v.kind]) continue;
      const m = dvMeshes[v.id]; if (!m) continue;
      const d = Math.hypot(m.position.x - cx, m.position.z - cz);
      if (d < 90) list.push([d, v, m]);
    }
    list.sort((a, b) => a[0] - b[0]);
    camera.getWorldDirection(engFwd); engRight.set(-engFwd.z, 0, engFwd.x).normalize();
    for (const [d, v, m] of list.slice(0, 3)) {
      want.add(v.id);
      let e = engNear[v.id];
      if (!e) e = engNear[v.id] = { L: engLoop(v.kind, 0.0001), px: m.position.x, pz: m.position.z, sp: 0 };
      const sp = Math.hypot(m.position.x - e.px, m.position.z - e.pz) / Math.max(dt, 0.001); e.px = m.position.x; e.pz = m.position.z;
      e.sp += (Math.min(sp, 30) - e.sp) * Math.min(1, dt * 3);
      const S = e.L.S, k = Math.min(1, e.sp / (v.kind === 'tank' ? 9 : 18)), t = audioCtx.currentTime;
      const near = Math.max(0, 1 - d / 90), vol = S.vol * 0.9 * near * near * (0.6 + k * 0.4);
      const dx = (m.position.x - cx) / Math.max(d, 0.1), dz = (m.position.z - cz) / Math.max(d, 0.1);
      e.L.g.gain.setTargetAtTime(vol, t, 0.15);
      e.L.src.playbackRate.setTargetAtTime(S.r0 + k * S.rk, t, 0.3);
      e.L.lp.frequency.setTargetAtTime(700 + 5300 * near, t, 0.2);   // langt unna = dumpere
      if (e.L.pan) e.L.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, dx * engRight.x + dz * engRight.z)), t, 0.1);
    }
  }
  for (const id in engNear) {
    if (want.has(id)) continue;
    const e = engNear[id], t = audioCtx.currentTime;
    e.L.g.gain.setTargetAtTime(0.0001, t, 0.2); try { e.L.src.stop(t + 0.8); } catch (er) {}
    delete engNear[id];
  }
}
if (ENG_OTHERS && typeof renderFrame === 'function') {
  const renderFrameEng = renderFrame;
  let last = performance.now();
  renderFrame = function () {
    const r = renderFrameEng.apply(this, arguments);
    const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    engT += dt;
    if (engT > 0.05) { try { engFrame(engT); } catch (e) { console.warn('eng', e); } engT = 0; }
    return r;
  };
}
