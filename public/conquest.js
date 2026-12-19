// ===================================================================
//  [NY] EROBRING 🏁 (Oljeraffineriet) – klienten
//  Flaggstang + ring på bakken ved hvert punkt (farge = eier, flagget heises når laget tar punktet),
//  rad med A–E øverst, fremdriftslinje når du står i et punkt, bokstaver på skjermen som viser hvor punktene er,
//  og valg av startsted når du er død (1 = basen, 2–6 = A–E, eller trykk på knappene).
//  Reglene ligger på serveren (server.js, "EROBRING"). Billettene vises som poengsummen øverst.
// ===================================================================
const CONQUEST_C = true;
const CQ_COL = { 0: 0xe8e8e8, 1: 0xd0342c, 2: 0x5a8a2a }, CQ_CSS = { 0: '#e8e8e8', 1: '#ff5a4e', 2: '#8fd14f' };
let cqState = null, cqGroup = null, cqMy = null;   // cqMy: valgt startsted (null = basen)
const cqObj = {};

socket.on('cq', d => { cqState = d; });
socket.on('map', () => { cqState = null; });
socket.on('cqMsg', d => {
  if (!CONQUEST_C || !cqState) return;
  const P = (DesertMap.CQ || []).find(c => c.id === d.id), nm = P ? d.id + ' – ' + P.name : d.id;
  const who = d.team === 'bunny' ? 'Kaninene' : 'Flygeekornene', mine = d.team === myTeam;
  cqToast(d.ev === 'cap' ? (mine ? '🏁 Vi tok ' : '⚠️ ' + who + ' tok ') + nm : (mine ? '⚠️ Vi mistet ' : '🏁 ' + who + ' mistet ') + nm, mine === (d.ev === 'cap'));
  if (d.ev === 'cap' && d.ids && d.ids.includes(myId)) { if (typeof gainXP === 'function') gainXP(20); if (typeof gainCoins === 'function') gainCoins(10); }
});
socket.on('cqEnd', d => { if (cqState) cqToast(d.loser === myTeam ? '💀 Vi er tomme for billetter!' : '🏆 Fienden er tom for billetter!', d.loser !== myTeam); });

// ---------- HUD ----------
const cqHud = document.createElement('div');
cqHud.style.cssText = 'position:fixed;top:52px;left:50%;transform:translateX(-50%);display:none;gap:6px;z-index:20;pointer-events:none;font-family:Fredoka,sans-serif';
document.body.appendChild(cqHud);
const cqBar = document.createElement('div');
cqBar.style.cssText = 'position:fixed;top:92px;left:50%;transform:translateX(-50%);display:none;width:220px;padding:5px 8px;border-radius:10px;background:rgba(0,0,0,.45);color:#fff;font:600 14px Fredoka,sans-serif;text-align:center;z-index:20;pointer-events:none';
cqBar.innerHTML = '<div class="t"></div><div style="height:7px;border-radius:4px;background:rgba(255,255,255,.2);margin-top:4px;overflow:hidden"><div class="f" style="height:100%;width:0"></div></div>';
document.body.appendChild(cqBar);
const cqToastEl = document.createElement('div');
cqToastEl.style.cssText = 'position:fixed;top:128px;left:50%;transform:translateX(-50%);display:none;padding:5px 12px;border-radius:12px;background:rgba(0,0,0,.5);font:600 15px Fredoka,sans-serif;z-index:20;pointer-events:none';
document.body.appendChild(cqToastEl);
// [NY] Telefon: smal rad, liten fremdriftslinje og små meldinger, så skjermen ikke fylles opp
const CQ_SMALL = typeof isTouch !== 'undefined' && isTouch;
cqHud.style.opacity = '0.7';                                     // [NY] gjennomsiktig (PC og telefon)
cqBar.style.background = 'rgba(0,0,0,.28)'; cqBar.style.opacity = '0.85';
cqToastEl.style.background = 'rgba(0,0,0,.28)'; cqToastEl.style.opacity = '0.85';
if (CQ_SMALL) {
  cqHud.style.top = '40px'; cqHud.style.gap = '3px';
  cqBar.style.top = '64px'; cqBar.style.width = '150px'; cqBar.style.fontSize = '11px'; cqBar.style.padding = '3px 6px';
  cqToastEl.style.top = '92px'; cqToastEl.style.fontSize = '11px'; cqToastEl.style.padding = '3px 8px';
}
let cqToastT = 0;
function cqToast(t, good) { cqToastEl.textContent = t; cqToastEl.style.color = good ? '#9fff8a' : '#ffb0a8'; cqToastEl.style.display = 'block'; cqToastT = 3.2; if (typeof lobBeep === 'function') try { lobBeep(good ? 880 : 330, 0.12); } catch (e) {} }
const cqMarks = document.createElement('div');
cqMarks.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:15;display:none';
document.body.appendChild(cqMarks);
const cqMarkEls = {};
// startsted
const cqPick = document.createElement('div');
cqPick.style.cssText = 'position:fixed;bottom:16%;left:50%;transform:translateX(-50%);display:none;padding:8px 10px;border-radius:14px;background:rgba(0,0,0,.55);color:#fff;font:600 14px Fredoka,sans-serif;text-align:center;z-index:40';
document.body.appendChild(cqPick);
function cqChoose(id) { cqMy = id; socket.emit('cqSpawn', { id }); cqPickDraw(true); }
function cqPickDraw(force) {
  const own = cqState ? cqState.p.filter(a => a[1] === (myTeam === 'bunny' ? 1 : 2)) : [];
  if (cqMy && !own.some(a => a[0] === cqMy)) cqMy = null;              // mistet punktet: tilbake til basen
  const sig = own.map(a => a[0]).join('') + '|' + cqMy;
  if (!force && cqPick.dataset.sig === sig) return;
  cqPick.dataset.sig = sig;
  const btn = (id, label, key) => '<button data-id="' + (id || '') + '" style="margin:3px;padding:6px 10px;border-radius:9px;border:2px solid ' + (cqMy === id ? '#ffd54a' : 'rgba(255,255,255,.3)') + ';background:' + (cqMy === id ? 'rgba(255,213,74,.25)' : 'rgba(255,255,255,.1)') + ';color:#fff;font:600 14px Fredoka,sans-serif;pointer-events:auto;cursor:pointer">' + (isTouch ? '' : key + ' ') + label + '</button>';
  cqPick.innerHTML = '<div style="margin-bottom:3px">Start ved:</div>' + btn(null, '🏠 Basen', '1') + own.map(a => btn(a[0], '🏁 ' + a[0], String(2 + 'ABCDE'.indexOf(a[0])))).join('');
  cqPick.querySelectorAll('button').forEach(b => { const h = e => { e.preventDefault(); e.stopPropagation(); cqChoose(b.dataset.id || null); }; b.addEventListener('click', h); b.addEventListener('touchstart', h, { passive: false }); });
}
addEventListener('keydown', e => {
  if (!CONQUEST_C || !cqState || typeof alive === 'undefined' || alive) return;
  const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(e.code); if (k < 0) return;
  if (k === 0) return cqChoose(null);
  const id = 'ABCDE'[k - 1], a = cqState.p.find(q => q[0] === id);
  if (a && a[1] === (myTeam === 'bunny' ? 1 : 2)) cqChoose(id);
});

