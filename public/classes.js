// ===================================================================
//  [NY] KLASSER 🪖🥷🔧🎯⛑️ (ørkenkartene: Ørkenkrigen og Oljeraffineriet)
//  Velg klasse når du er død (knapper, eller tastene Q W E R T). Den gjelder fra neste gang du starter.
//  Hver klasse har sine våpen og sitt utseende (andre ser det):
//    Soldat: C7, Minimi, MG42, pistol          · Spesialstyrker: C7, pistol (+ karabin, ekstra C4, røyk – steg 2)
//    Ingeniør: C7, pistol, RPG, bazooka (+ miner, reparasjon – steg 3) · Snikskytter: .50, pistol, ghillie (+ usynlig – steg 4)
//    Sanitet: C7, pistol (+ helse, gjenoppliving – steg 5)
//  Serveren husker klassen (server.js "KLASSER") og forteller de andre. ANGRE: CLASSES_ON = false (alle våpen som før).
// ===================================================================
const CLASSES_ON = true;
const CLASSES = {
  soldier:  { name: 'Soldat',         icon: '🪖', key: 'KeyQ', w: ['c7', 'minimi', 'mg42', 'pistol'] },
  specops:  { name: 'Spesialstyrker', icon: '🥷', key: 'KeyW', w: ['c7', 'pistol'] },   // c7 = karabinen (steg 2: kortere, lyddemper, rødpunkt)
  engineer: { name: 'Ingeniør',       icon: '🔧', key: 'KeyE', w: ['c7', 'pistol', 'rpg', 'bazooka'] },
  sniper:   { name: 'Snikskytter',    icon: '🎯', key: 'KeyR', w: ['sniper50', 'pistol'] },
  medic:    { name: 'Sanitet',        icon: '⛑️', key: 'KeyT', w: ['c7', 'pistol'] }
};
const CLS_IDS = Object.keys(CLASSES);
let myClass = 'soldier', myClassNext = (() => { try { const c = localStorage.getItem('kmf-class'); return CLASSES[c] ? c : 'soldier'; } catch (e) { return 'soldier'; } })();

function clsOn() { return CLASSES_ON && typeof desertWeaponsOn !== 'undefined' && desertWeaponsOn; }
function clsWeaponObj(id) { return { c7: akW, minimi: minimiW, mg42: mg42W, sniper50: sniperW, pistol: pistolW, rpg: bazW, bazooka: bazW }[id]; }
function clsAllowed(id) { return !clsOn() || CLASSES[myClass].w.includes(id); }

// Bytt til klassens våpen (rekkefølgen for musehjul/telefon-knappen også)
function clsApplyLoadout() {
  if (!clsOn()) return;
  akW.fireDelay = myClass === 'specops' ? SPEC_FIRE : 0.09;        // [NY] karabinen skyter litt fortere
  const C = CLASSES[myClass], list = [];
  C.w.forEach(id => { const o = clsWeaponObj(id); if (o && !list.includes(o)) list.push(o); });
  WEAPON_ORDER.length = 0; list.forEach(w => WEAPON_ORDER.push(w));
  if (C.w.includes('rpg') || C.w.includes('bazooka')) { rocketKind = C.w.includes('rpg') ? 'rpg' : 'bazooka'; bazW.id = rocketKind; }
  const cur = typeof dwCur === 'function' ? dwCur() : null;
  if (!cur || !C.w.includes(cur)) { const first = clsWeaponObj(C.w[0]); if (first && typeof switchWeapon === 'function') switchWeapon(first); }
  else if (typeof showWeaponModel === 'function') showWeaponModel();
}
function clsChoose(c) {
  if (!CLASSES[c]) return;
  myClassNext = c; try { localStorage.setItem('kmf-class', c); } catch (e) {}
  socket.emit('cls', { cls: c }); clsPickDraw(true);
}

// Tastene 1–7: bare klassens våpen
if (typeof desertKey === 'function') {
  const desertKeyCls = desertKey;
  desertKey = function (code) {
    if (clsOn()) {
      const id = { Digit1: 'c7', Digit2: 'minimi', Digit3: 'mg42', Digit4: 'sniper50', Digit5: 'pistol', Digit6: 'rpg', Digit7: 'bazooka' }[code];
      if (id && !(typeof dvBusy === 'function' && dvBusy()) && !clsAllowed(id)) { clsToast(CLASSES[myClass].icon + ' ' + CLASSES[myClass].name + ' har ikke ' + (DW_NAMES[id] || id.toUpperCase())); return true; }
    }
    return desertKeyCls.apply(this, arguments);
  };
}
if (typeof setDesertWeapons === 'function') {
  const setDesertWeaponsCls = setDesertWeapons;
  setDesertWeapons = function (on) { const r = setDesertWeaponsCls.apply(this, arguments); if (on) clsApplyLoadout(); return r; };
}

// ---------- serveren ----------
socket.on('respawn', () => { myClass = myClassNext; clsApplyLoadout(); clsRefill(); });
socket.on('welcome', () => { clsConfirmed = false; socket.emit('cls', { cls: myClassNext }); });
let clsConfirmed = false;                                        // [NY] serveren har fått klassen vår (sendes på nytt til den svarer)
socket.on('pclsAck', d => { clsConfirmed = true; if (d && CLASSES[d.cls] && d.cls !== myClass) { myClass = d.cls; clsApplyLoadout(); } });
socket.on('pcls', d => {
  if (!d) return;
  if (d.id === myId) { clsConfirmed = true; myClass = CLASSES[d.cls] ? d.cls : 'soldier'; clsApplyLoadout(); clsRefill(); return; }
  if (typeof others !== 'undefined' && others[d.id]) others[d.id].cls = d.cls;
});
socket.on('pclsAll', m => { if (!m || typeof others === 'undefined') return; for (const id in m) if (others[id]) others[id].cls = m[id]; });   // alle klassene, hvert 3. sek

