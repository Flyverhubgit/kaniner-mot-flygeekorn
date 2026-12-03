// ===================================================================
//  [NY] ØRKEN-KJØRETØY 🛡️🚙 (klient): 2 stridsvogner og 3 jeeper per lag i Ørkenkrigen.
//  ÉN person kjører OG skyter: W/S = gass/bak, A/D = sving, musa = sikte (tårnet følger),
//  klikk = skyt. E (eller knappen på mobil) = inn/ut.
//  Stridsvogn: kraftig kanon (lader 3 sek), knuser sandsekker, telt og palmer.
//  Jeep: rask, maskingevær på taket. Kjører du på en fiende i fart, er han ferdig.
//  Serveren (server.js, "ØRKEN-KJØRETØY") har liv og skade; sjåføren sender posisjonen.
// ===================================================================
const dvGroup = new THREE.Group();
dvGroup.visible = false;
scene.add(dvGroup);                                    // egen gruppe: skuddene dine treffer ikke din egen bil
const DV_SPEC = {
  tank: { max: 9, back: 4, acc: 1.4, turn: 0.85, hw: 1.6, hl: 2.9, camBack: 11, camUp: 5.6 },
  jeep: { max: 18, back: 7, acc: 2.2, turn: 1.7, hw: 1.0, hl: 2.0, camBack: 7.5, camUp: 3.4 },
  jet: { hw: 4.5, hl: 7, h: 3.2 },                     // [NY] F-16 (flyging i desertair.js)
  heli: { hw: 1.8, hl: 6, h: 3.4 },                    // [NY] angrepshelikopter
  boat: { max: 22, back: 5, acc: 1.1, turn: 1.15, hw: 1.3, hl: 3.8, camBack: 9, camUp: 3.6, boat: true }   // [NY] angrepsbåt (bare på havet)
};
const DV_KINDS = ['', 'tank', 'jeep', 'jet', 'heli', 'boat'];
function dvJeepishC(k) { return k === 'jeep' || k === 'boat'; }   // [NY] båten har samme seter og .50 som jeepen
function dvIsAir(k) { return k === 'jet' || k === 'heli'; }
const tankMgW = { id: 'tankmg', mag: 200, magSize: 200, reserve: Infinity, fireDelay: 0.08, reloadTime: 3, climb: 0.002 };   // [NY] nr. 2 i stridsvognen
let myDvSeat = null, dvGunSend = 0;                    // 'drive' eller 'gun'
// [NY] BYTT SETE i stridsvogn og jeep: 1 = sjåfør, 2 = skytter (bare til et ledig sete). DV_SEATS_C = false: som før
const DV_SEATS_C = true;
const DV_EXIT_CORNER = true;                           // [NY] GÅ UT (og bytt sete) øverst til venstre på mobil
const JEEP_50C = true;                                 // [NY] jeepens våpen heter .50 i teksten
addEventListener('keydown', e => {
  if (!DV_SEATS_C || e.repeat || myDv === null || (e.code !== 'Digit1' && e.code !== 'Digit2')) return;
  const v = dvMine(); if (!v || (v.kind !== 'tank' && !dvJeepishC(v.kind))) return;
  const want = e.code === 'Digit1' ? 'drive' : 'gun';
  if (want === myDvSeat) return;
  if ((want === 'drive' && v.driver) || (want === 'gun' && v.gunner)) { bannerMsg = 'Setet er opptatt'; bannerTime = 1; return; }
  socket.emit('dvSeat', { seat: want });
});
// [NY] .50 cal (12,7 mm, som en M2): saktere (ca. 460 skudd/min), 100-belte, mer rekyl. Gammelt MG: fireDelay 0.08, 200 skudd.
const jeepW = { id: 'jeepmg', mag: 100, magSize: 100, reserve: Infinity, fireDelay: 0.13, reloadTime: 4, climb: 0.0045 };
let dvInfo = [], myDv = null, dvPrevWeapon = null, dvShellReady = 0, dvSendT = 0, dvRamAt = {}, dvDozeSet = new Set(), dvDozeT = 0;
const dvl = { x: 0, y: 0, z: 0, yaw: 0, spd: 0, ty: 0, tp: 0 };   // ditt eget kjøretøy (kjøres her)
const dvDriverIds = new Set();
const dvMeshes = {};

// ---------- Modeller (ser mot -z) ----------
const DVM = {
  tan: new THREE.MeshStandardMaterial({ color: 0xb8a070, roughness: 0.85 }),
  tan2: new THREE.MeshStandardMaterial({ color: 0xa08a5c, roughness: 0.85 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2c2a26, roughness: 0.9 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.5, metalness: 0.3 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x5a8aa8, roughness: 0.2, transparent: true, opacity: 0.55 }),
  bunny: new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.8 }),
  squirrel: new THREE.MeshStandardMaterial({ color: 0x556b2f, roughness: 0.8 })
};
function dvB(g, w, h, d, x, y, z, m) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; }
function dvWheel(g, r, w, x, y, z) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 12), DVM.dark); c.rotation.z = Math.PI / 2; c.position.set(x, y, z); c.castShadow = true; g.add(c); return c; }
function buildDTank(team) {
  const g = new THREE.Group();
  dvB(g, 3.0, 1.0, 5.6, 0, 0.95, 0, DVM.tan);                       // skrog
  dvB(g, 2.6, 0.5, 1.2, 0, 1.0, -3.0, DVM.tan2);                    // skrå front
  [-1, 1].forEach(s => {                                             // belter
    dvB(g, 0.7, 0.9, 6.0, s * 1.55, 0.45, 0, DVM.dark);
    for (let k = 0; k < 6; k++) dvWheel(g, 0.36, 0.72, s * 1.55, 0.4, -2.3 + k * 0.92).material = DVM.steel;
    dvB(g, 0.75, 0.12, 6.0, s * 1.55, 0.95, 0, DVM.tan2);             // skjermer
  });
  const tur = new THREE.Group(); tur.position.set(0, 1.45, 0.2); g.add(tur);
  dvB(tur, 2.2, 0.75, 2.6, 0, 0.37, 0, DVM.tan);
  dvB(tur, 2.24, 0.2, 2.0, 0, 0.45, 0.1, DVM[team]);                  // lagstripe
  dvB(tur, 0.7, 0.25, 0.7, 0.5, 0.85, 0.5, DVM.tan2);                 // luke
  dvB(tur, 0.06, 1.4, 0.06, -0.8, 1.4, 1.0, DVM.dark);                // antenne
  dvB(tur, 0.4, 0.25, 0.02, -0.6, 1.95, 1.0, DVM[team]);              // vimpel
  const piv = new THREE.Group(); piv.position.set(0, 0.4, -1.25); tur.add(piv);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.6, 10), DVM.steel); bar.rotation.x = Math.PI / 2; bar.position.z = -1.8; piv.add(bar);
  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.35, 10), DVM.dark); brake.rotation.x = Math.PI / 2; brake.position.z = -3.6; piv.add(brake);
  const mg = new THREE.Group(); mg.position.set(0.5, 1.05, 0.5); tur.add(mg);      // [NY] maskingevær ved luka (for nr. 2)
  dvB(mg, 0.08, 0.5, 0.08, 0, -0.1, 0, DVM.dark);
  const mgp = new THREE.Group(); mgp.position.y = 0.18; mg.add(mgp);
  dvB(mgp, 0.12, 0.14, 0.7, 0, 0, -0.15, DVM.dark);
  const mb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8), DVM.dark); mb.rotation.x = Math.PI / 2; mb.position.z = -0.75; mgp.add(mb);
  dvB(mgp, 0.45, 0.28, 0.04, 0, 0.1, -0.3, DVM.steel);                          // skjold
  g.userData = { tur, piv, mg, mgp, tip: new THREE.Vector3(0, 0, -3.8), kind: 'tank' };
  return g;
}
function buildJeep(team) {
  const g = new THREE.Group();
  dvB(g, 2.0, 0.55, 4.0, 0, 0.95, 0, DVM.tan);                       // karosseri
  dvB(g, 1.9, 0.35, 1.3, 0, 1.25, -1.35, DVM.tan2);                  // panser
  dvB(g, 1.8, 0.06, 0.06, 0, 1.75, -0.6, DVM.dark);                  // frontrute-ramme
  dvB(g, 1.7, 0.45, 0.03, 0, 1.55, -0.6, DVM.glass);
  dvB(g, 0.06, 1.0, 0.06, -0.9, 1.7, 0.6, DVM.dark); dvB(g, 0.06, 1.0, 0.06, 0.9, 1.7, 0.6, DVM.dark); dvB(g, 1.86, 0.06, 0.06, 0, 2.2, 0.6, DVM.dark);   // bøyle
  dvB(g, 0.5, 0.35, 0.5, 0.5, 1.4, 0.1, DVM.dark); dvB(g, 0.5, 0.35, 0.5, -0.5, 1.4, 0.1, DVM.dark);   // seter
  dvB(g, 2.04, 0.12, 0.8, 0, 1.0, 1.2, DVM[team]);                   // lagstripe bak
  [[-1.0, -1.3], [1.0, -1.3], [-1.0, 1.3], [1.0, 1.3]].forEach(([x, z]) => dvWheel(g, 0.45, 0.35, x, 0.45, z));
  dvB(g, 0.1, 0.9, 0.1, 0, 1.6, 1.25, DVM.steel);                    // MG-stolpe
  const tur = new THREE.Group(); tur.position.set(0, 2.05, 1.25); g.add(tur);
  const piv = new THREE.Group(); tur.add(piv);
  dvB(piv, 0.14, 0.16, 0.8, 0, 0, -0.1, DVM.dark);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), DVM.dark); bar.rotation.x = Math.PI / 2; bar.position.z = -0.9; piv.add(bar);
  dvB(piv, 0.5, 0.3, 0.04, 0, 0.12, -0.25, DVM.steel);              // skjold
  g.userData = { tur, piv, tip: new THREE.Vector3(0, 0, -1.35), kind: 'jeep' };
  return g;
}