// ---------- 3D: flaggstang, flagg og ring ved hvert punkt ----------
function cqBuild() {
  if (cqGroup && cqGroup.parent) cqGroup.parent.remove(cqGroup);
  cqGroup = new THREE.Group(); cqGroup.name = 'conquest';
  (typeof desertScene !== 'undefined' ? desertScene : scene).add(cqGroup);
  const H = (x, z) => (typeof DESERT_TERR !== 'undefined' && DESERT_TERR ? DESERT_TERR.h(x, z) : 0);
  (DesertMap.CQ || []).forEach(c => {
    const y = H(c.x, c.z), g = new THREE.Group(); g.position.set(c.x, y, c.z); cqGroup.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 0.6, roughness: 0.4 })); pole.position.y = 6; g.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.4, 12), new THREE.MeshStandardMaterial({ color: 0x8a8a84 })); base.position.y = 0.2; g.add(base);
    const flagMat = new THREE.MeshStandardMaterial({ color: CQ_COL[0], side: THREE.DoubleSide, roughness: 0.9 });
    const fg = new THREE.PlaneGeometry(2.4, 1.5, 8, 1); fg.translate(1.2, 0, 0);
    const flag = new THREE.Mesh(fg, flagMat); flag.position.set(0.1, 11, 0); g.add(flag);
    const ringMat = new THREE.MeshBasicMaterial({ color: CQ_COL[0], transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    const ringGeo = new THREE.RingGeometry(c.r - 0.7, c.r, 72), rp = ringGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) { const lx = rp.getX(i), ly = rp.getY(i); rp.setZ(i, H(c.x + lx, c.z - ly) - y + 0.12); }   // følg bakken
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; g.add(ring);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d');
    cx.font = 'bold 50px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = 6; cx.strokeStyle = '#000'; cx.strokeText(c.id, 32, 34); cx.fillStyle = '#fff'; cx.fillText(c.id, 32, 34);
    const letter = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false })); letter.scale.set(2.2, 2.2, 1); letter.position.y = 13.4; letter.visible = false; g.add(letter);   // (bokstaven vises som merke på skjermen i stedet)
    [pole, base, flag, ring, letter].forEach(o => { o.raycast = () => {}; });
    cqObj[c.id] = { g, flag, flagMat, ringMat, fg };
  });
}