// ---------- velger (når du er død) ----------
const clsPick = document.createElement('div');
clsPick.style.cssText = 'position:fixed;bottom:29%;left:50%;transform:translateX(-50%);display:none;padding:8px 10px;border-radius:14px;background:rgba(0,0,0,.55);color:#fff;font:600 14px Fredoka,sans-serif;text-align:center;z-index:40;white-space:nowrap';
document.body.appendChild(clsPick);
const clsToastEl = document.createElement('div');
clsToastEl.style.cssText = 'position:fixed;bottom:22%;left:50%;transform:translateX(-50%);display:none;padding:4px 10px;border-radius:10px;background:rgba(0,0,0,.5);color:#ffd9a0;font:600 14px Fredoka,sans-serif;z-index:40;pointer-events:none';
document.body.appendChild(clsToastEl);
let clsToastT = 0;
function clsToast(t) { clsToastEl.textContent = t; clsToastEl.style.display = 'block'; clsToastT = 2; }
function clsPickDraw(force) {
  const sig = myClassNext + '|' + myClass;
  if (!force && clsPick.dataset.sig === sig) return;
  clsPick.dataset.sig = sig;
  const kl = { KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R', KeyT: 'T' };
  clsPick.innerHTML = '<div style="margin-bottom:3px">Klasse' + (myClassNext !== myClass ? ' (neste gang du starter)' : '') + ':</div>' + CLS_IDS.map(c => {
    const C = CLASSES[c], on = c === myClassNext;
    return '<button data-c="' + c + '" style="margin:3px;padding:5px 8px;min-width:78px;border-radius:9px;border:2px solid ' + (on ? '#ffd54a' : 'rgba(255,255,255,.3)') + ';background:' + (on ? 'rgba(255,213,74,.25)' : 'rgba(255,255,255,.1)') + ';color:#fff;font:600 13px Fredoka,sans-serif;pointer-events:auto;cursor:pointer;line-height:1.25">'
      + '<div style="font-size:20px">' + C.icon + '</div>' + C.name + (isTouch ? '' : '<div style="font-size:11px;opacity:.7">' + kl[C.key] + '</div>') + '</button>';
  }).join('');
  clsPick.querySelectorAll('button').forEach(b => { const h = e => { e.preventDefault(); e.stopPropagation(); clsChoose(b.dataset.c); }; b.addEventListener('click', h); b.addEventListener('touchstart', h, { passive: false }); });
}
addEventListener('keydown', e => {
  if (!CLASSES_ON || typeof desertOn !== 'function' || !desertOn() || typeof alive === 'undefined' || alive) return;
  const c = CLS_IDS.find(k => CLASSES[k].key === e.code); if (c) clsChoose(c);
});

// ---------- utseende på de andre (bygges oppå ørkenutstyret) ----------
const CLM = {
  black: new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.8 }), steel: new THREE.MeshStandardMaterial({ color: 0x7a7e84, metalness: 0.5, roughness: 0.4 }),
  green: new THREE.MeshStandardMaterial({ color: 0x3c5a2a, roughness: 0.6, emissive: 0x0a1a06 }), brown: new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.9 }),
  white: new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.8 }), red: new THREE.MeshStandardMaterial({ color: 0xc8201c, roughness: 0.7 }),
  olive: new THREE.MeshStandardMaterial({ color: 0x5c6a38, roughness: 0.8 }), khaki: new THREE.MeshStandardMaterial({ color: 0x8a7a50, roughness: 0.95 }),
  sand: new THREE.MeshStandardMaterial({ color: 0xd2bd8c, roughness: 0.95 }), sand2: new THREE.MeshStandardMaterial({ color: 0xd2bd8c, roughness: 0.95, side: THREE.DoubleSide }), muff: new THREE.MeshStandardMaterial({ color: 0x3e4a2c, roughness: 0.6 }),
  shemagh: new THREE.MeshStandardMaterial({ color: 0xc9b48a, roughness: 1, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#6a5a3a'; for (let i = 0; i < 32; i += 8) { x.fillRect(i, 0, 2, 32); x.fillRect(0, i, 32, 2); } return new THREE.CanvasTexture(c); })() })
};
function buildClassGear(cls, team) {
  const H = HEAD[team] || HEAD.bunny, sq = team === 'squirrel', g = new THREE.Group();
  const add = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.raycast = () => {}; g.add(o); return o; };
  const vw = sq ? 0.54 : 0.64, vd = sq ? 0.4 : 0.5, vy = sq ? 0.86 : 0.82, back = -vd / 2 - 0.02, front = vd / 2 + 0.02;
  const cross = (x, y, z, s, rotY) => { const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = rotY || 0; g.add(c);
    [[s, s * 0.32], [s * 0.32, s]].forEach(([w, h]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), CLM.red); o.raycast = () => {}; c.add(o); });
    const bg = new THREE.Mesh(new THREE.BoxGeometry(s * 1.25, s * 1.25, 0.008), CLM.white); bg.position.z = -0.006; bg.raycast = () => {}; c.add(bg); };
  const helmet = (mat) => {                                    // hjelm i en egen farge (den vanlige tas av)
    if (typeof roundHelmet === 'function') roundHelmet(g, H, mat); else { add(H.w + 0.1, 0.2, H.d + 0.1, 0, H.top - 0.04, 0, mat); add(H.w + 0.16, 0.04, H.d + 0.16, 0, H.top - 0.13, 0, mat); }   // [NY] rund
    g.userData.noHelmet = true;
  };
  if (cls === 'soldier') {                                    // [NY] rund ørkencaps med buet skygge og nakkeduk + sjal (shemagh) rundt halsen
    const rx = H.w / 2 + 0.04, rz = H.d / 2 + 0.04, cy = H.top - 0.07;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), CLM.sand); crown.scale.set(rx, 0.16, rz); crown.position.set(0, cy, 0); g.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 24, 1, true), CLM.sand); band.scale.set(rx, 1, rz); band.position.set(0, cy - 0.02, 0); g.add(band);
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.022, 20, 1, false, -0.95, 1.9), CLM.sand);   // halvrund skygge foran (vinkel 0 = forover)
    peak.scale.set(rx + 0.03, 1, rz + 0.14); peak.position.set(0, cy - 0.03, 0); peak.rotation.x = 0.08; g.add(peak);
    const flap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.12, 0.24, 20, 1, true, Math.PI - 1.45, 2.9), CLM.sand);   // nakkeduk som henger rundt bak
    flap.material = CLM.sand2; flap.scale.set(rx + 0.01, 1, rz + 0.01); flap.position.set(0, cy - 0.15, 0); g.add(flap);
    const ny = H.top - 0.5;
    const roll = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 24), CLM.shemagh); roll.rotation.x = Math.PI / 2; roll.scale.set(H.w * 0.44, H.d * 0.44, 1); roll.position.set(0, ny + 0.02, 0); g.add(roll);
    const roll2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 24), CLM.shemagh); roll2.rotation.x = Math.PI / 2; roll2.scale.set(H.w * 0.4, H.d * 0.4, 1); roll2.position.set(0, ny + 0.08, 0); g.add(roll2);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.2, 8), CLM.shemagh); tail.position.set(0.07, ny - 0.1, H.d * 0.42); tail.rotation.z = 0.2; g.add(tail);   // flik foran
    [crown, band, peak, flap, roll, roll2, tail].forEach(o => { o.castShadow = true; o.raycast = () => {}; });
    g.userData.noHelmet = true;
  } else if (cls === 'specops') {                                    // nattkikkert på hjelmen, svart vest, kort antenne
    add(vw + 0.03, 0.38, vd + 0.03, 0, vy, 0, CLM.black);
    add(0.2, 0.06, 0.06, 0, H.top - 0.08, H.d / 2 + 0.08, CLM.black);
    [-0.05, 0.05].forEach(x => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.12, 8), CLM.black); t.rotation.x = Math.PI / 2; t.position.set(x, H.top - 0.12, H.d / 2 + 0.15); t.raycast = () => {}; g.add(t);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 10), CLM.green); lens.position.set(x, H.top - 0.12, H.d / 2 + 0.212); lens.raycast = () => {}; g.add(lens); });
    add(0.02, 0.32, 0.02, -vw / 2 + 0.06, vy + 0.36, back + 0.04, CLM.black);
    const hb = H.top - 0.5, mw = H.w + 0.05, md = H.d + 0.05;      // [NY] svart finlandshette: hele hodet, bare en åpning for øynene
    add(mw, H.eyeY - 0.05 - hb, md, 0, (hb + H.eyeY - 0.05) / 2, 0, CLM.black);
    add(mw, H.top - 0.08 - (H.eyeY + 0.06), md, 0, (H.top - 0.08 + H.eyeY + 0.06) / 2, 0, CLM.black);
    [-1, 1].forEach(sx => add(0.06, 0.13, md, sx * (mw / 2 - 0.03), H.eyeY, 0, CLM.black));   // sidene mellom øynene og ørene
    add(0.06, 0.13, 0.04, 0, H.eyeY, md / 2 - 0.02, CLM.black);                                // over nesa
  } else if (cls === 'engineer') {                            // verktøybelte, sekk med to raketter, skiftenøkkel, store hørselvern
    [-1, 1].forEach(sx => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14), CLM.muff); cup.rotation.z = Math.PI / 2; cup.position.set(sx * (H.w / 2 + 0.08), H.eyeY - 0.02, -0.01); cup.raycast = () => {}; g.add(cup);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 14), CLM.black); pad.rotation.z = Math.PI / 2; pad.position.set(sx * (H.w / 2 + 0.035), H.eyeY - 0.02, -0.01); pad.raycast = () => {}; g.add(pad);
      add(0.03, H.top + 0.02 - H.eyeY, 0.04, sx * (H.w / 2 + 0.09), (H.top + 0.02 + H.eyeY) / 2 + 0.05, -0.01, CLM.muff);   // bøylen opp
    });
    add(H.w + 0.22, 0.03, 0.04, 0, H.top + 0.08, -0.01, CLM.muff);
    add(vw + 0.06, 0.08, vd + 0.06, 0, vy - 0.24, 0, CLM.brown);
    [-0.15, 0.05, 0.2].forEach(x => add(0.08, 0.1, 0.05, x, vy - 0.27, front + 0.02, CLM.khaki));
    add(0.36, 0.38, 0.16, 0, vy + 0.02, back - 0.08, CLM.olive);
    [-0.09, 0.09].forEach(x => { const r = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 4), CLM.olive); r.position.set(x, vy + 0.36, back - 0.08); r.raycast = () => {}; g.add(r);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), CLM.khaki); tube.position.set(x, vy + 0.2, back - 0.08); tube.raycast = () => {}; g.add(tube); });
    const wr = add(0.035, 0.3, 0.02, vw / 2 + 0.02, vy - 0.12, 0.05, CLM.steel); wr.rotation.z = 0.25;
  } else if (cls === 'sniper') {                              // [NY] SUPER-ghillie: tre lag filler + løvklumper, ser ut som en busk (hjelmen tas av)
    if (typeof buildGhillie === 'function') {
      g.add(buildGhillie(team));
      [[1.2, 1.03, 1.2, 0.6], [1.42, 0.94, 1.42, 1.3], [1.6, 0.7, 1.6, 2.1]].forEach(([sx, sy, sz, ry]) => { const c = buildGhillie(team); c.scale.set(sx, sy, sz); c.rotation.y = ry; g.add(c); });
      const mats = typeof ghMats !== 'undefined' && ghMats ? ghMats : [CLM.olive];
      let seed = 77; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const lump = new THREE.IcosahedronGeometry(1, 0);
      for (let i = 0; i < 46; i++) {                          // løvklumper på hodet, skuldrene og ryggen
        const a = R() * Math.PI * 2, hi = R() < 0.45, rr = hi ? H.w * 0.55 : vw * 0.62, y = hi ? H.top - 0.1 + R() * 0.25 : 0.55 + R() * 0.6;
        const m = new THREE.Mesh(lump, mats[Math.floor(R() * mats.length)]); m.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr * (hi ? 1 : 0.85));
        const sc = 0.07 + R() * 0.08; m.scale.set(sc * 1.4, sc, sc * 1.2); m.rotation.set(R() * 3, R() * 3, R() * 3); m.raycast = () => {}; g.add(m);
      }
    }
    g.userData.noHelmet = true;
  } else if (cls === 'medic') {                               // [NY] hvit hjelm med stort rødt kors, røde kors på vesten, hvit sanitetsveske på ryggen
    helmet(CLM.white);
    cross(0, H.top - 0.08, H.d / 2 + 0.075, 0.12);
    cross(0, vy + 0.04, front + 0.01, 0.12);
    cross(0, vy + 0.04, back - 0.01, 0.12, Math.PI);
    [-1, 1].forEach(s => cross(s * (H.w / 2 + 0.078), H.top - 0.1, 0, 0.1, s * Math.PI / 2));
    add(0.34, 0.28, 0.14, 0, vy - 0.02, back - 0.09, CLM.white);
    cross(0, vy - 0.02, back - 0.165, 0.11, Math.PI);
  }
  return g;
}
function clsRefreshOthers() {
  const on = CLASSES_ON && typeof desertOn === 'function' && desertOn();
  if (typeof others === 'undefined') return;
  for (const id in others) {
    const r = others[id], b = r.body; if (!b) continue;
    const want = on && (r.team === 'bunny' || r.team === 'squirrel') ? (r.cls || 'soldier') : '';
    const key = want + '|' + r.team + '|' + (b.userData.dgear ? b.userData.dgear.uuid : '');
    if (b.userData.clsKey === key) continue;
    b.userData.clsKey = key;
    if (b.userData.clsGear) { b.remove(b.userData.clsGear); b.userData.clsGear = null; }
    if (b.userData.dgear) b.userData.dgear.children.forEach((c, i) => { if (i < 4) c.visible = true; });
    if (!want) continue;
    const gg = buildClassGear(want, r.team); b.add(gg); b.userData.clsGear = gg;
    if (gg.userData.noHelmet && b.userData.dgear) b.userData.dgear.children.forEach((c, i) => { if (i < 4) c.visible = false; });   // snikskytteren: hjelm + briller av
  }
}