// [NY] ANGREPSBÅT (militær RIB, ca. 8 m): dyp V-skrog, grå pøser som bøyer opp i baugen, tauline langs pøsene,
// styrepult med frontrute, takramme med radar og antenner, seter, to påhengsmotorer, .50 på stolpe med skjold i baugen.
// Gammel enkel modell: BOAT_REAL = false.
const BOAT_REAL = true;
function buildBoat(team) {
  if (!BOAT_REAL) return buildBoatSimple(team);
  const g = new THREE.Group(), bob = new THREE.Group(); g.add(bob);
  const M = {
    tube: new THREE.MeshStandardMaterial({ color: 0x50565c, roughness: 0.75 }),
    hull: new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.55, metalness: 0.2 }),
    deck: new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.95 }),
    rope: new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 1 }),
    eng: new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.4, metalness: 0.3 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x232527, roughness: 0.9 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x4c5638, roughness: 0.8 })
  };
  // skroget: V-form under pøsene (det meste under vann)
  const hg = new THREE.BoxGeometry(2.3, 0.75, 8, 4, 1, 8), hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const front = Math.max(0, (-z - 1.5) / 2.5);                     // smalere og høyere mot baugen
    if (y < 0) { x *= 0.12; y -= 0.15; y += front * 0.55; }
    x *= 1 - front * 0.75; if (y > 0) y += front * 0.25;
    hp.setXYZ(i, x, y, z);
  }
  hg.computeVertexNormals();
  const hull = new THREE.Mesh(hg, M.hull); hull.position.set(0, 0.05, -0.2); bob.add(hull);
  // pøsene: buet rør på hver side som møtes oppe i baugen
  for (const sx of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 1.2, 0.42, 4.1), new THREE.Vector3(sx * 1.25, 0.42, 1.5), new THREE.Vector3(sx * 1.18, 0.46, -1.6),
      new THREE.Vector3(sx * 0.85, 0.6, -3.5), new THREE.Vector3(sx * 0.25, 0.82, -4.55), new THREE.Vector3(0, 0.86, -4.7)]);
    bob.add(new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.43, 14, false), M.tube));
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.43, 14, 10), M.tube); end.position.set(sx * 1.2, 0.42, 4.1); bob.add(end);
    const rpath = new THREE.CatmullRomCurve3(path.getPoints(12).slice(1, 11).map(p => new THREE.Vector3(p.x + sx * 0.12, p.y + 0.4, p.z)));
    bob.add(new THREE.Mesh(new THREE.TubeGeometry(rpath, 30, 0.025, 5, false), M.rope));   // tauline
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.35, 14, 1, true), DVM[team]); band.rotation.x = Math.PI / 2; band.position.set(sx * 1.24, 0.43, 2.6); bob.add(band);   // lagfarge
  }
  // dørk og hekkspeil
  dvB(bob, 2.1, 0.08, 7.0, 0, 0.36, 0.3, M.deck);
  dvB(bob, 2.2, 0.55, 0.12, 0, 0.5, 3.85, M.hull);
  // styrepulten med frontrute
  dvB(bob, 0.95, 1.0, 0.9, 0, 0.88, 0.2, M.hull);
  dvB(bob, 0.85, 0.06, 0.6, 0, 1.4, 0.05, M.deck);                 // instrumentpanel
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.45, 0.03), DVM.glass); ws.position.set(0, 1.58, -0.18); ws.rotation.x = -0.45; bob.add(ws);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16), M.eng); wheel.position.set(0, 1.45, 0.62); wheel.rotation.x = -0.6; bob.add(wheel);
  // takrammen: fire stolper, tak, radar, antenner, lagflagg
  for (const [x, z] of [[-0.75, -0.3], [0.75, -0.3], [-0.75, 1.6], [0.75, 1.6]]) dvB(bob, 0.06, 2.0, 0.06, x, 1.38, z, DVM.steel);
  dvB(bob, 1.7, 0.07, 2.2, 0, 2.4, 0.65, M.deck);
  const radar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.6 })); radar.position.set(0, 2.55, 0.3); bob.add(radar);
  for (const x of [-0.7, 0.7]) dvB(bob, 0.025, 1.5, 0.025, x, 3.15, 1.6, M.eng);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.36), new THREE.MeshStandardMaterial({ color: DVM[team].color, side: THREE.DoubleSide, roughness: 0.9 })); flag.position.set(0.98, 3.7, 1.6); bob.add(flag);
  // seter (jockeystoler) bak pulten
  for (const z of [1.25, 2.25]) for (const x of [-0.45, 0.45]) { dvB(bob, 0.42, 0.7, 0.5, x, 0.75, z, M.seat); dvB(bob, 0.42, 0.4, 0.1, x, 1.25, z + 0.22, M.seat); }
  // to påhengsmotorer
  for (const x of [-0.5, 0.5]) {
    const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.85, 14), M.eng); cowl.position.set(x, 1.0, 4.15); cowl.scale.set(1, 1, 1.3); bob.add(cowl);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.eng); cap.position.set(x, 1.42, 4.15); cap.scale.set(1, 0.5, 1.3); bob.add(cap);
    dvB(bob, 0.14, 0.9, 0.22, x, 0.3, 4.2, M.eng); dvB(bob, 0.3, 0.06, 0.32, x, -0.1, 4.2, M.eng);
  }
  // .50 i baugen: stolpe, skjold, mekanisme, løp med kjøleribber, ammokasse, håndtak
  const tur = new THREE.Group(); tur.position.set(0, 0.42, -2.5); bob.add(tur);
  dvB(tur, 0.1, 0.85, 0.1, 0, 0.42, 0, DVM.steel);
  const piv = new THREE.Group(); piv.position.set(0, 0.95, 0); tur.add(piv);
  dvB(piv, 0.62, 0.45, 0.04, 0, 0.08, -0.42, M.olive);               // skjold
  dvB(piv, 0.17, 0.2, 0.75, 0, 0, 0.05, M.eng);                       // mekanismen
  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 10), M.eng); jacket.rotation.x = Math.PI / 2; jacket.position.set(0, 0.02, -0.55); piv.add(jacket);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), M.eng); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -1.1); piv.add(barrel);
  const hider = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.12, 8), M.eng); hider.rotation.x = Math.PI / 2; hider.position.set(0, 0.02, -1.55); piv.add(hider);
  dvB(piv, 0.18, 0.2, 0.3, 0.2, -0.04, 0.05, M.olive);                // ammokassa
  for (const x of [-0.08, 0.08]) dvB(piv, 0.03, 0.14, 0.03, x, -0.02, 0.48, M.eng);   // håndtakene
  // sprut fra baugen i fart
  const spray = new THREE.Group(); spray.position.set(0, 0.2, -3.6); bob.add(spray);
  for (const sx of [-1, 1]) { const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: dvWakeTex(), transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })); sp.position.set(sx * 1.2, 0.2, 0.6); sp.rotation.set(0, sx * 0.5, sx * 0.35); spray.add(sp); }
  spray.visible = false;
  const wake = new THREE.Mesh(dvWakeGeo(), new THREE.MeshBasicMaterial({ map: dvWakeTex(), transparent: true, opacity: 0.5, depthWrite: false }));
  wake.position.set(0, 0.09, 3.9); wake.visible = false; g.add(wake);
  g.userData = { tur, piv, tip: new THREE.Vector3(0, 0, -1.6), kind: 'boat', bob, wake, spray, bobBase: -0.12 };
  return g;
}
// (første, enkle båtmodell – brukes hvis BOAT_REAL = false)
function buildBoatSimple(team) {
  const g = new THREE.Group(), bob = new THREE.Group(); g.add(bob);
  const grey = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.7 }), hull = new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.6 });
  for (const sx of [-1, 1]) {                                     // pøsene langs sidene
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 6.6, 14), grey); tube.rotation.x = Math.PI / 2; tube.position.set(sx * 1.15, 0.45, 0.3); bob.add(tube);
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), grey); end.position.set(sx * 1.15, 0.45, 3.6); bob.add(end);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 1.4, 14, 1, true), DVM[team]); stripe.rotation.x = Math.PI / 2; stripe.position.set(sx * 1.15, 0.45, -0.4); bob.add(stripe);
  }
  for (const sx of [-1, 1]) {                                     // pøsene bøyer inn til en spiss baug
    const a = new THREE.Vector3(sx * 1.15, 0.45, -3.0), b = new THREE.Vector3(0, 0.62, -4.7), mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, len, 14), grey); seg.position.copy(mid);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); bob.add(seg);
  }
  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), grey); tipBall.position.set(0, 0.62, -4.7); bob.add(tipBall);
  const deckF = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 3), hull); deckF.rotation.y = Math.PI; deckF.scale.set(1, 1, 1.3); deckF.position.set(0, 0.42, -3.35); bob.add(deckF);
  dvB(bob, 2.1, 0.5, 6.8, 0, 0.2, 0.2, hull);                    // skroget
  dvB(bob, 2.0, 0.08, 6.4, 0, 0.47, 0.3, DVM.dark);               // dørk
  dvB(bob, 0.9, 1.0, 0.8, 0, 0.98, 0.6, grey);                    // styrepulten
  const ws = dvB(bob, 0.9, 0.5, 0.05, 0, 1.68, 0.2, DVM.glass); ws.rotation.x = -0.35;
  dvB(bob, 1.6, 0.5, 0.7, 0, 0.75, 2.2, DVM.dark);                // benk
  for (const sx of [-0.55, 0.55]) { dvB(bob, 0.4, 1.0, 0.45, sx, 0.75, 3.85, DVM.dark); dvB(bob, 0.12, 0.5, 0.12, sx, 0.05, 3.95, DVM.steel); }   // motorene
  dvB(bob, 0.25, 0.05, 1.6, 0, 1.9, 2.8, DVM.steel);              // radarbøyle
  const tur = new THREE.Group(); tur.position.set(0, 0.6, -2.4); bob.add(tur);   // .50 i baugen (svinger rundt)
  dvB(tur, 0.12, 0.7, 0.12, 0, 0.35, 0, DVM.steel);
  const piv = new THREE.Group(); piv.position.set(0, 0.85, 0); tur.add(piv);
  dvB(piv, 0.18, 0.2, 0.9, 0, 0, 0, DVM.dark); dvB(piv, 0.06, 0.06, 0.9, 0, 0.02, -0.85, DVM.dark); dvB(piv, 0.5, 0.35, 0.05, 0, 0.12, -0.35, DVM.steel);
  const wake = new THREE.Mesh(dvWakeGeo(), new THREE.MeshBasicMaterial({ map: dvWakeTex(), transparent: true, opacity: 0.5, depthWrite: false }));
  wake.position.set(0, 0.09, 3.4); wake.visible = false; g.add(wake);
  g.userData = { tur, piv, tip: new THREE.Vector3(0, 0, -1.3), kind: 'boat', bob, wake };
  return g;
}
// [NY] Skumspor: en V som blir bredere og blekner bakover
let dvWakeT = null;
function dvWakeTex() {
  if (dvWakeT) return dvWakeT;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
  for (let y = 0; y < 128; y++) { const a = (1 - y / 128) ** 1.6; for (let i = 0; i < 64; i++) { const edge = Math.abs(i - 32) / 32, foam = (edge > 0.6 ? 1 : 0.35 + Math.random() * 0.4) * a; x.fillStyle = 'rgba(255,255,255,' + foam.toFixed(3) + ')'; x.fillRect(i, y, 1, 1); } }
  return (dvWakeT = new THREE.CanvasTexture(c));
}
function dvWakeGeo() {                                    // trapes: 2.2 m bred ved båten, 8 m bred 14 m bak
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1.1, 0, 0, 1.1, 0, 0, -4, 0, 14, 4, 0, 14], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals(); return g;
}
// [NY] Båten må ligge på havet (øst for kysten), ikke i land, ikke i kaia eller tankskipet
function boatFit(x, z, yaw, y, spec) {
  const c = Math.cos(yaw), s = Math.sin(yaw), SEA = DESERT.SEA_X || 1e9, B = DESERT.BOUND - 1;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.15], [0, 1], [-1, 0], [1, 0]]) {
    const lx = a * spec.hw, lz = b * spec.hl, px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
    if (px < SEA + 1 || px > B || Math.abs(pz) > B) return null;
    if (dvCell(Math.floor(px), 0, Math.floor(pz)) || dvCell(Math.floor(px), 1, Math.floor(pz))) return null;
  }
  return 0;
}
// ---------- Fra serveren ----------
socket.on('dveh', list => {
  dvInfo = list.map(a => ({ id: a[0], kind: DV_KINDS[a[1]] || 'jeep', ammo: a[15] || 0, team: a[2] === 1 ? 'bunny' : 'squirrel', x: a[3], y: a[4], z: a[5], yaw: a[6], ty: a[7], tp: a[8], hp: a[9], driver: a[10], alive: !!a[11], gunner: a[12] || '', gy: a[13] || 0, gp: a[14] || 0 }));
  dvDriverIds.clear(); dvInfo.forEach(v => { if (v.driver) dvDriverIds.add(v.driver); if (v.gunner) dvDriverIds.add(v.gunner); });
  const mine = dvInfo.find(v => (v.driver && v.driver === myId) || (v.gunner && v.gunner === myId));
  const seat = mine ? (mine.driver === myId ? 'drive' : 'gun') : null;
  if (mine && (myDv === null || myDvSeat !== seat)) { if (myDv !== null) dvExitLocal(); dvEnterLocal(mine, seat); }
  if (!mine && myDv !== null) dvExitLocal();
});
socket.on('dvExit', d => { dvExitLocal(); player.x = d.x; player.z = d.z; player.feetY = d.y || 0; player.vy = 0; });
socket.on('respawn', () => { if (myDv !== null) dvExitLocal(); });
socket.on('map', () => { if (myDv !== null) dvExitLocal(); dvInfo = []; dvDriverIds.clear(); });
function dvEnterLocal(v, seat) {
  myDv = v.id; myDvSeat = seat || 'drive';
  Object.assign(dvl, { x: v.x, y: v.y, z: v.z, yaw: v.yaw, spd: 0, ty: v.ty, tp: 0 });
  player.yaw = v.yaw; player.pitch = 0;
  dvPrevWeapon = weapon; scoped = false;
  if (dvJeepishC(v.kind)) { weapon = jeepW; jeepW.mag = jeepW.magSize; }
  if (myDvSeat === 'gun') { const w = dvJeepishC(v.kind) ? jeepW : tankMgW; weapon = w; w.mag = w.magSize; player.yaw = v.ty; }   // [NY] jeep-skytteren har .50 cal
  if (v.kind === 'jet') { weapon = jetW; jetW.mag = jetW.magSize; }      // [NY] fly: maskinkanon
  if (v.kind === 'heli') { weapon = heliW; heliW.mag = heliW.magSize; }
  if (dvIsAir(v.kind)) { dvl.tp = 0; dvl.ty = 0; dvl.vx = dvl.vy = dvl.vz = 0; }
  if (typeof showWeaponModel === 'function') showWeaponModel();
  bannerMsg = v.kind === 'jet' ? '&#9992;&#65039; F-16 – W = gass, nesa opp for å lette. Klikk = kanon, G = missil' : v.kind === 'heli' ? '&#128641; HELIKOPTER – Mellomrom = opp, Shift = ned. Klikk = kanon, G = rakett' : myDvSeat === 'gun' ? (dvJeepishC(v.kind) ? (v.kind === 'boat' ? '&#128676; ' : '&#128665; ') + 'SKYTTER – klikk = .50 cal, 1 = sjåfør' : '&#128737;&#65039; SKYTTER – klikk = maskingevær på taket, 1 = sjåfør') : v.kind === 'tank' ? '&#128737;&#65039; STRIDSVOGN – klikk = kanon, høyre knapp = zoom, 2 = skytter' : v.kind === 'boat' ? '&#128676; ANGREPSBÅT – W/S = gass, A/D = sving, klikk = .50 cal, 2 = skytter' : '&#128665; JEEP – klikk = .50 cal, 2 = skytter'; bannerTime = 2;
  if (myDvSeat === 'drive') dvEngineStart(v.kind);
}
function dvExitLocal() {
  myDv = null; myDvSeat = null; scoped = false;
  if (dvPrevWeapon) weapon = dvPrevWeapon;
  dvPrevWeapon = null;
  if (typeof showWeaponModel === 'function') showWeaponModel();
  dvEngineStop();
}
function dvMine() { return myDv !== null ? dvInfo.find(v => v.id === myDv) || null : null; }
function dvBusy() { return myDv !== null; }
function dvHideGun() { return myDv !== null && desertOn(); }
function dvCanZoom() { const v = dvMine(); return !!v && v.kind === 'tank' && desertOn(); }   // [NY] zoom i stridsvognen (begge plassene)