// ---------- hver ramme ----------
(function cqLoop() {
  requestAnimationFrame(cqLoop);
  const on = CONQUEST_C && cqState && typeof desertOn === 'function' && desertOn() && DesertMap.LAYOUT !== 'desert';   // [NY] også byen
  cqHud.style.display = on ? 'flex' : 'none'; cqMarks.style.display = on ? 'block' : 'none';
  if (!on) { cqBar.style.display = 'none'; cqPick.style.display = 'none'; cqToastEl.style.display = 'none'; if (cqGroup) cqGroup.visible = false; return; }
  if (!cqGroup || !cqGroup.parent) cqBuild();
  cqGroup.visible = true;
  const t = performance.now() / 1000, me = myTeam === 'bunny' ? 1 : 2;
  // A–E-raden
  const sig = cqState.p.map(a => a[0] + a[1] + (a[3] && a[4] ? 'x' : '')).join('');
  if (cqHud.dataset.sig !== sig) {
    cqHud.dataset.sig = sig;
    const SZ = CQ_SMALL ? 20 : 30, FS = CQ_SMALL ? 12 : 17;      // [NY] mindre på telefon
    cqHud.innerHTML = cqState.p.map(a => '<div style="width:' + SZ + 'px;height:' + SZ + 'px;border-radius:' + (CQ_SMALL ? 5 : 8) + 'px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:' + FS + 'px;color:#111;background:' + CQ_CSS[a[1]] + ';border:2px solid ' + (a[3] && a[4] ? '#ffd54a' : 'rgba(0,0,0,.35)') + ';box-shadow:0 1px 3px rgba(0,0,0,.4)">' + a[0] + '</div>').join('');
  }
  // flagg, ring og bokstaver på skjermen
  let inside = null;
  const v3 = new THREE.Vector3();
  cqState.p.forEach(a => {
    const o = cqObj[a[0]], P = (DesertMap.CQ || []).find(c => c.id === a[0]); if (!o || !P) return;
    const pr = a[2], lean = pr > 0 ? 1 : pr < 0 ? 2 : 0;                          // fremdrift: -1 (ekorn) .. 1 (kanin)
    o.flagMat.color.setHex(a[1] ? CQ_COL[a[1]] : (Math.abs(pr) > 0.02 ? CQ_COL[lean] : CQ_COL[0]));
    o.flag.position.y = 2 + 9 * Math.abs(pr);                                  // heises med fremdriften (helt opp = eid)
    const fp = o.fg.attributes.position;                                       // flagget blafrer
    for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, Math.sin(t * 6 + x * 2.2 + o.g.position.x) * 0.18 * (x / 2.4)); }
    fp.needsUpdate = true;
    o.ringMat.color.setHex(a[3] && a[4] ? 0xffd54a : CQ_COL[a[1]]); o.ringMat.opacity = a[3] && a[4] ? 0.55 + Math.sin(t * 8) * 0.25 : 0.5;
    if (Math.hypot(player.x - P.x, player.z - P.z) < P.r) inside = { a, P };
    // bokstav på skjermen
    let el = cqMarkEls[a[0]];
    if (!el) { el = cqMarkEls[a[0]] = document.createElement('div'); el.style.cssText = 'position:absolute;transform:translate(-50%,-50%);font:700 15px Fredoka,sans-serif;text-align:center;text-shadow:0 0 3px #000,0 0 3px #000'; cqMarks.appendChild(el); }
    v3.set(P.x, (o.g.position.y || 0) + 14, P.z).project(camera);
    const d = Math.hypot(player.x - P.x, player.z - P.z);
    if (v3.z > 1 || d < P.r) { el.style.display = 'none'; return; }
    el.style.display = 'block'; el.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v3.y) / 2 * innerHeight) + 'px';
    el.style.color = CQ_CSS[a[1]];
    el.innerHTML = a[0] + '<div style="font-size:11px;color:#fff">' + Math.round(d) + ' m</div>';
  });
  // fremdriftslinje når du står i et punkt
  if (inside && alive) {
    const a = inside.a, pr = a[2], mineSide = me === 1 ? pr : -pr, nb = a[3], ns = a[4];
    const tt = nb && ns ? '⚔️ Kamp om ' + a[0] + '!' : a[1] === me && mineSide >= 0.999 ? '🏁 ' + a[0] + ' – ' + inside.P.name + ' er vårt' : (mineSide > 0 ? 'Tar ' : 'Fienden holder ') + a[0] + ' – ' + inside.P.name;
    cqBar.querySelector('.t').textContent = tt;
    const f = cqBar.querySelector('.f'); f.style.width = Math.round(Math.abs(pr) * 100) + '%'; f.style.background = pr >= 0 ? CQ_CSS[1] : CQ_CSS[2];
    cqBar.style.display = 'block';
  } else cqBar.style.display = 'none';
  // startsted når du er død
  if (typeof alive !== 'undefined' && !alive) { cqPickDraw(false); cqPick.style.display = 'block'; } else cqPick.style.display = 'none';
  if (cqToastT > 0) { cqToastT -= 1 / 60; if (cqToastT <= 0) cqToastEl.style.display = 'none'; }
})();
socket.emit('cqAsk');