// ---------- hver ramme ----------
(function clsLoop() {
  requestAnimationFrame(clsLoop);
  const dz = CLASSES_ON && typeof desertOn === 'function' && desertOn();
  if (dz && typeof alive !== 'undefined' && !alive) { clsPickDraw(false); clsPick.style.display = 'block'; } else clsPick.style.display = 'none';
  if (clsToastT > 0) { clsToastT -= 1 / 60; if (clsToastT <= 0) clsToastEl.style.display = 'none'; }
  if ((clsLoop.n = (clsLoop.n || 0) + 1) % 20 === 0) try { clsRefreshOthers(); } catch (e) {}
  if (CLASSES_ON && !clsConfirmed && typeof joined !== 'undefined' && joined && clsLoop.n % 90 === 0) socket.emit('cls', { cls: myClassNext });
})();

// ===================================================================
//  STEG 2: SPESIALSTYRKER 🥷 – karabin (kortere C7 med fast lyddemper og rødpunktsikte, skyter fortere,
//  ingen 3x kikkert: høyre mus = sikte gjennom rødpunktet), 4 C4, stille fottrinn (bottene hører deg bare på nært hold).
// ===================================================================
const SPEC_FIRE = 0.075, SPEC_C4 = 4;
function specOn() { return clsOn() && myClass === 'specops'; }
function buildCarbine() {                     // svart, kort karabin: lyddemper, rødpunkt, vinkelgrep, lys på siden, kort kolbe
  const g = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  dwBox(g, 0.055, 0.075, 0.3, 0, 0, -0.01, DW_BLACK);                // kasse
  dwBox(g, 0.062, 0.062, 0.15, 0, 0, -0.23, DW_GREY);                // kort håndbeskyttelse
  dwCyl(g, 0.012, 0.06, 0, 0.012, -0.33, DW_BLACK);                  // kort løp
  dwCyl(g, 0.024, 0.2, 0, 0.012, -0.46, DW_BLACK, 12);               // lyddemperen
  dwBox(g, 0.02, 0.012, 0.3, 0, 0.044, -0.1, DW_GREY);               // skinne
  dwBox(g, 0.04, 0.02, 0.06, 0, 0.056, -0.07, DW_BLACK);             // rødpunkt: fot
  dwBox(g, 0.008, 0.05, 0.045, -0.02, 0.086, -0.07, DW_BLACK); dwBox(g, 0.008, 0.05, 0.045, 0.02, 0.086, -0.07, DW_BLACK);   // sidene
  dwBox(g, 0.048, 0.008, 0.045, 0, 0.112, -0.07, DW_BLACK);          // taket
  const glass = dwBox(g, 0.032, 0.042, 0.004, 0, 0.086, -0.092, DW_GLASS); glass.material = glass.material.clone(); glass.material.transparent = true; glass.material.opacity = 0.35;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 6, 4), red); dot.position.set(0, 0.083, -0.09); g.add(dot);   // selve prikken (midt i siktelinja)
  dwBox(g, 0.03, 0.06, 0.03, 0, -0.06, -0.22, DW_BLACK, -0.15);      // vinkelgrep foran
  dwBox(g, 0.02, 0.025, 0.06, 0.04, 0.0, -0.24, DW_TAN);             // lys/laser på siden
  dwBox(g, 0.035, 0.11, 0.06, 0, -0.09, -0.06, DW_BLACK, 0.25).userData.mag = true;   // magasin
  dwBox(g, 0.035, 0.08, 0.045, 0, -0.08, 0.1, DW_BLACK, -0.3);       // grep
  dwBox(g, 0.04, 0.055, 0.15, 0, -0.012, 0.22, DW_BLACK);            // kort, sammenskjøvet kolbe
  return g;
}
if (typeof DW_VIEW !== 'undefined') { DW_VIEW.carbine = dwFP(buildCarbine()); DW_BUILD.carbine = buildCarbine; DW_NAMES.carbine = 'KARABIN'; }
if (typeof desertWeaponView === 'function') {
  const desertWeaponViewCls = desertWeaponView;
  desertWeaponView = function () {
    const r = desertWeaponViewCls.apply(this, arguments);
    if (DW_VIEW.carbine) { const on = specOn() && DW_VIEW.c7.visible; DW_VIEW.carbine.visible = on; if (on) DW_VIEW.c7.visible = false; }
    return r;
  };
}
if (typeof canScope === 'function') {                                // ingen 3x kikkert på karabinen (rødpunkt via sikting i stedet)
  const canScopeCls = canScope;
  canScope = function () { if (specOn() && weapon === akW && !(typeof dvBusy === 'function' && dvBusy())) return false; return canScopeCls.apply(this, arguments); };
}
if (typeof c7Quiet === 'function') {                                 // lyddemperen er alltid på
  const c7QuietCls = c7Quiet;
  c7Quiet = function () { return (specOn() && weapon === akW) || c7QuietCls.apply(this, arguments); };
}
if (typeof desertHudName === 'function') {
  const desertHudNameCls = desertHudName;
  desertHudName = function () { return specOn() && weapon === akW ? 'KARABIN ' : desertHudNameCls.apply(this, arguments); };
}