// ---------- Kjøring (din egen) ----------
const DV_SOFT = new Set([DESERT.T.BAG, DESERT.T.WOOD, DESERT.T.CLOTH, DESERT.T.TENT_R, DESERT.T.TENT_G, DESERT.T.LEAF, DESERT.T.TRUNK]);
function dvCell(x, y, z) {                             // klossen her (0 = luft)
  const W = desertWorld, L = W.LIB, ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  if (iy < 0) return 255;
  if (iy >= L.NY || ix < L.X0 || ix >= L.X0 + L.NX || iz < L.Z0 || iz >= L.Z0 + L.NZ) return 0;
  return W.grid[L.idx(ix, iy, iz)];
}
// Kan kjøretøyet stå her? Gir ny høyde (kan kjøre opp ett trinn, f.eks. dyner), eller null = stopp.
function dvFit(x, z, yaw, y, spec, tank) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let top = typeof crActive === 'function' && crActive() ? -99 : 0;   // [NY] KRATERE: bakken kan ligge under 0
  const pts = [];
  for (let a = -spec.hl; a <= spec.hl + 0.01; a += spec.hl / 3) for (let b = -spec.hw; b <= spec.hw + 0.01; b += spec.hw) {
    pts.push([x + b * c + a * s, z - b * s + a * c]);   // lokal (b sidelengs, a langs) -> verden
  }
  for (const [px, pz] of pts) {
    if (Math.abs(px) > DESERT.BOUND || Math.abs(pz) > DESERT.BOUND) return null;
    if (typeof desertH === 'function') top = Math.max(top, desertH(px, pz));   // [NY] bakkene
    for (let iy = Math.floor(y + 1.05); iy >= 0; iy--) {     // bakken under dette punktet
      const t = dvCell(px, iy + 0.5, pz);
      if (t && !(tank && DV_SOFT.has(t))) { top = Math.max(top, iy + 1); break; }
    }
  }
  if (top > y + 1.05) return null;
  for (const [px, pz] of pts) for (let h = 0.3; h <= 1.8; h += 0.75) {   // noe i veien for karosseriet?
    const t = dvCell(px, top + h, pz);
    if (!t) continue;
    if (tank && DV_SOFT.has(t)) { const W = desertWorld; dvDozeSet.add(W.LIB.idx(Math.floor(px), Math.floor(top + h), Math.floor(pz))); continue; }
    return null;
  }
  return top;
}
function dvDrive(dt) {
  if (myDv === null || !desertOn()) return false;
  const v = dvMine();
  if (!v || !v.alive || !alive) { if (myDv !== null) dvExitLocal(); return false; }
  if (dvIsAir(v.kind) && typeof dvFly === 'function') return dvFly(dt, v);   // [NY] fly og helikopter
  const spec = DV_SPEC[v.kind], tank = v.kind === 'tank';
  if (myDvSeat === 'gun') {                           // [NY] nr. 2: sitter i luka og skyter maskingeværet
    const m = dvMeshes[v.id], c = m ? m.userData.cur : v;
    player.x = c.x; player.z = c.z; player.feetY = c.y; player.vy = 0; player.onGround = true;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    if (scoped) { camera.position.set(c.x, c.y + 3.3, c.z); camera.rotation.set(player.pitch, player.yaw, 0); }
    else { camera.position.set(c.x - fx * 4.5, c.y + 4.4 - player.pitch * 2, c.z - fz * 4.5); camera.rotation.set(player.pitch - 0.1, player.yaw, 0); }
    dvGunSend -= dt;
    if (dvGunSend <= 0) { dvGunSend = 0.1; socket.emit('dvGunAim', { gy: +player.yaw.toFixed(3), gp: +Math.max(-0.35, Math.min(0.7, player.pitch)).toFixed(3) }); }
    return true;
  }
  if (typeof phDriveHook === 'function' && phDriveHook(dt, v)) return true;   // [NY] Rapier-fysikk kjører (physics.js, RAPIER_VEHICLES)
  let thr = touchMove.y, turn = touchMove.x;
  if (keys['KeyW'] || keys['ArrowUp']) thr += 1;
  if (keys['KeyS'] || keys['ArrowDown']) thr -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) turn += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) turn -= 1;
  thr = Math.max(-1, Math.min(1, thr)); turn = Math.max(-1, Math.min(1, turn));
  const want = thr > 0 ? thr * spec.max : thr * spec.back;
  dvl.spd += (want - dvl.spd) * Math.min(1, dt * spec.acc);
  const steer = tank ? 1 : spec.boat ? Math.max(0.45, Math.min(1, Math.abs(dvl.spd) / 8)) * (dvl.spd < -0.3 ? -1 : 1) : Math.max(0.25, Math.min(1, Math.abs(dvl.spd) / 6)) * (dvl.spd < -0.3 ? -1 : 1);   // jeepen svinger bare når den ruller
  const nyaw = dvl.yaw - turn * spec.turn * steer * dt;
  const nx = dvl.x - Math.sin(nyaw) * dvl.spd * dt, nz = dvl.z - Math.cos(nyaw) * dvl.spd * dt;
  const fit = spec.boat ? boatFit : dvFit;              // [NY] båten må holde seg på vannet
  const ny = fit(nx, nz, nyaw, dvl.y, spec, tank);
  if (ny === null) {
    const ry = fit(dvl.x, dvl.z, nyaw, dvl.y, spec, tank);   // kan i hvert fall snu på stedet
    if (ry !== null) dvl.yaw = nyaw;
    if (Math.abs(dvl.spd) > 6 && typeof shake !== 'undefined') shake = Math.max(shake, 0.3);
    dvl.spd *= -0.2;
  } else {
    dvl.x = nx; dvl.z = nz; dvl.yaw = nyaw;
    dvl.y = ny > dvl.y ? ny : Math.max(ny, dvl.y - 9 * dt);   // opp på trinn med en gang, ned med tyngdekraft
  }
  // Tårnet følger musa (stridsvognens tårn snur seg sakte)
  if (tank) { let d = player.yaw - dvl.ty; d = Math.atan2(Math.sin(d), Math.cos(d)); dvl.ty += Math.max(-1.3 * dt, Math.min(1.3 * dt, d)); }
  else dvl.ty = player.yaw;
  dvl.tp = Math.max(tank ? -0.15 : -0.35, Math.min(tank ? 0.35 : 0.6, player.pitch));
  // Kjørte over en fiende?
  if (Math.abs(dvl.spd) > 4) for (const id in others) {
    const o = others[id];
    if (!o.alive || o.team === myTeam || dvDriverIds.has(id) || (dvRamAt[id] || 0) > performance.now()) continue;
    if (Math.hypot(o.cur.x - dvl.x, o.cur.z - dvl.z) < spec.hl * 0.8 && Math.abs(o.cur.y - dvl.y) < 2) { dvRamAt[id] = performance.now() + 1500; socket.emit('dvRam', { target: id }); }
  }
  dvSendT -= dt; dvDozeT -= dt;
  if (dvSendT <= 0) { dvSendT = 0.066; socket.emit('dvMove', { x: +dvl.x.toFixed(2), y: +dvl.y.toFixed(2), z: +dvl.z.toFixed(2), yaw: +dvl.yaw.toFixed(3), ty: +dvl.ty.toFixed(3), tp: +dvl.tp.toFixed(3) }); }
  if (dvDozeT <= 0 && dvDozeSet.size) { dvDozeT = 0.15; socket.emit('dvDoze', { cells: [...dvDozeSet].slice(0, 40) }); dvDozeSet.clear(); }
  // Spilleren sitter i kjøretøyet; kameraet bak og over
  player.x = dvl.x; player.z = dvl.z; player.feetY = dvl.y; player.vy = 0; player.onGround = true;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), back = spec.camBack * Math.cos(player.pitch * 0.5);
  if (scoped && tank) { camera.position.set(dvl.x, dvl.y + 3.0, dvl.z); camera.rotation.set(player.pitch, player.yaw, 0); }   // [NY] zoom: gjennom kanonsiktet
  else {
    camera.position.set(dvl.x - fx * back, dvl.y + spec.camUp - player.pitch * 3, dvl.z - fz * back);
    camera.rotation.set(player.pitch - (tank ? 0.18 : 0.14), player.yaw, 0);
  }
  if (dvEngine) dvEngine.set(Math.abs(dvl.spd) / spec.max);
  return true;
}

