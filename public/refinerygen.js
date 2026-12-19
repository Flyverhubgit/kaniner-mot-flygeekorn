// ===================================================================
//  [NY] OLJERAFFINERIET 🏭🛢️ – kartet (deles av server og nettleser, brukes av desertmap.js)
//  1000 x 1000 m ørkenkyst. Basene som i ørkenen (flyttet ut til z ±440). Havet i øst (x > 410).
//  Fem erobringspunkter (punkt-speilet, likt for begge lag):
//   A tankanlegget (-160, 240)   B oljefeltet (-330, 0)   C raffineriet (0, 0)   D havna (330, 0)   E jernbanen (160, -240)
//  Runde ting (tanker, tårn, rør, kuler, pumper) er usynlige klosser (kollisjon) + runde former tegnet av klienten (PROPS).
// ===================================================================
(function (root) {
  function refinery(H, C) {
    const { set, get, box, rnd, ri, house, nest, container, palm, ruin, damage, clutter, freeArea, setSeed } = H;
    const { T, CQ, PROPS, hills, NY, SEA_X } = C;
    setSeed(91);
    if (H.riverGuard) H.riverGuard(true);                         // [NY] ingenting bygges ute i elva
    const top = NY - 1;
    // --- hjelpere ---
    function cyl(cx, cz, r, y0, y1, t, hollow) {                 // stående sylinder av klosser
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > r) continue;
        if (hollow && d < r - 1.2) { box(x, x, y1, y1, z, z, t); continue; }   // hul: bare vegg + tak
        box(x, x, Math.max(0, y0), Math.min(top, y1), z, z, t);
      }
    }
    function ball(cx, cy, cz, r, t) {                             // kule
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(top, Math.ceil(cy + r)); y++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++)
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz) <= r) set(x, y, z, t);
    }
    function pipeX(x0, x1, y, z, r) { box(x0, x1, y, y, z, z, T.PIPE); PROPS.push({ k: 'pipe', x0, z0: z + 0.5, x1: x1 + 1, z1: z + 0.5, y: y + 0.5, r: r || 0.45 }); }
    function pipeZ(z0, z1, y, x, r) { box(x, x, y, y, z0, z1, T.PIPE); PROPS.push({ k: 'pipe', x0: x + 0.5, z0, x1: x + 0.5, z1: z1 + 1, y: y + 0.5, r: r || 0.45 }); }
    function tank(cx, cz, r, h, c, y0, burn) {                    // [NY] y0: tank oppå bein (vanntårn), burn: brenner på toppen
      y0 = y0 || 0; cyl(cx, cz, r, y0, y0 + h - 1, T.TANKW, true); PROPS.push({ k: 'tank', x: cx, z: cz, r, h, y0, burn: !!burn, c: c || 0xe4e2da });
    }
    function tower(cx, cz, r, h, burn) { cyl(cx, cz, r, 0, h - 1, T.TANKW); PROPS.push({ k: 'tower', x: cx, z: cz, r, h, burn: !!burn }); }
    function sphere(cx, cz, r) {                                  // gasskule på bein
      const cy = r + 3; ball(cx, cy, cz, r, T.TANKW); PROPS.push({ k: 'sphere', x: cx, y: cy, z: cz, r });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(Math.round(cx + a * r * 0.6), Math.round(cx + a * r * 0.6), 0, cy, Math.round(cz + b * r * 0.6), Math.round(cz + b * r * 0.6), T.STEEL));
    }
    function hcyl(cx, cy, cz, r, len, ax, c) {                    // liggende sylinder (vogner, varmevekslere)
      const L = len / 2;
      for (let s = -L; s < L; s++) for (let a = -Math.ceil(r); a <= Math.ceil(r); a++) for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        if (Math.hypot(a + 0.5, y + 0.5 - cy) > r) continue;
        if (ax === 'x') set(Math.floor(cx + s), y, Math.floor(cz + a), T.TANKW); else set(Math.floor(cx + a), y, Math.floor(cz + s), T.TANKW);
      }
      PROPS.push({ k: 'hcyl', x: cx, y: cy, z: cz, r, len, ax, c: c || 0xd0ccc0 });
    }
    function stair(x, z, y0, y1, dx, dz) { for (let k = 0; k <= y1 - y0; k++) set(x + dx * k, y0 + k, z + dz * k, T.GRATE); }   // trapp: ett trinn opp per meter
    function road(x0, z0, x1, z1, w) { PROPS.push({ k: 'road', x0, z0, x1, z1, w: w || 10 }); }
    function fence(x0, x1, z0, z1, gaps) {                       // lav betongmur rundt et anlegg, med åpninger
      const gap = (x, z) => (gaps || []).some(([gx, gz, gr]) => Math.hypot(x - gx, z - gz) < gr);
      for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if (!gap(x, z)) box(x, x, 0, 1, z, z, T.CONC);
      for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) if (!gap(x, z)) box(x, x, 0, 1, z, z, T.CONC);
    }
    const P = (x, z) => [x, z, -1 - x, -1 - z];                    // punkt-speiling (rettferdig for begge lag)

    // ---------- C: RAFFINERIET (midten) ----------
    CQ.push({ id: 'C', x: 0, z: 0, r: 20, name: 'Raffineriet' });
    fence(-112, 111, -86, 85, [[0, -86, 8], [0, 85, 8], [-112, 0, 8], [111, 0, 8]]);
    [[-48, -24], [-48, 24], [-26, -24], [-26, 24]].forEach(([x, z], i) => {   // destillasjonstårn med plattformer og trapper
      tower(x, z, 3.6, 24 - (i % 2) * 3);
      for (const py of [8, 16]) for (let a = 0; a < 48; a++) { const t = a / 48 * Math.PI * 2; set(Math.floor(x + Math.cos(t) * 4.8), py, Math.floor(z + Math.sin(t) * 4.8), T.GRATE); set(Math.floor(x + Math.cos(t) * 5.6), py, Math.floor(z + Math.sin(t) * 5.6), T.GRATE); }
    });
    stair(-37, -15, 0, 8, 0, -1); stair(-37, 15, 0, 8, 0, 1);   // trapper opp til plattformene
    box(-52, -22, 8, 8, -30, -29, T.GRATE); box(-52, -22, 8, 8, 29, 30, T.GRATE);
    box(-38, -36, 9, 16, -24, -24, T.STEEL); stair(-37, -23, 8, 16, 0, 1);
    // rørbro øst-vest gjennom hele anlegget + to på tvers
    for (let x = -104; x <= 104; x += 8) { box(x, x, 0, 6, -3, -3, T.STEEL); box(x, x, 0, 6, 3, 3, T.STEEL); box(x, x, 6, 6, -3, 3, T.STEEL); }
    [-2, 0, 2].forEach(z => pipeX(-104, 104, 7, z, 0.5));
    [20, 64].forEach(x => { for (let z = -80; z <= 80; z += 8) { if (Math.abs(z) < 5) continue; box(x - 2, x - 2, 0, 5, z, z, T.STEEL); box(x + 2, x + 2, 0, 5, z, z, T.STEEL); box(x - 2, x + 2, 5, 5, z, z, T.STEEL); } [-1, 1].forEach(dx => pipeZ(-80, 80, 6, x + dx, 0.4)); });
    sphere(60, -52, 7); sphere(82, -52, 7); sphere(-71, 52, 7);   // gasskuler
    [[38, 30], [44, 46], [-80, -40], [-64, -60], [90, 30]].forEach(([x, z], i) => tank(x, z, 2.5 + (i % 2), 8 + (i % 3) * 2, 0xc8c4b8));   // små prosesstanker
    hcyl(-80, 2, 20, 1.4, 10, 'x'); hcyl(-80, 2, 26, 1.4, 10, 'x'); hcyl(80, 2, -20, 1.4, 10, 'x'); hcyl(80, 2, -26, 1.4, 10, 'x');   // varmevekslere
    [[95, 70], [-96, -71]].forEach(([x, z]) => { cyl(x, z, 1.2, 0, top - 1, T.TANKW); PROPS.push({ k: 'flare', x, z, h: top }); });   // fakler (gassflammer)
    house(-96, 50, 14, 10, 2, 'E', T.WHITE); house(82, -60, 14, 10, 2, 'W', T.WHITE);   // kontrollrom
    house(-20, 58, 18, 12, 1, 'S', T.CONC); house(2, -70, 18, 12, 1, 'N', T.CONC);       // verksteder
    [[-6, 40], [6, -41], [40, 74], [-41, -75]].forEach(([x, z]) => nest(x, z, z > 0 ? 'N' : 'S'));
    for (let k = 0; k < 16; k++) { const x = ri(-100, 100), z = ri(-78, 78); if (freeArea(x, x + 1, z, z + 1, 2)) { box(x, x + 1, 0, 0, z, z + 1, T.BARREL); if (rnd() < 0.5) set(x, 1, z, T.BARREL); } }   // oljefat (eksploderer)

    // ---------- A: TANKANLEGGET (nordvest)  og  E: JERNBANEN (sørøst) ----------
    CQ.push({ id: 'A', x: -160, z: 238, r: 22, name: 'Tankanlegget' });
    [[-195, 215], [-160, 215], [-125, 215], [-195, 262], [-160, 262], [-125, 262]].forEach(([x, z], i) => {
      tank(x, z, 11, 11 + (i % 2) * 2, i % 3 === 0 ? 0xe8e6de : 0xd6d4cc);
      const R = 14;                                               // voll rundt tanken (dekning), med åpning
      for (let a = 0; a < 90; a++) { const t = a / 90 * Math.PI * 2; if (Math.abs(Math.sin(t)) > 0.97) continue; set(Math.floor(x + Math.cos(t) * R), 0, Math.floor(z + Math.sin(t) * R), T.CONC); set(Math.floor(x + Math.cos(t) * R), 1, Math.floor(z + Math.sin(t) * R), T.CONC); }
    });
    for (let k = 0; k <= 11; k++) set(-172, k, 215 - 11 + k, T.GRATE);   // trapp opp på en tank
    for (let k = 0; k <= 13; k++) set(-114, k, 262 + 11 - k, T.GRATE);
    pipeX(-200, -120, 1, 238, 0.5); pipeX(-200, -120, 1, 241, 0.5);
    house(-232, 236, 10, 8, 1, 'E', T.CONC); nest(-160, 238, 'N');
    CQ.push({ id: 'E', x: 160, z: -238, r: 22, name: 'Jernbanen' });
    [-212, -226, -240, -254].forEach((z, i) => {                  // fire spor med tankvogner
      PROPS.push({ k: 'rail', x0: 60, x1: 260, z: z + 0.5 });
      for (let w = 0; w < 6; w++) { if ((w + i) % 4 === 3) continue; const x = 85 + w * 26 + (i % 2) * 8; box(x - 6, x + 6, 0, 1, z - 1, z + 1, T.STEEL); hcyl(x, 3.3, z + 0.5, 1.6, 11, 'x', i % 2 ? 0x2a2c30 : 0xd8d4c8); }
    });
    for (let x = 120; x <= 200; x += 16) { box(x, x, 0, 6, -260, -260, T.STEEL); box(x, x, 0, 6, -206, -206, T.STEEL); }   // lastebru over sporene
    box(118, 202, 6, 6, -234, -232, T.GRATE); for (let k = 0; k <= 5; k++) box(112 + k, 112 + k, k, k, -234, -232, T.GRATE);   // gangbru med trapp opp
    for (let x = 70; x <= 110; x += 8) for (const z of [-276, -268]) box(x, x, 0, 6, z, z, T.STEEL);   // stasjonshall (tak på søyler)
    box(68, 112, 7, 7, -278, -266, T.CONC);
    container(220, -205, T.BOX_B, true); container(228, -280, T.BOX_O, true); house(236, -246, 10, 8, 2, 'W', T.WHITE); nest(160, -238, 'S');

    // ---------- B: OLJEFELTET (vest)  og  D: HAVNA (øst) ----------
    CQ.push({ id: 'B', x: -330, z: 0, r: 22, name: 'Oljefeltet' });
    for (let k = 0; k < 12; k++) {                                // pumper ("nikkesel")
      const x = -400 + (k % 4) * 42 + ri(-6, 6), z = -75 + Math.floor(k / 4) * 70 + ri(-8, 8);
      box(x - 2, x + 2, 0, 0, z - 1, z + 1, T.CONC); box(x, x, 1, 3, z, z, T.STEEL);
      PROPS.push({ k: 'pump', x: x + 0.5, z: z + 0.5, yaw: (k * 1.7) % 3.14 });
    }
    [[-360, -38], [-300, 40]].forEach(([x, z]) => {               // boretårn (gitter) med plattform
      for (let y = 0; y < 20; y++) for (const [a, b] of [[0, 0], [4, 0], [0, 4], [4, 4]]) set(x + a, y, z + b, T.STEEL);
      for (let y = 4; y < 20; y += 5) { box(x, x + 4, y, y, z, z, T.STEEL); box(x, x + 4, y, y, z + 4, z + 4, T.STEEL); box(x, x, y, y, z, z + 4, T.STEEL); box(x + 4, x + 4, y, y, z, z + 4, T.STEEL); }
      box(x - 1, x + 5, 18, 18, z - 1, z + 5, T.GRATE); stair(x - 2, z - 14, 0, 17, 0, 1);   // trapp opp til plattformen
    });
    tank(-340, 20, 5, 7, 0x9a8a6a); tank(-326, 20, 5, 7, 0x9a8a6a); house(-360, -8, 10, 8, 1, 'E', T.CONC);
    pipeX(-310, -115, 0, 4, 0.5);                                 // rørledning til raffineriet
    CQ.push({ id: 'D', x: 330, z: 0, r: 22, name: 'Havna' });
    box(380, SEA_X - 1, 0, 1, -112, 111, T.CONC);                 // kaia (2 m høy)
    for (let z = -100; z <= 100; z += 25) box(379, 379, 0, 0, z - 1, z + 1, T.CONC);   // trinn opp på kaia
    // tankskipet ved kaia
    const sx0 = SEA_X + 4, sx1 = SEA_X + 30, sz0 = -82, sz1 = 82;
    for (let x = sx0; x <= sx1; x++) for (let z = sz0; z <= sz1; z++) {
      const bow = z > sz1 - 14 ? (z - (sz1 - 14)) / 14 : 0, w = (sx1 - sx0) / 2 * (1 - bow * bow * 0.8), cx = (sx0 + sx1) / 2;
      if (Math.abs(x - cx) > w) continue;
      const edge = Math.abs(x - cx) > w - 1.2 || z === sz0 || z >= sz1 - 1;
      box(x, x, 0, edge ? 9 : 0, z, z, T.HULL); set(x, 9, z, edge ? T.HULL : T.DECK);
    }
    box(sx0 + 3, sx1 - 3, 10, 22, sz0 + 2, sz0 + 14, T.WHITE); box(sx0 + 4, sx1 - 4, 10, 21, sz0 + 3, sz0 + 13, 0);   // brua (hvit, hul, dør mot dekket)
    const mx = Math.floor((sx0 + sx1) / 2); box(mx - 1, mx + 1, 10, 12, sz0 + 14, sz0 + 14, 0);
    for (let k = 0; k <= 12; k++) set(sx0 + 3, 10 + k, sz0 + 27 - k, T.GRATE);   // trapp opp på taket av brua (snikskyttere)
    box(sx0 + 2, sx1 - 2, 9, 9, sz0 + 2, sz0 + 14, T.DECK);
    pipeZ(sz0 + 20, sz1 - 18, 10, Math.floor((sx0 + sx1) / 2) - 2, 0.5); pipeZ(sz0 + 20, sz1 - 18, 10, Math.floor((sx0 + sx1) / 2) + 2, 0.5);
    for (let k = 0; k <= 7; k++) box(SEA_X - 3, SEA_X - 1, 2 + k, 2 + k, -20 + k, -20 + k, T.GRATE);   // landgang: trapp langs kaia ...
    box(SEA_X - 3, sx0, 9, 9, -13, -11, T.GRATE);                                                          // ... og bro over til dekket
    [[392, -40], [392, 40]].forEach(([x, z]) => {                 // kraner
      for (const [a, b] of [[0, 0], [8, 0], [0, 8], [8, 8]]) box(x + a - 4, x + a - 4, 2, 16, z + b - 4, z + b - 4, T.STEEL);
      box(x - 4, x + 4, 17, 17, z - 4, z + 4, T.STEEL); box(x - 2, sx1, 18, 18, z - 1, z + 1, T.STEEL);
    });
    house(290, -70, 34, 18, 2, 'E', T.CONC); house(290, 52, 34, 18, 2, 'E', T.CONC);   // lagerhaller
    for (let k = 0; k < 14; k++) container(330 + (k % 4) * 9, -30 + Math.floor(k / 4) * 16 + (k > 7 ? 20 : 0), k % 2 ? T.BOX_O : T.BOX_B, true);
    tank(352, 90, 6, 9, 0xc8c4b8); tank(352, -92, 6, 9, 0xc8c4b8);
    [[372, 116], [372, -118], [300, 110], [300, -112]].forEach(([x, z]) => palm(x, z, 7));
    nest(330, 0, 'W');

    // ---------- [NY] MER LIV: veier, containere, vrak, brann, kraner, rørbroer, vanntårn og siloer ----------
    const both = (x, z, fn) => { const [ax, az, bx, bz] = P(x, z); fn(ax, az, 1); fn(bx, bz, -1); };   // likt for begge lag (s = 1 / -1)
    const roadM = (x0, z0, x1, z1, w) => { road(x0, z0, x1, z1, w); road(-x0, -z0, -x1, -z1, w); };
    road(-125, -100, 125, -100, 8); road(125, -100, 125, 100, 8); road(125, 100, -125, 100, 8); road(-125, 100, -125, -100, 8);   // ringvei rundt raffineriet
    road(370, -320, 370, 320, 9);                                 // kystveien langs havna
    roadM(-330, 0, -330, 200, 8); roadM(160, -238, 370, -238, 8); roadM(0, 330, -230, 330, 8); roadM(125, 100, 330, 60, 8);

    // brennende gasstårn i raffineriet (svart og rustent, flammer og røyk på toppen) + rot rundt
    tower(100, -30, 3.4, 18, true);
    for (let k = 0; k < 10; k++) { const a = k * 0.7, x = Math.floor(100 + Math.cos(a) * 7), z = Math.floor(-30 + Math.sin(a) * 7); if (!get(x, 0, z)) set(x, 0, z, k % 2 ? T.WRECK : T.RUIN); }
    tank(-195, 262, 11, 13, 0x3a3430, 0, true);                   // én av tankene i tankanlegget brenner (erstatter den hvite)
    PROPS.splice(PROPS.findIndex(p => p.k === 'tank' && p.x === -195 && p.z === 262 && !p.burn), 1);
    // oljebranner på bakken (svart flekk, flammer, røyksøyle)
    [[-380, 30, 6], [-150, 180, 5], [-60, 130, 4], [250, 140, 5], [60, -150, 4]].forEach(([x, z, r]) => both(x, z, (px, pz) => PROPS.push({ k: 'fire', x: px + 0.5, z: pz + 0.5, r })));

    // kraner: byggekran i raffineriet og ved jernbanen (høy mast + arm), portalkran over sporene
    function towerCrane(x, z, dir) {
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) box(x + a, x + a, 0, 23, z + b, z + b, T.STEEL);
      for (let y = 3; y < 23; y += 4) box(x - 1, x + 2, y, y, z - 1, z + 2, T.GRATE);   // ringer rundt masten
      box(x - 1, x + 2, 23, 23, z - 1, z + 2, T.STEEL);
      if (dir === 'x') { box(x - 10, x + 30, 24, 24, z, z + 1, T.STEEL); box(x - 10, x - 7, 21, 23, z, z + 1, T.CONC); box(x + 18, x + 18, 14, 23, z, z, T.STEEL); }
      else { box(x, x + 1, 24, 24, z - 10, z + 30, T.STEEL); box(x, x + 1, 21, 23, z - 10, z - 7, T.CONC); box(x, x, 14, 23, z + 18, z + 18, T.STEEL); }
      box(x - 1, x + 2, 25, 26, z - 1, z + 2, T.WHITE);              // førerhuset
      PROPS.push({ k: 'crane', x, z, dir });                       // [NY] kan velte (server REF_BIG)
    }
    towerCrane(34, -60, 'x'); towerCrane(-36, 60, 'z'); towerCrane(140, -292, 'x'); towerCrane(-141, 291, 'x');
    for (const x of [228, 244]) { box(x, x, 0, 12, -264, -264, T.STEEL); box(x, x, 0, 12, -204, -204, T.STEEL); box(x, x, 13, 13, -264, -204, T.STEEL); }   // portalkran over sporene
    box(228, 244, 14, 14, -236, -232, T.STEEL);

    // rørbroer over veiene (gangbru på toppen, trapp i begge ender – fin for snikskyttere)
    function pipeBridgeX(xa, xb, z) {                             // bru langs x over en nord-sør-vei
      for (const x of [xa, xa + 10, xb - 10, xb]) for (const dz of [0, 3]) box(x, x, 0, 7, z + dz, z + dz, T.STEEL);
      box(xa, xb, 8, 8, z, z + 3, T.GRATE); pipeX(xa, xb, 9, z + 1, 0.5); pipeX(xa, xb, 9, z + 3, 0.5);
      for (let k = 0; k <= 7; k++) { box(xa - 8 + k, xa - 8 + k, k + 1, k + 1, z, z + 1, T.GRATE); box(xb + 8 - k, xb + 8 - k, k + 1, k + 1, z, z + 1, T.GRATE); }
    }
    function pipeBridgeZ(za, zb, x) {
      for (const z of [za, za + 10, zb - 10, zb]) for (const dx of [0, 3]) box(x + dx, x + dx, 0, 7, z, z, T.STEEL);
      box(x, x + 3, 8, 8, za, zb, T.GRATE); pipeZ(za, zb, 9, x + 1, 0.5); pipeZ(za, zb, 9, x + 3, 0.5);
      for (let k = 0; k <= 7; k++) { box(x, x + 1, k + 1, k + 1, za - 8 + k, za - 8 + k, T.GRATE); box(x, x + 1, k + 1, k + 1, zb + 8 - k, zb + 8 - k, T.GRATE); }
    }
    pipeBridgeX(-22, 22, 160); pipeBridgeX(-23, 21, -164); pipeBridgeZ(-22, 22, 220); pipeBridgeZ(-23, 21, -224);

    // vanntårn (høyt utsiktspunkt, trapp opp) og siloer (trapp opp, bru mellom toppene)
    function waterTowerR(x, z) {
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) box(x + a, x + a, 0, 15, z + b, z + b, T.STEEL);
      box(x - 4, x + 4, 16, 16, z - 4, z + 4, T.GRATE);
      tank(x + 0.5, z + 0.5, 3.6, 6, 0x9aa4aa, 17);
      for (let k = 0; k <= 15; k++) box(x + 20 - k, x + 20 - k, k + 1, k + 1, z - 1, z, T.GRATE);   // trapp opp til plattformen
    }
    both(-60, 175, (x, z) => waterTowerR(x, z)); both(262, 118, (x, z) => waterTowerR(x, z));
    function silos(x, z) {
      for (let i = 0; i < 3; i++) tank(x + i * 10 + 0.5, z + 0.5, 4, 20, 0xc4c0b6);
      box(x + 3, x + 18, 19, 19, z, z + 1, T.GRATE);                 // bru mellom toppene
      for (let k = 0; k <= 18; k++) box(x - 24 + k, x - 24 + k, k + 1, k + 1, z + 6, z + 7, T.GRATE);   // lang trapp opp
      box(x - 6, x + 1, 19, 19, z, z + 7, T.GRATE);
    }
    both(-205, -165, (x, z) => silos(x, z));                     // [NY] flyttet (elva går der de sto før: -250, -125)

    // utbrente bilvrak langs veiene (lastebiler og tankbiler, god dekning)
    function wreck(x, z, along, tanker) {
      if (!freeArea(x - 2, x + 2, z - 2, z + 2, 1, 3)) return;
      const L = along ? (a, y0, y1, b0, b1) => box(x + a[0], x + a[1], y0, y1, z + b0, z + b1, T.WRECK) : (a, y0, y1, b0, b1) => box(x + b0, x + b1, y0, y1, z + a[0], z + a[1], T.WRECK);
      L([-5, 5], 0, 0, -1, 1);                                     // understell
      L([3, 5], 1, 2, -1, 1);                                      // førerhus (utbrent)
      if (tanker) { if (along) hcyl(x - 1, 2.6, z + 0.5, 1.4, 8, 'x', 0x34302c); else hcyl(x + 0.5, 2.6, z - 1, 1.4, 8, 'z', 0x34302c); }
      else { L([-5, 1], 1, 1, -1, -1); L([-5, 1], 1, 1, 1, 1); }  // lasteplan med kanter
    }
    [[7, 120, 0], [-8, 280, 0], [60, 7, 1], [230, -8, 1], [-200, 9, 1], [-123, 40, 0], [370 - 8, 160, 0], [-80, 330 + 6, 1], [128, -50, 0], [-335, 120, 0]].forEach(([x, z, al], i) =>
      both(x, z, (px, pz) => wreck(px, pz, !!al, i % 3 === 1)));

    // containere: små opplag ved veiene (noen stablet), og flere spredt
    const onRoad = (x, z) => PROPS.some(r => { if (r.k !== 'road') return false; const dx = r.x1 - r.x0, dz = r.z1 - r.z0, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - r.x0) * dx + (z - r.z0) * dz) / L2));
      return Math.hypot(x - r.x0 - dx * t, z - r.z0 - dz * t) < r.w / 2 + 5; });
    function cont(x, z, al) {
      if (onRoad(x + 2, z + 2)) return;
      if (!freeArea(x - 1, x + (al ? 6 : 3), z - 1, z + (al ? 3 : 6), 1, 5)) return;
      const t = rnd() < 0.5 ? T.BOX_B : T.BOX_O; container(x, z, t, al);
      if (rnd() < 0.35) { if (al) box(x, x + 5, 3, 5, z, z + 2, t === T.BOX_B ? T.BOX_O : T.BOX_B); else box(x, x + 2, 3, 5, z, z + 5, t === T.BOX_B ? T.BOX_O : T.BOX_B); }
    }
    [[200, -150], [-60, -300], [300, 200], [-280, -230], [110, 160]].forEach(([cx, cz]) =>   // opplag (speilet)
      both(cx, cz, (x0, z0) => { for (let k = 0; k < 7; k++) cont(x0 + (k % 3) * 9 + ri(-1, 1), z0 + Math.floor(k / 3) * 8 + ri(-1, 1), k % 2 === 0); }));
    for (let k = 0; k < 30; k++) { const x = ri(-460, 360), z = ri(20, 400), al = rnd() < 0.5; both(x, z, (px, pz) => cont(px, pz, al)); }

    // ---------- veier, spredt dekning, bakker ----------
    road(0, 400, 0, -400, 12);                                    // hovedveien mellom basene gjennom raffineriet
    road(-330, 0, 380, 0, 10);                                    // øst-vest: oljefeltet – raffineriet – havna
    road(0, 238, -160, 238, 9); road(0, -238, 160, -238, 9);      // til tankanlegget og jernbanen
    road(-160, 238, -330, 60, 8); road(160, -238, 330, -60, 8);
    road(-160, 238, -160, 400, 8); road(160, -238, 160, -400, 8);
    for (let k = 0; k < 18; k++) {                                // ruiner, reir, containere og rot ute på sletta (speilet)
      const x = ri(-460, 380), z = ri(60, 380);
      if (Math.abs(x) < 70 && z > 390) continue;
      const [ax, az, bx, bz] = P(x, z), kk = rnd();
      for (const [px, pz] of [[ax, az], [bx, bz]]) {
        if (!freeArea(px - 6, px + 6, pz - 6, pz + 6, 2, 3)) continue;
        if (kk < 0.35) ruin(px, pz); else if (kk < 0.65) nest(px, pz, pz > 0 ? 'S' : 'N'); else container(px, pz, kk < 0.8 ? T.BOX_B : T.BOX_O, kk < 0.9);
      }
    }
    for (let k = 0; k < 70; k++) {                                // myke bakker (flates ut ved alt bygget og langs veiene)
      const x = ri(-480, 380), z = ri(-470, 470), r = ri(22, 48), h = 3 + rnd() * 7;
      hills.push([x + 0.5, z + 0.5, r, h]); hills.push([-0.5 - x, -0.5 - z, r, h]);
    }
    // [NY] BRUER der veiene krysser elva: betongdekke (klienten tegner det), rekkverk av stål, slak rampe i bakken (desertmap terrain)
    if (C.RIVER && C.RIVER.on) {
      if (H.riverGuard) H.riverGuard(false);
      const hw = C.RIVER.W / 2;
      PROPS.filter(p => p.k === 'road').forEach(r => {
        const dx = r.x1 - r.x0, dz = r.z1 - r.z0, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
        let prev = C.riverS(r.x0, r.z0);
        for (let u = 1; u <= L; u++) {
          const x = r.x0 + ux * u, z = r.z0 + uz * u, sNow = C.riverS(x, z);
          if ((prev < 0) !== (sNow < 0)) {
            PROPS.push({ k: 'bridge', x, z, ux, uz, nx, nz, w: r.w, h: C.RIVER.BRIDGE_H });
            for (let v = -hw - 4; v <= hw + 4; v += 0.5) {          // rekkverk på begge sider over vannet
              const px = x + ux * v, pz = z + uz * v;
              if (Math.abs(C.riverS(px, pz)) > hw + 3) continue;
              for (const sd of [-1, 1]) { const qx = Math.floor(px + nx * sd * (r.w / 2 + 0.5)), qz = Math.floor(pz + nz * sd * (r.w / 2 + 0.5)); set(qx, 1, qz, T.STEEL); }
            }
          }
          prev = sNow;
        }
      });
    }

  }
  if (typeof module !== 'undefined' && module.exports) module.exports = refinery;
  else root.RefineryGen = refinery;
})(typeof window !== 'undefined' ? window : this);