// Påfyll per liv etter klasse (C4, raketter, miner)
function clsRefill() {
  if (!clsOn()) return;
  if (typeof c4Left !== 'undefined') c4Left = myClass === 'specops' ? SPEC_C4 : myClass === 'engineer' ? 0 : 2;
  if (myClass === 'engineer') { bazW.mag = 1; bazW.reserve = ENG_ROCKETS - 1; }
  minesLeft = myClass === 'engineer' ? ENG_MINES : 0;
}

// ===================================================================
//  STEG 3: INGENIØREN 🔧 – 5 raketter, 3 panservernminer (B = legg en mine foran deg; smeller bare under FIENDTLIGE
//  kjøretøy), H (hold) = reparer et eget kjøretøy du står inntil. Telefon: 🧨 = mine, 🔧 = reparer (hold).
// ===================================================================
const ENG_ROCKETS = 5, ENG_MINES = 3;
let minesLeft = 0, mineSeq = 0, mineCd = 0, repHeld = false, repT = 0, repSnd = 0;
const mineMeshes = {};
function engOn() { return clsOn() && myClass === 'engineer'; }
const MINE_MAT = { body: new THREE.MeshStandardMaterial({ color: 0x3c4a2c, roughness: 0.8 }), top: new THREE.MeshStandardMaterial({ color: 0x2a2f22, roughness: 0.6, metalness: 0.3 }) };
function buildMine() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.1, 18), MINE_MAT.body); b.position.y = 0.04; g.add(b);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.05, 12), MINE_MAT.top); t.position.y = 0.11; g.add(t);
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 18), MINE_MAT.top); r.rotation.x = Math.PI / 2; r.position.y = 0.09; g.add(r);
  g.traverse(o => { o.raycast = () => {}; o.castShadow = true; });
  return g;
}
function mineAdd(m) {
  if (!m || mineMeshes[m.id]) return;
  const g = buildMine(); g.position.set(m.p[0], m.p[1] - 0.02, m.p[2]); g.rotation.y = Math.random() * 6;
  (typeof desertScene !== 'undefined' ? desertScene : scene).add(g); mineMeshes[m.id] = g;
}
function mineRemove(id) { const g = mineMeshes[id]; if (g) { g.parent && g.parent.remove(g); delete mineMeshes[id]; } }
socket.on('mines', list => { Object.keys(mineMeshes).forEach(mineRemove); (list || []).forEach(mineAdd); });
socket.on('mine', mineAdd);
socket.on('mineGone', d => d && mineRemove(d.id));
socket.on('mineLeft', d => { if (d) minesLeft = d.n; });
socket.on('map', () => Object.keys(mineMeshes).forEach(mineRemove));
socket.on('welcome', () => socket.emit('minesAsk'));
function layMine() {
  if (!engOn() || !alive || mineCd > 0 || (typeof dvBusy === 'function' && dvBusy())) return;
  if (minesLeft <= 0) { clsToast('🧨 Ingen miner igjen (3 per liv)'); return; }
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), x = player.x + fx * 1.3, z = player.z + fz * 1.3;
  const y = Math.max(player.feetY, typeof hillH === 'function' ? hillH(x, z) : 0);
  const id = (myId || 'm') + '-mine-' + (++mineSeq);
  socket.emit('mineLay', { id, p: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)] });
  minesLeft--; mineCd = 0.7;
  if (typeof lobBeep === 'function') try { lobBeep(520, 0.08); } catch (e) {}
  clsToast('🧨 Mine lagt ned (' + minesLeft + ' igjen) – smeller under fiendtlige kjøretøy');
}
if (typeof throwC4 === 'function') {                                  // B: ingeniøren legger mine i stedet for å kaste C4
  const throwC4Cls = throwC4;
  throwC4 = function () { if (engOn()) return layMine(); return throwC4Cls.apply(this, arguments); };
}
if (typeof desertExtrasHud === 'function') {
  const desertExtrasHudCls = desertExtrasHud;
  desertExtrasHud = function () { if (engOn()) return '   💨 ' + (typeof smokesLeft !== 'undefined' ? smokesLeft : 0) + '   🧨 ' + minesLeft + ' miner'; return desertExtrasHudCls.apply(this, arguments); };
}
// --- reparasjon ---
addEventListener('keydown', e => { if (e.code === 'KeyH') repHeld = true; });
addEventListener('keyup', e => { if (e.code === 'KeyH') repHeld = false; });
const repPrompt = document.createElement('div');
repPrompt.style.cssText = 'position:fixed;bottom:34%;left:50%;transform:translateX(-50%);display:none;padding:6px 12px;border-radius:12px;background:rgba(0,0,0,.5);color:#fff;font:600 15px Fredoka,sans-serif;z-index:30;pointer-events:none';
document.body.appendChild(repPrompt);
let repBtn = null;
if (isTouch) {
  repBtn = document.createElement('div'); repBtn.innerHTML = '🔧';
  repBtn.style.cssText = 'position:fixed;right:10px;top:63%;width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,0.3);border:2px solid #fff;color:#fff;font:22px Fredoka,sans-serif;display:none;align-items:center;justify-content:center;z-index:30';
  repBtn.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); repHeld = true; }, { passive: false });
  repBtn.addEventListener('touchend', e => { e.preventDefault(); repHeld = false; }, { passive: false });
  document.body.appendChild(repBtn);
}
function repTarget() {
  if (!engOn() || !alive || (typeof dvBusy === 'function' && dvBusy()) || typeof dvInfo === 'undefined') return null;
  let best = null, bd = 7;
  dvInfo.forEach(v => { if (!v.alive || v.team !== myTeam || v.hp >= 100) return; const d = Math.hypot(v.x - player.x, v.z - player.z); if (d < bd) { bd = d; best = v; } });
  return best;
}
const REP_NAME = { tank: 'stridsvogna', jeep: 'jeepen', heli: 'helikopteret', jet: 'flyet', boat: 'båten' };
function repClank() {
  if (typeof audioCtx === 'undefined' || !audioCtx) return;
  const t = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = 'square'; o.frequency.setValueAtTime(900 + Math.random() * 400, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.08);
  g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 0.13);
}
socket.on('repaired', d => { if (typeof dvInfo !== 'undefined' && d) { const v = dvInfo.find(q => q.id === d.id); if (v) v.hp = d.hp; } });
(function engLoop() {
  requestAnimationFrame(engLoop);
  const now = performance.now(), dt = Math.min(0.5, (now - (engLoop.t || now)) / 1000); engLoop.t = now;   // ekte tid (likt på trege og raske PC-er)
  if (mineCd > 0) mineCd -= dt;
  const v = repTarget();
  if (repBtn) repBtn.style.display = engOn() && alive ? 'flex' : 'none';
  if (!v) { repPrompt.style.display = 'none'; return; }
  repPrompt.style.display = 'block';
  repPrompt.innerHTML = (repHeld ? '🔧 Reparerer ' : '🔧 Hold ' + (isTouch ? '🔧' : 'H') + ': reparer ') + (REP_NAME[v.kind] || 'kjøretøyet') + ' (' + v.hp + ' %)';
  if (repHeld) {
    repT -= dt; repSnd -= dt;
    if (repT <= 0) { socket.emit('dvRepair', { id: v.id }); repT = 0.45; }
    if (repSnd <= 0) { repClank(); repSnd = 0.28 + Math.random() * 0.15; }
  }
})();