// ---------- Skyting ----------
const dvShells = [];
const dvShellMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, emissive: 0x402000 });
let dvShellSeq = 0;
const dvMissileMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, emissive: 0x202020 });
function dvAddShell(id, p, v, mine, kind) {
  kind = kind || 'dvshell';
  let m;
  if (kind === 'dvshell') m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), dvShellMat);
  else { m = new THREE.Mesh(new THREE.CylinderGeometry(kind === 'dvmissile' ? 0.14 : 0.09, kind === 'dvmissile' ? 0.14 : 0.09, kind === 'dvmissile' ? 2.2 : 1.2, 8), dvMissileMat); m.lookAt(p.clone().add(v)); m.rotateX(Math.PI / 2); }
  m.position.copy(p); m.raycast = () => {};
  dvGroup.add(m);
  dvShells.push({ id, p: p.clone(), v: v.clone(), m, mine, t: 0, kind, g: kind === 'dvshell' ? 5 : kind === 'dvrocket' ? 1 : 0 });
}
function dvTip(v) {                                     // munningen på stridsvognen (verden)
  const mesh = dvMeshes[v.id];
  if (!mesh) return new THREE.Vector3(dvl.x, dvl.y + 2.2, dvl.z);
  mesh.updateMatrixWorld(true);
  return mesh.userData.piv.localToWorld(mesh.userData.tip.clone());
}
function dvShoot() {                                    // kalles først i shoot(). true = ferdig
  if (myDv === null || !desertOn()) return false;
  const v = dvMine();
  if (v && dvJeepishC(v.kind) && myDvSeat === 'drive' && v.gunner && DV_SEATS_C) {   // [NY] skytteren har .50 cal – sjåføren kjører
    fireCooldown = 0.3; bannerMsg = 'Skytteren har maskingeværet (2 = bytt hvis ledig)'; bannerTime = 1.2; return true;
  }
  if (!v || v.kind !== 'tank' || myDvSeat === 'gun') return false;   // jeepen / skytteren / flyene: vanlig skudd med maskingeværet
  fireCooldown = 0.3;
  if (performance.now() < dvShellReady) return true;
  dvShellReady = performance.now() + 3000;
  const tip = dvTip(v);
  camera.updateMatrixWorld(true);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const hit = castleRay(camera.position, dir, 400);
  const aim = camera.position.clone().addScaledVector(dir, hit ? hit.dist : 300);
  const vel = aim.sub(tip).normalize().multiplyScalar(110);
  vel.y += 1.2;                                          // litt bue
  const id = myId + '_s' + (++dvShellSeq);
  dvAddShell(id, tip, vel, true);
  socket.emit('dvFire', { id, p: [+tip.x.toFixed(2), +tip.y.toFixed(2), +tip.z.toFixed(2)], v: [+vel.x.toFixed(1), +vel.y.toFixed(1), +vel.z.toFixed(1)] });
  if (typeof playCannon === 'function') playCannon(0.6);
  if (typeof shake !== 'undefined') shake = Math.max(shake, 0.6);
  flashTime = 0;
  return true;
}
socket.on('dvShell', d => {
  if (!desertOn()) return;
  const p = new THREE.Vector3(...d.p);
  dvAddShell(d.id, p, new THREE.Vector3(...d.v), false, d.k);
  if (typeof playCannon === 'function') playCannon(Math.max(0.05, 0.5 - p.distanceTo(camera.position) * 0.003));
});
socket.on('boom', d => { const i = dvShells.findIndex(s => s.id === d.id); if (i >= 0) { dvGroup.remove(dvShells[i].m); dvShells.splice(i, 1); } });
function dvShellHits(p) {
  if (p.y <= 0.05 + (typeof desertH === 'function' ? desertH(p.x, p.z) : 0)) return true;   // [NY] + bakkene
  if (dvCell(p.x, p.y, p.z)) return true;
  for (const v of dvInfo) if (v.alive && v.id !== myDv && dvInsideBox(v, p, 0.2)) return true;
  for (const id in others) { const o = others[id]; if (o.alive && o.team !== myTeam && !dvDriverIds.has(id) && Math.hypot(p.x - o.cur.x, p.y - o.cur.y - 0.9, p.z - o.cur.z) < 1) return true; }
  return false;
}
function updateDvShells(dt) {
  for (let i = dvShells.length - 1; i >= 0; i--) {
    const s = dvShells[i];
    s.t += dt;
    let hit = false;
    const steps = Math.max(1, Math.ceil(s.v.length() * dt / 0.5));
    for (let k = 0; k < steps && !hit; k++) {
      s.v.y -= s.g * dt / steps;
      s.p.addScaledVector(s.v, dt / steps);
      if (dvShellHits(s.p)) hit = true;
    }
    s.m.position.copy(s.p);
    if (s.kind !== 'dvshell' && typeof puffSmoke === 'function' && Math.random() < 0.7) puffSmoke(s.p);   // røykstripe bak missiler og raketter
    if ((hit || s.t > 4) && s.mine) {
      socket.emit('dvBoom', { id: s.id, p: [+s.p.x.toFixed(2), +Math.max(0.3, s.p.y).toFixed(2), +s.p.z.toFixed(2)] });
      dvGroup.remove(s.m); dvShells.splice(i, 1);
    } else if (!s.mine && (hit || s.t > 6)) { if (s.t > 6) { dvGroup.remove(s.m); dvShells.splice(i, 1); } }
  }
}
// Er punktet inni kjøretøyet? (boks som snur seg med kjøretøyet)
function dvInsideBox(v, p, pad) {
  const spec = DV_SPEC[v.kind], dx = p.x - v.x, dz = p.z - v.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) < spec.hw + pad && Math.abs(lz) < spec.hl + pad && p.y > v.y && p.y < v.y + (spec.h || (v.kind === 'tank' ? 2.4 : 2.0)) + pad;
}
// Treffer kula et fiendtlig kjøretøy? (kalles fra shoot())
// [FIKS] Kuler gikk gjennom egne stridsvogner/jeeper/fly (og kunne treffe fiender bak). false = gammel oppførsel.
const DV_FRIEND_BLOCKS = true;
function dvRayTest(o, d, maxT) {
  if (!desertOn()) return null;
  let best = null;
  dvInfo.forEach(v => {
    if (!v.alive || v.id === myDv || (v.team === myTeam && !DV_FRIEND_BLOCKS)) return;   // [FIKS] egne kjøretøy stopper også kulene
    const spec = DV_SPEC[v.kind], c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    const ox = o.x - v.x, oz = o.z - v.z;               // strålen inn i kjøretøyets egne akser
    const lo = new THREE.Vector3(ox * c - oz * s, o.y - v.y, ox * s + oz * c), ld = new THREE.Vector3(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
    const t = rayBox(lo, ld, -spec.hw, 0, -spec.hl, spec.hw, spec.h || (v.kind === 'tank' ? 2.4 : 2.0), spec.hl);
    if (t !== null && t < maxT && (!best || t < best.t)) best = { t, id: v.id, friend: v.team === myTeam };
  });
  return best;
}
// Raketter og granater smeller mot kjøretøy
function dvPointHit(p) {
  if (!desertOn()) return false;
  return dvInfo.some(v => v.alive && v.id !== myDv && dvInsideBox(v, p, 0.3));
}

// ---------- Inn / ut ----------
function dvNear() {
  if (!desertOn() || !alive || myDv !== null) return null;
  let best = null, bd = 5.5;
  dvInfo.forEach(v => {
    const botDrv = v.driver && others[v.driver] && others[v.driver].bot && !(v.gunner && others[v.gunner] && !others[v.gunner].bot);   // [NY] en robot kjører: du kan ta over
    if (!v.alive || v.team !== myTeam || (v.driver && !botDrv && (v.kind !== 'tank' || v.gunner))) return;   // [NY] stridsvogn med sjåfør: plass til skytter
    if (dvIsAir(v.kind) && v.y > 1) return;                                         // flyet er i lufta
    const d = Math.hypot(player.x - v.x, player.z - v.z) - (v.kind === 'jet' ? 3 : v.kind === 'heli' ? 2 : 0);
    if (d < bd) { bd = d; best = v; }
  });
  return best;
}
function dvAction() {
  if (!desertOn()) return false;
  if (myDv !== null) {
    if (typeof airLanded === 'function' && !airLanded()) { bannerMsg = 'Land først!'; bannerTime = 1.2; return true; }   // [NY] ingen fallskjerm
    socket.emit('dvOut'); return true;
  }
  const v = dvNear();
  if (v) { socket.emit('dvIn', { id: v.id }); return true; }
  return false;
}
addEventListener('keydown', e => { if (e.code === 'KeyE' && !(document.activeElement && document.activeElement.tagName === 'INPUT')) dvAction(); });
let dvBtn = null, dvSeatBtn = null;                  // [NY] dvSeatBtn: bytt sete på mobil
if (isTouch) {
  dvBtn = document.createElement('div');
  dvBtn.style.cssText = 'position:fixed;left:50%;top:84px;transform:translateX(-50%);padding:12px 22px;border-radius:30px;background:rgba(90,80,40,0.85);border:2px solid #fff;color:#fff;font:bold 17px Fredoka, sans-serif;z-index:6;display:none;user-select:none;';
  dvBtn.addEventListener('touchstart', e => { e.preventDefault(); dvAction(); }, { passive: false });
  document.body.appendChild(dvBtn);
}
const dvHud = document.createElement('div');
dvHud.style.cssText = 'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);padding:6px 14px;border-radius:10px;background:rgba(0,0,0,0.45);color:#fff;font:bold 15px Fredoka, sans-serif;z-index:5;display:none;pointer-events:none;';
document.body.appendChild(dvHud);

// ---------- Motorlyd ----------
let dvEngine = null;
function dvEngineStart(kind) {
  if (!audioCtx || dvEngine) return;
  // [NY] lyd per kjøretøy: grunntone, filter, styrke, hvor mye den stiger med farten
  const E = { tank: [38, 260, 0.07, 0.6], jeep: [70, 520, 0.05, 1.4], jet: [120, 1500, 0.06, 1.2], heli: [44, 420, 0.07, 0.4], boat: [95, 700, 0.05, 1.6] }[kind] || [70, 520, 0.05, 1.4];
  const o = audioCtx.createOscillator(), o2 = audioCtx.createOscillator(), lp = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = E[0]; o2.frequency.value = E[0] * 1.5;
  lp.type = 'lowpass'; lp.frequency.value = E[1];
  g.gain.value = 0.0001; g.gain.setTargetAtTime(E[2], audioCtx.currentTime, 0.3);
  let chop = null;
  if (kind === 'heli') {                                  // rotor-"dunk dunk"
    const out = audioCtx.createGain(); out.gain.value = 0.5; chop = audioCtx.createOscillator(); chop.type = 'square'; chop.frequency.value = 13;
    const cg = audioCtx.createGain(); cg.gain.value = 0.5; chop.connect(cg); cg.connect(out.gain); chop.start();
    o.connect(lp); o2.connect(lp); lp.connect(out); out.connect(g);
  } else { o.connect(lp); o2.connect(lp); lp.connect(g); }
  g.connect(audioCtx.destination); o.start(); o2.start();
  dvEngine = {
    set(k) { const t = audioCtx.currentTime; o.frequency.setTargetAtTime(E[0] * (1 + k * E[3]), t, 0.2); o2.frequency.setTargetAtTime(E[0] * 1.5 * (1 + k * E[3]), t, 0.2); lp.frequency.setTargetAtTime(E[1] + k * 600, t, 0.2); if (chop) chop.frequency.setTargetAtTime(13 + k * 4, t, 0.3); },
    stop() { const t = audioCtx.currentTime; g.gain.setTargetAtTime(0.0001, t, 0.15); try { o.stop(t + 0.6); o2.stop(t + 0.6); if (chop) chop.stop(t + 0.6); } catch (e) {} }
  };
}
function dvEngineStop() { if (dvEngine) { dvEngine.stop(); dvEngine = null; } }

// ---------- Hver ramme ----------
let dvWasOn = false;
function updateDesertVehicles(dt) {
  const on = desertOn();
  dvGroup.visible = on;
  if (!on) {
    if (dvWasOn) { for (const id in others) others[id].root.visible = true; for (const k in dvMeshes) { dvGroup.remove(dvMeshes[k]); delete dvMeshes[k]; } dvWasOn = false; }
    dvHud.style.display = 'none'; if (dvBtn) dvBtn.style.display = 'none'; if (dvSeatBtn) dvSeatBtn.style.display = 'none';
    return;
  }
  dvWasOn = true;
  updateDvShells(dt);
  // Kjøretøyene der alle ser dem (ditt eget følger deg direkte)
  dvInfo.forEach(v => {
    let m = dvMeshes[v.id];
    if (!m || m.userData.team !== v.team) {
      if (m) dvGroup.remove(m);
      m = dvMeshes[v.id] = v.kind === 'tank' ? buildDTank(v.team) : v.kind === 'jet' ? buildF16(v.team) : v.kind === 'heli' ? buildHeli(v.team) : v.kind === 'boat' ? buildBoat(v.team) : buildJeep(v.team);
      m.userData.team = v.team; m.userData.cur = { x: v.x, y: v.y, z: v.z, yaw: v.yaw, ty: v.ty, tp: v.tp };
      m.traverse(c => { c.raycast = () => {}; });
      dvGroup.add(m);
    }
    m.visible = v.alive;
    const c = m.userData.cur, mine = v.id === myDv;
    const T = mine ? dvl : v, k = mine ? 1 : Math.min(1, dt * 10);
    c.x += (T.x - c.x) * k; c.y += (T.y - c.y) * k; c.z += (T.z - c.z) * k;
    const turnTo = (a, b) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };
    c.yaw = turnTo(c.yaw, T.yaw); c.ty = turnTo(c.ty, T.ty); c.tp += (T.tp - c.tp) * k;
    m.position.set(c.x, c.y, c.z);
    m.rotation.y = c.yaw;
    if (dvIsAir(v.kind)) {                            // [NY] fly: nesa opp/ned (tp) og krenging (ty)
      m.userData.body.rotation.order = 'YXZ'; m.userData.body.rotation.set(c.tp, 0, c.ty);
      if (m.userData.rotor) { m.userData.rotor.rotation.y += dt * (v.driver ? 28 : 3); m.userData.tail.rotation.x += dt * (v.driver ? 40 : 4); }
      if (m.userData.flame) m.userData.flame.visible = !!v.driver;
      return;
    }
    if (m.userData.bob) {                             // [NY] båten gynger, nesa løfter seg i fart, skumspor bak
      const t = performance.now() / 1000, sp = Math.min(1, Math.hypot(T.x - (m.userData.px || T.x), T.z - (m.userData.pz || T.z)) / Math.max(0.001, dt) / 22);
      m.userData.px = T.x; m.userData.pz = T.z; m.userData.sp = (m.userData.sp || 0) + (sp - (m.userData.sp || 0)) * Math.min(1, dt * 3);
      const S = m.userData.sp;
      m.userData.bob.position.y = (m.userData.bobBase || 0) + Math.sin(t * 1.9 + v.id) * 0.07 + S * 0.15;
      if (m.userData.spray) { m.userData.spray.visible = S > 0.35; m.userData.spray.scale.setScalar(0.6 + S * 0.8 + Math.sin(t * 17) * 0.08); }
      m.userData.bob.rotation.x = Math.sin(t * 1.3 + v.id) * 0.03 + S * 0.12; m.userData.bob.rotation.z = Math.sin(t * 1.6 + v.id * 2) * 0.04;
      m.userData.wake.visible = S > 0.08; m.userData.wake.scale.set(1, 1, 0.3 + S * 1.2); m.userData.wake.material.opacity = 0.3 + S * 0.6;
    }
    m.userData.tur.rotation.y = c.ty - c.yaw;
    m.userData.piv.rotation.x = c.tp;
    if (dvJeepishC(v.kind) && v.gunner && DV_SEATS_C) {  // [NY] jeepens .50 cal følger skytteren
      const gy = mine && myDvSeat === 'gun' ? player.yaw : v.gy, gp = mine && myDvSeat === 'gun' ? player.pitch : v.gp;
      m.userData.tur.rotation.y = gy - c.yaw; m.userData.piv.rotation.x = Math.max(-0.35, Math.min(0.7, gp || 0));
    }
    if (m.userData.mg) {                              // maskingeværet på taket følger skytteren
      const gy = mine && myDvSeat === 'gun' ? player.yaw : v.gy, gp = mine && myDvSeat === 'gun' ? player.pitch : v.gp;
      m.userData.mg.rotation.y = (v.gunner ? gy : c.ty) - c.ty; m.userData.mgp.rotation.x = v.gunner ? Math.max(-0.35, Math.min(0.7, gp)) : 0;
    }
  });
  // Sjåførene sitter inne (figuren skjules)
  for (const id in others) others[id].root.visible = !dvDriverIds.has(id);
  // Tekst og knapp
  let txt = '', btn = '';
  const v = dvMine();
  if (v) {
    const rel = Math.max(0, (dvShellReady - performance.now()) / 1000);
    if (myDvSeat === 'gun') txt = (dvJeepishC(v.kind) ? (v.kind === 'boat' ? '&#128676; SKYTTER ' : '&#128665; SKYTTER ') : '&#128737;&#65039; SKYTTER ') + v.hp + '% &nbsp; ' + (dvJeepishC(v.kind) ? '.50 ' + jeepW.mag : 'MG ' + tankMgW.mag) + (isTouch ? '' : ' &nbsp; E = gå ut' + (DV_SEATS_C ? ' &nbsp; 1 = sjåfør' : ''));
    else if (dvIsAir(v.kind)) txt = (v.kind === 'jet' ? '&#9992;&#65039; F-16 ' : '&#128641; HELIKOPTER ') + v.hp + '% &nbsp; ' + Math.round(dvl.spd * 3.6) + ' km/t &nbsp; høyde ' + Math.round(dvl.y) + ' m &nbsp; ' +
      (v.kind === 'jet' ? '&#128640; missiler ' : '&#128640; raketter ') + (v.ammo || 0) + ' (G)' + (isTouch ? '' : ' &nbsp; E = gå ut (på bakken)');
    else txt = (v.kind === 'tank' ? '&#128737;&#65039; STRIDSVOGN ' : v.kind === 'boat' ? '&#128676; BÅT ' : '&#128665; JEEP ') + v.hp + '% &nbsp; ' +
      (v.kind === 'tank' ? (rel > 0 ? '<span style="color:#ffb000">lader ' + rel.toFixed(1) + '</span>' : '<span style="color:#7dff7d">KANON KLAR</span>') : (JEEP_50C ? '.50 ' : 'MG ') + jeepW.mag) +
      (isTouch ? '' : ' &nbsp; E = gå ut' + (DV_SEATS_C ? ' &nbsp; 2 = skytter' : ''));
    btn = 'GÅ UT';
  } else {
    const n = dvNear();
    if (n) { txt = (isTouch ? 'Trykk KJØR' : 'Trykk <b>E</b>') + (n.driver && others[n.driver] && others[n.driver].bot ? ' for å ta over fra roboten 🤖' : n.driver ? ' for å skyte maskingeværet på stridsvognen &#128737;&#65039;' : n.kind === 'jet' ? ' for å fly F-16 &#9992;&#65039;' : n.kind === 'heli' ? ' for å fly helikopteret &#128641;' : ' for å kjøre ' + (n.kind === 'tank' ? 'stridsvognen &#128737;&#65039;' : n.kind === 'boat' ? 'båten &#128676;' : 'jeepen &#128665;')); btn = n.driver ? 'SKYTTER' : dvIsAir(n.kind) ? 'FLY' : 'KJØR'; }
  }
  dvHud.style.display = txt ? 'block' : 'none';
  dvHud.innerHTML = txt;
  if (dvBtn) { dvBtn.style.display = btn ? 'block' : 'none'; dvBtn.textContent = btn; }
  // [NY] GÅ UT øverst i venstre hjørne (midten av skjermen blir fri). KJØR/FLY/SKYTTER (gå inn) står fortsatt i midten.
  if (dvBtn && DV_EXIT_CORNER) {
    const corner = myDv !== null;
    dvBtn.style.left = corner ? '12px' : '50%'; dvBtn.style.top = corner ? '12px' : '84px';
    dvBtn.style.transform = corner ? 'none' : 'translateX(-50%)';
    dvBtn.style.padding = corner ? '9px 16px' : '12px 22px'; dvBtn.style.fontSize = corner ? '15px' : '17px';
  }
  // [NY] mobil: knapp for å bytte sete (sjåfør <-> skytter) i stridsvogn og jeep, ved siden av GÅ UT
  if (isTouch && DV_SEATS_C) {
    if (!dvSeatBtn) {
      dvSeatBtn = document.createElement('div');
      dvSeatBtn.style.cssText = 'position:fixed;left:' + (DV_EXIT_CORNER ? '12px' : 'calc(50% + 92px)') + ';top:' + (DV_EXIT_CORNER ? '60px' : '84px') + ';padding:' + (DV_EXIT_CORNER ? '9px 14px' : '12px 18px') + ';border-radius:30px;background:rgba(40,70,110,0.85);border:2px solid #fff;color:#fff;font:bold 17px Fredoka, sans-serif;z-index:6;display:none;user-select:none;';
      dvSeatBtn.addEventListener('touchstart', e => {
        e.preventDefault();
        const mv = dvMine(); if (!mv) return;
        const want = myDvSeat === 'gun' ? 'drive' : 'gun';
        if ((want === 'drive' && mv.driver) || (want === 'gun' && mv.gunner)) { bannerMsg = 'Setet er opptatt'; bannerTime = 1; return; }
        socket.emit('dvSeat', { seat: want });
      }, { passive: false });
      document.body.appendChild(dvSeatBtn);
    }
    const mv = myDv !== null ? dvMine() : null, show = mv && (mv.kind === 'tank' || dvJeepishC(mv.kind));
    dvSeatBtn.style.display = show ? 'block' : 'none';
    if (show) dvSeatBtn.textContent = myDvSeat === 'gun' ? '🚗 SJÅFØR' : '🎯 SKYTTER';
  }
}