// ===================================================================
//  [NY] PLASSER (som i Battlefield): musehjulet og tallene 1, 2, 3 … går gjennom ALT klassen har, i rekkefølge –
//  våpen først, så utstyret (C4, miner, røyk, skiftenøkkel). Granaten er fortsatt G. Utstyr i hånden: klikk = bruk
//  (C4: kast, høyre klikk = sprengt; mine: legg ned; røyk: kast; skiftenøkkel: hold for å reparere).
//  De gamle snarveiene (B, X, T, H) virker fortsatt. ANGRE: CLS_SLOTS = false
// ===================================================================
const CLS_SLOTS = true;
const CLS_GADGETS = { soldier: ['smoke', 'c4'], specops: ['c4', 'smoke'], engineer: ['mine', 'wrench', 'smoke'], sniper: ['smoke', 'c4'], medic: ['medkit', 'defib', 'smoke'] };
const GADGET_NAME = { c4: '🧨 C4', mine: '🧨 MINER', smoke: '💨 RØYK', wrench: '🔧 SKIFTENØKKEL', medkit: '⛑️ SANITETSVESKE', defib: '⚡ HJERTESTARTER' };
let clsGadget = null, gadgetCd = 0;
function clsSlots() { return CLASSES[myClass].w.map(id => ({ w: id })).concat((CLS_GADGETS[myClass] || []).map(g => ({ g }))); }
function slotsOn() { return CLS_SLOTS && clsOn() && alive && !(typeof dvBusy === 'function' && dvBusy()) && !(typeof gmAim !== 'undefined' && gmAim); }
function slotIndex() { const L = clsSlots(), cur = typeof dwCur === 'function' ? dwCur() : null; return clsGadget ? L.findIndex(s => s.g === clsGadget) : L.findIndex(s => s.w === cur); }
function selectSlot(i) {
  const L = clsSlots(), s = L[i]; if (!s) return;
  if (s.g) { clsGadget = s.g; if (typeof reloading !== 'undefined') reloading = 0; gadgetCd = 0.3; return; }
  clsGadget = null;
  const o = clsWeaponObj(s.w); if (!o) return;
  if (s.w === 'rpg' || s.w === 'bazooka') { rocketKind = s.w; bazW.id = s.w; }
  if (weapon !== o) switchWeapon(o); else if (typeof showWeaponModel === 'function') showWeaponModel();
}
// tallene
if (typeof desertKey === 'function') {
  const desertKeySlots = desertKey;
  desertKey = function (code) {
    if (slotsOn()) { const m = /^Digit([1-9])$/.exec(code); if (m) { const i = +m[1] - 1; if (i < clsSlots().length) selectSlot(i); return true; } }
    return desertKeySlots.apply(this, arguments);
  };
}
// musehjulet (fanges før spillets eget hjul)
window.addEventListener('wheel', e => {
  if (!slotsOn() || !joined || document.pointerLockElement !== renderer.domElement) return;
  e.stopImmediatePropagation();
  const n = clsSlots().length, i = slotIndex();
  selectSlot(((i < 0 ? 0 : i) + (e.deltaY > 0 ? 1 : -1) + n) % n);
}, { capture: true });
// byttes våpenet på en annen måte (telefonknappen o.l.) er utstyret lagt bort
if (typeof switchWeapon === 'function') {
  const switchWeaponSlots = switchWeapon;
  switchWeapon = function () { clsGadget = null; return switchWeaponSlots.apply(this, arguments); };
}
socket.on('respawn', () => { clsGadget = null; });
socket.on('map', () => { clsGadget = null; });
// skjul geværet og bruk utstyret ved klikk
if (typeof dvHideGun === 'function') { const dvHideGunSlots = dvHideGun; dvHideGun = function () { return dvHideGunSlots() || (!!clsGadget && slotsOn()); }; }
function gadgetUse() {
  if (gadgetCd > 0) return;
  if (clsGadget === 'c4') { if ((typeof c4Left !== 'undefined' ? c4Left : 0) > 0) throwC4(); else clsToast('🧨 Ingen C4 igjen – høyre klikk / X sprenger'); gadgetCd = 0.7; }
  else if (clsGadget === 'mine') { layMine(); gadgetCd = 0.7; }
  else if (clsGadget === 'smoke') { throwSmoke(); gadgetCd = 0.9; }
  else if (clsGadget === 'medkit') { medkitThrow(); gadgetCd = 1.5; }
  else if (clsGadget === 'defib') { defibUse(); gadgetCd = 1.0; }
}
if (typeof shoot === 'function') {
  const shootSlots = shoot;
  shoot = function () { if (clsGadget && slotsOn()) return; return shootSlots.apply(this, arguments); };   // geværet skyter ikke med utstyr i hånden
}
addEventListener('mousedown', e => {                                          // høyre klikk med C4 = sprengt
  if (e.button === 2 && clsGadget === 'c4' && slotsOn() && document.pointerLockElement === renderer.domElement) detonateC4();
});
// teksten nede til høyre
if (typeof updateWeapon === 'function') {
  const updateWeaponSlots = updateWeapon;
  updateWeapon = function () {
    const r = updateWeaponSlots.apply(this, arguments);
    if (clsGadget && slotsOn()) {
      const n = clsGadget === 'c4' ? (typeof c4Left !== 'undefined' ? c4Left : 0) : clsGadget === 'mine' ? minesLeft : clsGadget === 'smoke' ? (typeof smokesLeft !== 'undefined' ? smokesLeft : 0) : '';
      hud.textContent = (slotIndex() + 1) + ' · ' + GADGET_NAME[clsGadget] + (n !== '' ? ' ' + n : '') + '   💣 ' + grenades;
    }
    return r;
  };
}
// utstyret i hånden (første person)
const GADGET_HAND = {};
{
  const mk = (build) => { const g = new THREE.Group(); build(g); g.position.set(0.22, -0.22, -0.45); g.rotation.set(0.3, -0.35, 0.08);
    if (g.userData.s) { g.scale.setScalar(g.userData.s); g.position.set(0.26, -0.24, -0.5); }
    g.traverse(o => { o.layers.set(2); o.castShadow = false; o.raycast = () => {}; }); g.visible = false; camera.add(g); return g; };
  const box = (g, w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const M = { tan: new THREE.MeshStandardMaterial({ color: 0xc8b27a, roughness: 0.9 }), dark: new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.6 }), red: new THREE.MeshBasicMaterial({ color: 0xff3020 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x4f5c34, roughness: 0.8 }), steel: new THREE.MeshStandardMaterial({ color: 0xc4cad0, metalness: 0.25, roughness: 0.4, emissive: 0x202428 }), green: new THREE.MeshStandardMaterial({ color: 0x5a6a3a }) };
  GADGET_HAND.c4 = mk(g => { box(g, 0.16, 0.06, 0.1, 0, 0, 0, M.tan); box(g, 0.05, 0.04, 0.03, 0.03, 0.045, 0, M.dark); const l = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), M.red); l.position.set(0.03, 0.07, 0.016); g.add(l);
    [-0.04, 0, 0.04].forEach(x => box(g, 0.006, 0.065, 0.006, x, 0.0, 0.052, M.red)); });
  GADGET_HAND.mine = mk(g => { g.userData.s = 0.5; const d = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.06, 16), M.olive); d.rotation.x = 1.2; g.add(d); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), M.dark); t.rotation.x = 1.2; t.position.set(0, 0.035, 0.012); g.add(t); });
  GADGET_HAND.smoke = mk(g => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 12), M.green); g.add(c); box(g, 0.012, 0.09, 0.02, 0.04, 0.02, 0, M.steel); const r = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 5, 10), M.steel); r.position.set(-0.02, 0.08, 0); g.add(r); });
  GADGET_HAND.wrench = mk(g => {                                 // skiftenøkkel: skaft med rødt grep, hode med to kjever og justeringsskrue
    const grip = new THREE.MeshStandardMaterial({ color: 0xb8281e, roughness: 0.7 });
    box(g, 0.03, 0.26, 0.014, 0, -0.02, 0, M.steel);                // skaftet
    box(g, 0.036, 0.12, 0.02, 0, -0.1, 0, grip);                    // gummigrep
    box(g, 0.075, 0.04, 0.018, 0.006, 0.125, 0, M.steel);           // hodet
    box(g, 0.016, 0.06, 0.018, -0.022, 0.17, 0, M.steel);           // fast kjeve
    box(g, 0.016, 0.045, 0.018, 0.032, 0.162, 0, M.steel);          // bevegelig kjeve (åpning imellom)
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 10), M.dark); screw.rotation.z = Math.PI / 2; screw.position.set(0.012, 0.108, 0.012); g.add(screw);
    g.rotation.z = -0.15;
  });
}
(function slotLoop() {
  requestAnimationFrame(slotLoop);
  const now = performance.now(), dt = Math.min(0.5, (now - (slotLoop.t || now)) / 1000); slotLoop.t = now;
  if (gadgetCd > 0) gadgetCd -= dt;
  const on = !!clsGadget && slotsOn();
  const press = on && ((typeof fireHeld !== 'undefined' && fireHeld) || (typeof touchFire !== 'undefined' && touchFire));
  if (press && !slotLoop.pr && clsGadget !== 'wrench') gadgetUse();           // ett klikk = én bruk
  slotLoop.pr = press;
  if (on && typeof reloading !== 'undefined') reloading = 0;
  for (const k in GADGET_HAND) { const h = GADGET_HAND[k]; h.visible = on && k === clsGadget; }
  if (on && clsGadget === 'wrench') {                                         // skiftenøkkelen: hold skyt = reparer (som H)
    const held = (typeof fireHeld !== 'undefined' && fireHeld) || (typeof touchFire !== 'undefined' && touchFire);
    if (held !== slotLoop.wr) { repHeld = held; slotLoop.wr = held; }
    const h = GADGET_HAND.wrench; h.rotation.z = held ? 0.08 + Math.sin(now / 90) * 0.35 : 0.08;
  } else if (slotLoop.wr) { repHeld = false; slotLoop.wr = false; }
})();

// ===================================================================
//  STEG 4: SNIKSKYTTEREN 🎯 – fiender ser ikke navnet hans; står han stille i sivet/buskene i 1,5 sek
//  forsvinner kroppen inn i plantene (bare ghillie-fillene synes); skyter han, synes han som vanlig i 3 sek.
//  Bottene ser ham sent (server.js). Selv ser du "🌿 SKJULT" når du er gjemt. ANGRE: SNIPER_STEALTH = false
// ===================================================================
const SNIPER_STEALTH = true;
socket.on('shot', d => { if (d && typeof others !== 'undefined' && others[d.id]) others[d.id].shotAt = performance.now(); });
let snMeShotAt = 0, snMeStill = 0;
if (typeof shoot === 'function') { const shootSn = shoot; shoot = function () { snMeShotAt = performance.now(); return shootSn.apply(this, arguments); }; }
const snPill = document.createElement('div');
snPill.style.cssText = 'position:fixed;bottom:12%;left:50%;transform:translateX(-50%);display:none;padding:4px 12px;border-radius:12px;background:rgba(20,40,10,.55);color:#b8f28a;font:600 14px Fredoka,sans-serif;z-index:30;pointer-events:none';
document.body.appendChild(snPill);
function snHiddenOther(r, now) {                       // er denne fiendtlige snikskytteren gjemt i plantene akkurat nå?
  if (!r.root) return false;
  const P = r.root.position;
  if (r.snLx === undefined || Math.hypot(P.x - r.snLx, P.z - r.snLz) > 0.2) { r.snLx = P.x; r.snLz = P.z; r.snStill = now; }
  return now - r.snStill > 1500 && !(r.shotAt && now - r.shotAt < 3000) && DesertMap.inReeds && DesertMap.inReeds(P.x, P.z);
}
window.addEventListener('load', () => {
  if (typeof renderFrame !== 'function') return;
  const renderFrameSn = renderFrame;
  renderFrame = function () {
    if (!SNIPER_STEALTH || !clsOn() || typeof others === 'undefined') return renderFrameSn.apply(this, arguments);
    const now = performance.now(), hid = [];
    for (const id in others) {
      const r = others[id]; if (!r || r.team === myTeam || r.cls !== 'sniper') continue;
      if (r.tag && r.tag.visible && !(r.shotAt && now - r.shotAt < 3000)) { r.tag.visible = false; hid.push(r.tag); }   // ingen navnelapp
      if (r.body && snHiddenOther(r, now)) r.body.children.forEach(c => { if (c !== r.body.userData.clsGear && c.visible) { c.visible = false; hid.push(c); } });
    }
    try { return renderFrameSn.apply(this, arguments); } finally { hid.forEach(o => { o.visible = true; }); }
  };
});
(function snLoop() {                                   // din egen status som snikskytter
  requestAnimationFrame(snLoop);
  const me = SNIPER_STEALTH && clsOn() && myClass === 'sniper' && alive && !(typeof dvBusy === 'function' && dvBusy());
  if (!me) { snPill.style.display = 'none'; return; }
  const now = performance.now();
  if (snLoop.x === undefined || Math.hypot(player.x - snLoop.x, player.z - snLoop.z) > 0.2) { snLoop.x = player.x; snLoop.z = player.z; snMeStill = now; }
  const shot = now - snMeShotAt < 3000, reeds = DesertMap.inReeds && DesertMap.inReeds(player.x, player.z), still = now - snMeStill > 1500;
  snPill.style.display = 'block';
  snPill.style.color = shot ? '#ffb0a0' : reeds && still ? '#b8f28a' : '#e8e0c0';
  const river = DesertMap.RIVER && DesertMap.RIVER.on, low = typeof crouching !== 'undefined' && crouching;
  snPill.textContent = shot ? '💥 AVSLØRT (skudd)' : reeds && still ? '🌿 SKJULT i sivet' : reeds ? '🌿 Stå stille for å gjemme deg'
    : still && low ? '🎯 Stille og lav – vanskelig å se' : river ? '🎯 Gjem deg i sivet ved elva' : '🎯 Dukk deg og stå stille';
})();