// ===================================================================
//  [NY] MOBIL: færre knapper i kjøretøy. Stridsvogn/jeep: bare SKYT og LADE (+ GÅ UT/SKYTTER).
//  Jetfly: GRANAT = MISSIL. Helikopter: HOPP = OPP (hold), DUKK = NED (hold), GRANAT = RAKETT.
//  Innstillinger-tannhjulet skjules også. ANGRE: DV_TOUCH_CLEAN = false.
// ===================================================================
const DV_TOUCH_CLEAN = true;
let dvTouchWas = null, heliDownHeld = false, dvTouchPosWas = null, dvTouchHome = null;
function dvTouchButtons() {
  const b = window.__mobBtns;
  if (!DV_TOUCH_CLEAN || !isTouch || !b || !desertOn()) return;
  const v = myDv !== null ? dvMine() : null, k = v ? v.kind + ':' + myDvSeat : '';
  if (!v && dvTouchWas === '') return;              // til fots og allerede tilbakestilt: la resten av spillet styre
  dvTouchWas = k;
  // [NY] i kjøretøy: knappene samlet helt ute til høyre (mer av skjermen fri). Til fots: tilbake der de var.
  if (k !== dvTouchPosWas) {
    dvTouchPosWas = k;
    const P4 = ['left', 'top', 'right', 'bottom', 'transform'];
    if (!dvTouchHome) { dvTouchHome = {}; for (const n in b) if (b[n]) dvTouchHome[n] = P4.map(q => b[n].style[q]); }
    for (const n in dvTouchHome) P4.forEach((q, i) => { b[n].style[q] = dvTouchHome[n][i]; });
    const put = (n, r, bt) => { if (b[n]) { b[n].style.left = ''; b[n].style.top = ''; b[n].style.transform = ''; b[n].style.right = r + 'px'; b[n].style.bottom = bt + 'px'; } };
    if (typeof killfeed !== 'undefined') killfeed.style.marginTop = v && DV_EXIT_CORNER ? (v.kind === 'tank' || dvJeepishC(v.kind) ? '96px' : '50px') : '';   // [NY] drapslista under GÅ UT
    if (v && DV_EXIT_CORNER) {
      put('fireBtn', 16, 36);
      if (v.kind === 'heli') { put('jumpBtn', 124, 140); put('crouchBtn', 132, 50); put('nadeBtn', 32, 150); put('reloadBtn', 32, 230); }
      else { put('reloadBtn', 32, 150); put('nadeBtn', 32, 228); put('scopeBtn', 32, 228); }
    }
  }
  const show = (el, on, label) => { if (!el) return; el.style.visibility = on ? '' : 'hidden'; if (label !== undefined) el.textContent = label; };
  const heli = v && v.kind === 'heli', jet = v && v.kind === 'jet';
  show(b.swapBtn, !v); show(b.slideBtn, !v); show(b.scopeBtn, !v || (v.kind === 'tank' && myDvSeat === 'drive'));
  show(b.jumpBtn, !v || heli, heli ? 'OPP' : 'HOPP');
  show(b.crouchBtn, !v || heli, heli ? 'NED' : 'DUKK');
  show(b.nadeBtn, !v || heli || jet || (dvJeepishC(v.kind) && myDvSeat === 'gun'), heli ? 'RAKETT' : jet ? 'MISSIL' : 'GRANAT');   // jeep-skytteren kan kaste granat
  if (typeof setBtn !== 'undefined') setBtn.style.visibility = v ? 'hidden' : '';
  if (v && typeof touchCrouch !== 'undefined' && touchCrouch) { touchCrouch = false; b.crouchBtn.style.background = 'rgba(255,255,255,0.3)'; }
}
// NED i helikopteret: hold DUKK-knappen (den er av/på til fots, men holdes inne i helikopteret)
if (DV_TOUCH_CLEAN) setTimeout(() => {
  const b = window.__mobBtns; if (!b || !b.crouchBtn) return;
  b.crouchBtn.addEventListener('touchstart', () => { const v = myDv !== null ? dvMine() : null; if (v && v.kind === 'heli') { heliDownHeld = true; setTimeout(() => { if (typeof touchCrouch !== 'undefined') touchCrouch = false; }, 0); } });
  b.crouchBtn.addEventListener('touchend', () => { heliDownHeld = false; });
}, 0);
// [NY] Granat i kjøretøy: bare jeep-skytteren (står bak på jeepen og kan kaste). Fly/helikopter bruker G til missil/rakett.
function dvNadeBlocked() {
  if (!DV_TOUCH_CLEAN || myDv === null) return false;
  const v = dvMine(); if (!v) return false;
  return !(dvJeepishC(v.kind) && myDvSeat === 'gun');
}
// [NY] Kjøretøyets liv-boks flyttes dit livet ditt står (nede til venstre) – kjøretøyet ER livet ditt til du går ut
const DV_HUD_AS_HEALTH = true;
let dvHudMoved = false;
function dvHudPlace() {
  if (!DV_HUD_AS_HEALTH) return;
  const inV = myDv !== null && dvHud.style.display !== 'none';
  if (inV) { healthEl.style.visibility = 'hidden'; const h0 = document.getElementById('hpbar'); if (h0) h0.style.visibility = 'hidden'; }   // hver frame (space.js setter den også)
  if (inV === dvHudMoved) return;
  dvHudMoved = inV;
  const hb = document.getElementById('hpbar');
  if (inV) {
    dvHud.style.left = '20px'; dvHud.style.bottom = '18px'; dvHud.style.transform = 'none';
    dvHud.style.fontSize = '17px'; dvHud.style.padding = '9px 16px'; dvHud.style.borderRadius = '14px';
    healthEl.style.visibility = 'hidden'; if (hb) hb.style.visibility = 'hidden';
  } else {
    dvHud.style.left = '50%'; dvHud.style.bottom = '118px'; dvHud.style.transform = 'translateX(-50%)';
    dvHud.style.fontSize = '15px'; dvHud.style.padding = '6px 14px'; dvHud.style.borderRadius = '10px';
    healthEl.style.visibility = ''; if (hb) hb.style.visibility = '';
  }
}
// kjøres til slutt i hver frame (etter game.js og space.js, som også setter knappene)
if (typeof renderFrame === 'function') {
  const renderFrameOld = renderFrame;
  renderFrame = function () { const r = renderFrameOld.apply(this, arguments); try { dvTouchButtons(); } catch (e) {} try { dvHudPlace(); } catch (e) {} return r; };
}