// ===================================================================
//  STEG 5: SANITETEN ⛑️ – sanitetsveske (klikk = kast: helbreder lagkamerater innen 4 m i 25 sek, maks 2 ute)
//  og hjertestarter (klikk ved en lagkamerat som er "nede" = gjenoppliv). Falne lagkamerater vises med ⛑️ for saniteten.
//  Er du selv nede: vent på saniteten, eller trykk Space for å gi opp og starte ved basen.
// ===================================================================
const MEDIC_C_ON = true;
const downed = {}, medkitMeshes = {};
let medSeq = 0, myDownUntil = 0;
socket.on('downed', d => { if (!d) return; downed[d.id] = { p: d.p, team: d.team, until: performance.now() + d.ms }; if (d.id === myId) myDownUntil = performance.now() + d.ms; });
socket.on('undowned', d => { if (!d) return; delete downed[d.id]; if (d.id === myId) myDownUntil = 0; });
socket.on('alive', d => { if (d) { delete downed[d.id]; if (d.id === myId) myDownUntil = 0; } });
socket.on('map', () => { for (const k in downed) delete downed[k]; myDownUntil = 0; Object.keys(medkitMeshes).forEach(medkitRemove); });
socket.on('revivedOk', d => { clsToast('⚡ Du gjenopplivet ' + (d && d.name || '') + '! +15 XP'); if (typeof gainXP === 'function') gainXP(15); if (typeof gainCoins === 'function') gainCoins(5); });
socket.on('revivedBy', d => { clsToast('⛑️ ' + (d && d.name || 'Saniteten') + ' gjenopplivet deg!'); });
addEventListener('keydown', e => {
  if (alive) return;
  if ((e.code === 'Space' || e.code === 'Enter') && deployWaiting) { e.preventDefault(); deployNow(); return; }   // [NY] START
  if (e.code === 'Space' && myDownUntil > performance.now()) { socket.emit('giveUp'); myDownUntil = 0; }
});
function medicOn() { return clsOn() && myClass === 'medic'; }
const MED_M = { white: new THREE.MeshStandardMaterial({ color: 0xf0efe8, roughness: 0.8 }), red: new THREE.MeshStandardMaterial({ color: 0xd02020, roughness: 0.7 }), dark: new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 }), yellow: new THREE.MeshStandardMaterial({ color: 0xe8c020, roughness: 0.6 }) };
function buildMedkit() {
  const g = new THREE.Group(), b = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.raycast = () => {}; g.add(o); };
  b(0.5, 0.28, 0.32, 0, 0.14, 0, MED_M.white); b(0.3, 0.05, 0.04, 0, 0.3, 0, MED_M.dark);
  b(0.2, 0.06, 0.005, 0, 0.15, 0.163, MED_M.red); b(0.06, 0.2, 0.005, 0, 0.15, 0.163, MED_M.red);
  b(0.2, 0.06, 0.005, 0, 0.15, -0.163, MED_M.red); b(0.06, 0.2, 0.005, 0, 0.15, -0.163, MED_M.red);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 4, 48), new THREE.MeshBasicMaterial({ color: 0x60ff80, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.raycast = () => {}; g.add(ring); g.userData.ring = ring;
  return g;
}
function medkitRemove(id) { const g = medkitMeshes[id]; if (g) { g.parent && g.parent.remove(g); delete medkitMeshes[id]; } }
socket.on('medkitAdd', d => { if (!d || medkitMeshes[d.id]) return; const g = buildMedkit(); g.position.set(d.p[0], d.p[1], d.p[2]); g.rotation.y = Math.random() * 6; g.userData.team = d.team; (typeof desertScene !== 'undefined' ? desertScene : scene).add(g); medkitMeshes[d.id] = g; });
socket.on('medkitGone', d => d && medkitRemove(d.id));
socket.on('medkitClear', () => Object.keys(medkitMeshes).forEach(medkitRemove));
function medkitThrow() {
  if (!medicOn() || !alive) return;
  const x = player.x - Math.sin(player.yaw) * 2.2, z = player.z - Math.cos(player.yaw) * 2.2, y = Math.max(player.feetY, typeof hillH === 'function' ? hillH(x, z) : 0);
  socket.emit('medkit', { id: (myId || 'k') + '-kit-' + (++medSeq), p: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)] });
  clsToast('⛑️ Sanitetsveske – helbreder lagkamerater innen 4 m');
}
function nearestDowned(maxD) {
  let best = null, bd = maxD;
  const now = performance.now();
  for (const id in downed) { const d = downed[id]; if (d.team !== myTeam || d.until < now || id === myId) continue; const dd = Math.hypot(d.p[0] - player.x, d.p[2] - player.z); if (dd < bd) { bd = dd; best = id; } }
  return best;
}
function defibUse() {
  const id = nearestDowned(3.5);
  if (!id) { clsToast('⚡ Gå helt bort til en falt lagkamerat (⛑️)'); return; }
  socket.emit('revive', { id });
  if (typeof audioCtx !== 'undefined' && audioCtx) {                   // lyd: lading + støt
    const t = audioCtx.currentTime, o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1800, t + 0.35);
    g.gain.setValueAtTime(0.04, t); g.gain.linearRampToValueAtTime(0.12, t + 0.36); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + 0.52);
  }
}
// i hånden
{
  const mk = (build) => { const g = new THREE.Group(); build(g); g.position.set(0.22, -0.24, -0.46); g.rotation.set(0.3, -0.35, 0.08);
    g.traverse(o => { o.layers.set(2); o.castShadow = false; o.raycast = () => {}; }); g.visible = false; camera.add(g); return g; };
  const box = (g, w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  GADGET_HAND.medkit = mk(g => { g.scale.setScalar(0.55); g.userData.lowR = 1; box(g, 0.2, 0.12, 0.12, 0, 0, 0, MED_M.white); box(g, 0.08, 0.025, 0.004, 0, 0, 0.062, MED_M.red); box(g, 0.025, 0.08, 0.004, 0, 0, 0.062, MED_M.red); box(g, 0.12, 0.02, 0.02, 0, 0.07, 0, MED_M.dark); });
  GADGET_HAND.defib = mk(g => { g.scale.setScalar(0.7); [-0.07, 0.07].forEach(x => { box(g, 0.06, 0.1, 0.03, x, 0, 0, MED_M.yellow); box(g, 0.07, 0.015, 0.05, x, -0.055, 0.01, MED_M.dark); }); });
}
// merker og tekst
const medMarks = document.createElement('div');
medMarks.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:15';
document.body.appendChild(medMarks);
const medMarkEls = {};
const downPill = document.createElement('div');
downPill.style.cssText = 'position:fixed;top:40%;left:50%;transform:translateX(-50%);display:none;padding:8px 16px;border-radius:14px;background:rgba(0,0,0,.55);color:#fff;font:600 17px Fredoka,sans-serif;text-align:center;z-index:45;pointer-events:none';
document.body.appendChild(downPill);
(function medLoop() {
  requestAnimationFrame(medLoop);
  const now = performance.now(), on = MEDIC_C_ON && clsOn();
  // egen status når du er nede
  if (on && !alive && myDownUntil > now) {
    downPill.style.display = 'block';
    downPill.innerHTML = '⛑️ Du er nede – en sanitet kan gjenopplive deg (' + Math.ceil((myDownUntil - now) / 1000) + ' s)<div style="font-size:13px;opacity:.8">' + (isTouch ? 'Trykk START for å starte nå' : 'Space = start nå i stedet') + '</div>';
  } else downPill.style.display = 'none';
  // ⛑️-merker over falne lagkamerater (for saniteten)
  const v3 = new THREE.Vector3(), seen = {};
  if (on && medicOn() && alive) for (const id in downed) {
    const d = downed[id]; if (d.team !== myTeam || d.until < now || id === myId) continue;
    const dist = Math.hypot(d.p[0] - player.x, d.p[2] - player.z); if (dist > 80) continue;
    v3.set(d.p[0], d.p[1] + 1.2, d.p[2]).project(camera); if (v3.z > 1) continue;
    let el = medMarkEls[id]; if (!el) { el = medMarkEls[id] = document.createElement('div'); el.style.cssText = 'position:absolute;transform:translate(-50%,-50%);font:700 20px Fredoka,sans-serif;text-align:center;text-shadow:0 0 4px #000'; medMarks.appendChild(el); }
    seen[id] = 1; el.style.display = 'block'; el.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v3.y) / 2 * innerHeight) + 'px';
    el.innerHTML = '⛑️<div style="font-size:11px;color:#fff">' + Math.round(dist) + ' m · ' + Math.ceil((d.until - now) / 1000) + ' s</div>';
  }
  for (const id in medMarkEls) if (!seen[id]) medMarkEls[id].style.display = 'none';
  for (const id in medkitMeshes) { const r = medkitMeshes[id].userData.ring; r.material.opacity = 0.25 + Math.sin(now / 300) * 0.1; }
})();

// [NY] Poeng for helbreding med sanitetsveska (1 XP per 10 liv, 1 mynt per 50 liv)
let healXpShown = 0, healXpT = 0;
socket.on('healXp', d => {
  if (!d) return;
  if (d.xp && typeof gainXP === 'function') gainXP(d.xp);
  if (d.coins && typeof gainCoins === 'function') gainCoins(d.coins);
  healXpShown += d.xp || 0; healXpT = performance.now();
  clsToast('⛑️ +' + healXpShown + ' XP for helbreding');
  setTimeout(() => { if (performance.now() - healXpT > 2900) healXpShown = 0; }, 3000);
});

// ===================================================================
//  [NY] START-KNAPP (ørkenkartene): når du dør, kommer du ikke tilbake av deg selv. Velg klasse (og startsted på
//  raffineriet) og trykk ▶ START (eller Space / Enter). Etter 45 sek starter du uansett. Serveren: DEPLOY_SCREEN.
// ===================================================================
let deployWaiting = false, deployReadyAt = 0, deployAutoAt = 0;
socket.on('deployWait', d => { deployWaiting = true; deployReadyAt = performance.now() + ((d && d.min) || 2500); deployAutoAt = performance.now() + ((d && d.max) || 45000); });
socket.on('respawn', () => { deployWaiting = false; deploySentAt = 0; if (!isTouch && joined && !document.pointerLockElement && typeof overlay !== 'undefined') setTimeout(() => { if (!document.pointerLockElement) overlay.style.display = 'flex'; }, 300); });   // (fikk ikke låst musa: vis «klikk for å spille»)
socket.on('map', () => { deployWaiting = false; });
function deployNow() {
  if (!deployWaiting || performance.now() < deployReadyAt) return;
  socket.emit('deploy'); deploySentAt = performance.now();
  if (DEPLOY_MOUSE && !isTouch && !document.pointerLockElement && typeof lockMouse === 'function') { try { lockMouse(); } catch (e) {} }   // [NY] tilbake i spillet: lås musa igjen
}
// [NY] DEPLOY_MOUSE: når du er død på ørkenkartene slippes musa, så du kan klikke klasse og START (PC).
// DEPLOY_RETRY: sendte du START og ingenting skjedde på 3 s, sendes det på nytt (og server-tiden er kortere, 20 s).
const DEPLOY_MOUSE = true, DEPLOY_RETRY = true;
let deploySentAt = 0;
socket.on('deployWait', () => { if (DEPLOY_MOUSE && !isTouch && document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} } });
const deployBtn = document.createElement('div');
deployBtn.style.cssText = 'position:fixed;bottom:9%;left:50%;transform:translateX(-50%);display:none;padding:10px 34px;border-radius:14px;background:linear-gradient(#ffd54a,#e8a91c);color:#222;font:700 20px Fredoka,sans-serif;z-index:46;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.4);text-align:center;pointer-events:auto';
document.body.appendChild(deployBtn);
const deployGo = e => { e.preventDefault(); e.stopPropagation(); deployNow(); };
deployBtn.addEventListener('click', deployGo); deployBtn.addEventListener('touchstart', deployGo, { passive: false });
(function deployLoop() {
  requestAnimationFrame(deployLoop);
  const show = deployWaiting && !alive && typeof desertOn === 'function' && desertOn();
  deployBtn.style.display = show ? 'block' : 'none';
  if (!show) return;
  if (DEPLOY_MOUSE && typeof overlay !== 'undefined' && overlay.style.display !== 'none') overlay.style.display = 'none';   // [NY] hjelpeteksten skal ikke dekke START-skjermen
  const now = performance.now(), wait = Math.ceil((deployReadyAt - now) / 1000), auto = Math.max(0, Math.ceil((deployAutoAt - now) / 1000));
  const C = CLASSES[myClassNext] || CLASSES.soldier;
  const html = wait > 0 ? '▶ START om ' + wait + '…' : '▶ START som ' + C.icon + ' ' + C.name + '<div style="font-size:11px;font-weight:600;opacity:.75">' + (isTouch ? '' : 'Space · ') + 'starter selv om ' + auto + ' s</div>';
  if (deployBtn.dataset.h !== html) { deployBtn.dataset.h = html; deployBtn.innerHTML = html; deployBtn.style.opacity = wait > 0 ? '0.6' : '1'; }
  if (DEPLOY_RETRY && deploySentAt && now - deploySentAt > 3000) { deploySentAt = 0; socket.emit('deploy'); }   // [NY] prøv igjen
  if (DEPLOY_RETRY && now > deployAutoAt + 4000 && now - (deployLoop.askAt || 0) > 4000) { deployLoop.askAt = now; socket.emit('deploy'); }
})();
