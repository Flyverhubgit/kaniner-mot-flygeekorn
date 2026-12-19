// ===================================================================
//  [NY] STØVBYEN 🏙️ – bykart (deles av server og nettleser, brukes av desertmap.js når LAYOUT = 'city')
//  600 x 600 m. Inspirert av en irakisk elveby, men oppdiktet. Basene som i ørkenen (flyttet ut til z ±260..292).
//  Elva i vest (nord-sør) med tre bruer. Tett by med hundrevis av hus som kan sprenges i stykker.
//  Kartet lages for nordhalvdelen (z ≥ 0) og SPEILES over midtveien (z -> -1 - z), så begge lag får nøyaktig samme by.
//  Erobringspunkter:  A Markedet (120, 150)  B Brua (-212, 0)  C Torget (0, 0)  D Sykehuset (196, 0)  E Basaren (120, -151)
//  Snikskytter-steder: tårn med vindeltrapp og balkong (22 m), boligblokker (5–6 etasjer, tak), halvbygget høyhus med kran,
//  sykehustaket, flate tak med brystning overalt.
// ===================================================================
(function (root) {
  function city(H, C) {
    const { set, get, box, rnd, ri, setSeed } = H;
    const { T, CQ, PROPS, hills, NY } = C;
    const top = NY - 1;
    setSeed(4242);
    if (H.riverGuard) H.riverGuard(true);                         // ingenting bygges ute i elva

    // ---------- speiling: alt bygges to ganger (nord og sør), med samme "tilfeldighet" ----------
    let MZ = false;
    const mz = z => MZ ? -1 - z : z;
    function S(x, y, z, t) { if (y >= 0 && y <= top) set(x, y, mz(z), t); }
    function B(x0, x1, y0, y1, z0, z1, t) {
      if (!MZ) return box(x0, x1, Math.max(0, y0), Math.min(top, y1), z0, z1, t);
      box(x0, x1, Math.max(0, y0), Math.min(top, y1), -1 - z1, -1 - z0, t);
    }
    function G(x, y, z) { return get(x, y, mz(z)); }
    function twin(fn) { const s = ri(1, 2e9); MZ = false; setSeed(s); fn(); MZ = true; setSeed(s); fn(); MZ = false; }
    function road(x0, z0, x1, z1, w, both) {
      PROPS.push({ k: 'road', x0, z0, x1, z1, w });
      if (both) PROPS.push({ k: 'road', x0, z0: -1 - z0, x1, z1: -1 - z1, w });
    }
    const WALLS = [T.CLAY, T.CLAY2, T.PLASTER, T.PLASTER2, T.PLASTER, T.BRICK];

    // ---------- hus med flatt tak: etasjer, vinduer, dør, innvendig trapp helt opp på taket ----------
    // Trappa går langs vestveggen (x0+1 / x0+2) fram og tilbake, så d må være minst 8.
    function house(x0, z0, w, d, n, door, wall, opts) {
      opts = opts || {};
      const x1 = x0 + w - 1, z1 = z0 + d - 1, Hh = n * 4;
      B(x0, x1, 0, Hh - 1, z0, z1, wall);
      B(x0 + 1, x1 - 1, 0, Hh - 1, z0 + 1, z1 - 1, 0);
      for (let f = 1; f < n; f++) B(x0 + 1, x1 - 1, 4 * f - 1, 4 * f - 1, z0 + 1, z1 - 1, T.ROOF);
      B(x0, x1, Hh, Hh, z0, z1, T.ROOF);                                       // taket
      const par = opts.parapet === undefined ? 1 : opts.parapet;             // brystning (dekning for snikskyttere)
      for (let y = Hh + 1; y <= Hh + par; y++) {
        B(x0, x1, y, y, z0, z0, wall); B(x0, x1, y, y, z1, z1, wall); B(x0, x0, y, y, z0, z1, wall); B(x1, x1, y, y, z0, z1, wall);
      }
      for (let k = 0; k < 2; k++) if (rnd() < 0.5) S(ri(x0 + 1, x1 - 1), Hh + 1, rnd() < 0.5 ? z0 : z1, 0);   // skytehull i brystningen
      const mx = Math.round((x0 + x1) / 2), mzz = Math.round((z0 + z1) / 2);
      if (door === 'N') B(mx, mx + 1, 0, 2, z1, z1, 0); else if (door === 'S') B(mx, mx + 1, 0, 2, z0, z0, 0); else B(x1, x1, 0, 2, mzz, mzz + 1, 0);
      const step = opts.big ? 2 : 3;                                          // vinduer
      for (let f = 0; f < n; f++) {
        const y = 4 * f + 1;
        for (let x = x0 + 2; x <= x1 - 2; x += step) if (Math.abs(x - mx) > 1 || f > 0) { if (rnd() < 0.85) B(x, x, y, y + 1, z0, z0, 0); if (rnd() < 0.85) B(x, x, y, y + 1, z1, z1, 0); }
        for (let z = z0 + 2; z <= z1 - 2; z += step) { if (rnd() < 0.85 && z > z0 + 6) B(x0, x0, y, y + 1, z, z, 0); if (rnd() < 0.85 && (Math.abs(z - mzz) > 1 || f > 0)) B(x1, x1, y, y + 1, z, z, 0); }
      }
      for (let f = 0; f < n; f++) {                                           // trappa
        const last = f === n - 1, cnt = last ? 5 : 4, xs = x0 + 1 + (f % 2), base = 4 * f;
        for (let k = 0; k < cnt; k++) {
          const z = f % 2 ? z0 + cnt - k : z0 + 1 + k;
          S(xs, base + k, z, T.STEP);
          S(xs, last ? Hh : base + 3, z, 0);                                  // hull i gulvet / taket over trappa
          if (last) S(xs, Hh + 1, z, 0);
        }
      }
      if (opts.accent) { B(mx - 1, mx + 2, 3, 3, door === 'N' ? z1 + 1 : z0 - 1, door === 'N' ? z1 + 1 : z0 - 1, opts.accent); }   // markise over døra
    }
    // gårdsmur rundt tomta (lav, med port)
    function yard(x0, z0, x1, z1, wall, gate) {
      B(x0, x1, 0, 1, z0, z0, wall); B(x0, x1, 0, 1, z1, z1, wall); B(x0, x0, 0, 1, z0, z1, wall); B(x1, x1, 0, 1, z0, z1, wall);
      const mx = Math.round((x0 + x1) / 2), mzz = Math.round((z0 + z1) / 2);
      if (gate === 'N') B(mx - 1, mx + 1, 0, 1, z1, z1, 0); else if (gate === 'S') B(mx - 1, mx + 1, 0, 1, z0, z0, 0); else if (gate === 'E') B(x1, x1, 0, 1, mzz - 1, mzz + 1, 0); else B(x0, x0, 0, 1, mzz - 1, mzz + 1, 0);
    }
    // skader: hjørne slått ut, hull i veggen, delvis rast tak, steinhaug
    function damage(x0, z0, w, d, n) {
      const x1 = x0 + w - 1, z1 = z0 + d - 1, Hh = n * 4;
      if (rnd() < 0.55) {
        const cx = rnd() < 0.5 ? x0 : x1, cz = rnd() < 0.5 ? z0 : z1, sx = cx === x0 ? 1 : -1, sz = cz === z0 ? 1 : -1;
        const a = ri(2, 4), b = ri(2, 4), hh = ri(2, Math.max(2, Hh - 1));
        for (let i = 0; i < a; i++) for (let k = 0; k < b; k++) for (let y = Hh + 1; y >= Hh + 1 - hh + Math.max(i, k); y--) S(cx + sx * i, y, cz + sz * k, 0);
        for (let i = 0; i < a + 1; i++) if (rnd() < 0.6) S(cx - sx, 0, cz + sz * i, T.RUIN);
      }
      if (rnd() < 0.4) { const y = ri(1, Math.max(1, Hh - 3)), x = ri(x0 + 3, Math.max(x0 + 3, x1 - 3)); B(x, x + 1, y, y + 1, rnd() < 0.5 ? z0 : z1, rnd() < 0.5 ? z0 : z1, 0); }
      if (rnd() < 0.3 && w > 9) {
        const hx = ri(x0 + 4, Math.max(x0 + 4, x1 - 4)), hz = ri(z0 + 3, Math.max(z0 + 3, z1 - 4)), hw = ri(2, 3), hd = ri(2, 3);
        B(hx, Math.min(x1 - 1, hx + hw), Hh, Hh, hz, Math.min(z1 - 1, hz + hd), 0);
        B(hx, Math.min(x1 - 1, hx + hw - 1), 0, 0, hz, Math.min(z1 - 1, hz + hd - 1), T.RUIN);
      }
    }
    function ruin(x, z) {                                         // sammenrast hus
      const w = ri(7, 11), d = ri(7, 11);
      B(x, x + w, 0, ri(1, 4), z, z, T.RUIN); B(x, x, 0, ri(2, 5), z, z + d, T.RUIN);
      B(x + w, x + w, 0, ri(0, 3), z + 2, z + d, T.RUIN); B(x + 2, x + w - 1, 0, ri(0, 2), z + d, z + d, T.RUIN);
      for (let k = 0; k < 6; k++) S(ri(x + 1, x + w - 1), 0, ri(z + 1, z + d - 1), T.RUIN);
    }
    function car(x, z, alongX) {                                  // utbrent bilvrak
      if (alongX) { B(x, x + 3, 0, 0, z, z + 1, T.WRECK); B(x + 1, x + 2, 1, 1, z, z + 1, T.WRECK); }
      else { B(x, x + 1, 0, 0, z, z + 3, T.WRECK); B(x, x + 1, 1, 1, z + 1, z + 2, T.WRECK); }
    }
    function nest(x, z) { B(x - 2, x + 2, 0, 1, z + 2, z + 2, T.BAG); B(x - 2, x - 2, 0, 1, z - 1, z + 2, T.BAG); B(x + 2, x + 2, 0, 1, z - 1, z + 2, T.BAG); }
    function roofNest(x, z, y) { B(x - 1, x + 1, y, y, z + 1, z + 1, T.BAG); S(x - 1, y, z, T.BAG); S(x + 1, y, z, T.BAG); }
    function palm(x, z, h) {
      B(x, x, 0, h - 1, z, z, T.TRUNK);
      B(x - 2, x + 2, h, h, z, z, T.LEAF); B(x, x, h, h, z - 2, z + 2, T.LEAF);
      [[-3, 0], [3, 0], [0, -3], [0, 3]].forEach(([a, b]) => S(x + a, h - 1, z + b, T.LEAF));
      S(x, h + 1, z, T.LEAF);
    }
    // ---------- tårn med vindeltrapp og balkong (snikskytter) ----------
    function tower(cx, cz) {
      const wall = T.PLASTER2;
      B(cx - 2, cx + 2, 0, 19, cz - 2, cz + 2, wall); B(cx - 1, cx + 1, 0, 19, cz - 1, cz + 1, 0);
      B(cx, cx, 0, 24, cz, cz, wall);                                          // midtsøylen
      B(cx + 2, cx + 2, 0, 2, cz, cz, 0);                                      // døra (øst)
      const ring = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
      for (let i = 0; i <= 20; i++) { const [a, b] = ring[i % 8]; S(cx + a, i, cz + b, T.STEP); }
      for (let y = 4; y < 19; y += 5) { S(cx - 2, y, cz, 0); S(cx, y, cz + 2, 0); S(cx, y, cz - 2, 0); S(cx + 2, y + 2, cz, 0); }   // små vinduer
      B(cx - 4, cx + 4, 20, 20, cz - 4, cz + 4, T.ROOF);                       // balkongen
      for (let j = 0; j < 8; j++) if (j !== 4) S(cx + ring[j][0], 20, cz + ring[j][1], 0);   // trappeåpningen (siste trinn er gulvet)
      for (let k = -4; k <= 4; k++) { if (Math.abs(k) !== 1) { S(cx + k, 21, cz - 4, wall); S(cx + k, 21, cz + 4, wall); S(cx - 4, 21, cz + k, wall); S(cx + 4, 21, cz + k, wall); } }
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) B(cx + a, cx + a, 21, 23, cz + b, cz + b, wall);
      B(cx - 3, cx + 3, 24, 24, cz - 3, cz + 3, T.ROOF);                       // tak over balkongen
      B(cx - 1, cx + 1, 25, 25, cz - 1, cz + 1, T.DOME); S(cx, 26, cz, T.DOME); // kuppel
    }
    // ---------- halvbygget høyhus (betongskjelett) ----------
    function skeleton(x0, z0, w, d, n) {
      const x1 = x0 + w - 1, z1 = z0 + d - 1;
      for (let x = x0; x <= x1; x += 6) for (let z = z0; z <= z1; z += 6) B(x, x, 0, 4 * n - 1, z, z, T.CONC2);
      for (const x of [x1]) for (let z = z0; z <= z1; z += 6) B(x, x, 0, 4 * n - 1, z, z, T.CONC2);
      for (let x = x0; x <= x1; x += 6) B(x, x, 0, 4 * n - 1, z1, z1, T.CONC2);
      for (let f = 1; f <= n; f++) {
        const y = 4 * f - 1;
        B(x0, x1, y, y, z0, z1, T.CONC2);
        if (f > 1) for (let k = 0; k < 3; k++) { const hx = ri(x0 + 4, x1 - 4), hz = ri(z0 + 8, z1 - 3); B(hx, Math.min(x1 - 1, hx + ri(2, 4)), y, y, hz, Math.min(z1 - 1, hz + ri(2, 4)), 0); }   // hull i dekket
        if (f >= n - 1) B(ri(x0 + 6, x1 - 2), x1, y, y, ri(z0 + 9, z1 - 2), z1, 0);   // øverst: ikke ferdig
        if (rnd() < 0.5) B(x0, x0 + ri(3, 8), y + 1, y + 2, z1, z1, T.BRICK);           // litt mur
      }
      for (let f = 0; f < n; f++) {                                           // betongtrapp helt opp
        const xs = x0 + 1 + (f % 2), base = 4 * f;
        for (let k = 0; k < 4; k++) { const z = f % 2 ? z0 + 4 - k : z0 + 1 + k; S(xs, base + k, z, T.STEP); S(xs, base + 3, z, 0); }
      }
      for (let k = 0; k < 8; k++) S(ri(x0 - 3, x1 + 3), 0, z0 - ri(1, 3), rnd() < 0.5 ? T.RUIN : T.WOOD);   // byggerot
    }
    function crane(x, z, dir) {                                    // byggekran (kan velte: server REF_BIG)
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) B(x + a, x + a, 0, 23, z + b, z + b, T.STEEL);
      for (let y = 3; y < 23; y += 4) B(x - 1, x + 2, y, y, z - 1, z + 2, T.GRATE);
      B(x - 1, x + 2, 23, 23, z - 1, z + 2, T.STEEL);
      if (dir === 'x') { B(x - 10, x + 30, 24, 24, z, z + 1, T.STEEL); B(x - 10, x - 7, 21, 23, z, z + 1, T.CONC); B(x + 18, x + 18, 14, 23, z, z, T.STEEL); }
      else { B(x, x + 1, 24, 24, z - 10, z + 30, T.STEEL); B(x, x + 1, 21, 23, z - 10, z - 7, T.CONC); B(x, x, 14, 23, z + 18, z + 18, T.STEEL); }
      B(x - 1, x + 2, 25, 26, z - 1, z + 2, T.WHITE);
      PROPS.push({ k: 'crane', x, z: MZ ? -2 - z : z, dir });
    }

    // ---------- veiene ----------
    road(-300, 0, 300, 0, 16);                                     // midtveien (boulevarden), øst-vest
    road(0, 8, 0, 262, 14, true);                                  // fra basene til torget
    road(-300, 120, 282, 120, 12, true);                           // ringveien
    road(-140, 8, -140, 240, 10, true); road(150, 8, 150, 240, 10, true);
    const ROADS = PROPS.filter(p => p.k === 'road' && Math.max(p.z0, p.z1) >= 0);
    function nearRoad(x0, x1, z0, z1, m) {                         // overlapper tomta en vei (med margin)?
      for (const r of ROADS) {
        const hw = r.w / 2 + m;
        if (Math.max(x0, Math.min(r.x0, r.x1) - hw) <= Math.min(x1, Math.max(r.x0, r.x1) + hw) && Math.max(z0, Math.min(r.z0, r.z1) - hw) <= Math.min(z1, Math.max(r.z0, r.z1) + hw)) return true;
      }
      return false;
    }
    // ---------- spesielle steder (ingen vanlige hus der) ----------
    const SITES = [
      [-36, 36, -1, 34],        // C torget
      [96, 146, 126, 176],      // A markedet
      [-226, -190, -1, 22],     // B brua (brohodet)
      [166, 228, -1, 40],       // D sykehuset
      [-104, -70, 84, 110],     // høyhuset + kranen
      [-48, 48, 248, 300], [40, 210, 268, 300], [-62, -36, 260, 290]   // basene, rullebanen, helikopterplassen
    ];
    const inSite = (x0, x1, z0, z1, m) => SITES.some(([a, b, c, d]) => x1 + m >= a && x0 - m <= b && z1 + m >= c && z0 - m <= d);
    function free(x0, x1, z0, z1, m) {
      for (let x = x0 - m; x <= x1 + m; x += 1) for (let z = z0 - m; z <= z1 + m; z += 1) if (get(x, 0, z) || get(x, 3, z)) return false;
      return true;
    }

    // ---------- C: TORGET (midten) – minnesmerke, arkader rundt, sandsekker ----------
    CQ.push({ id: 'C', x: 0, z: 0, r: 22, name: 'Torget' });
    twin(() => {
      B(-4, 3, 0, 1, 0, 3, T.CONC);                                // sokkel (bygges halvt; speilet gir hele)
      B(-2, 1, 2, 13, 0, 1, T.PLASTER);                            // søyle
      B(-3, 2, 14, 14, 0, 2, T.PLASTER2); B(-1, 0, 15, 16, 0, 0, T.DOME);
      nest(-20, 14); nest(20, 14);
      for (const x of [-30, -24, 24, 30]) palm(x, 10, 7);
      house(-34, 22, 14, 10, 2, 'S', T.PLASTER, { accent: T.BLUE });
      house(20, 22, 14, 10, 3, 'S', T.PLASTER2, { accent: T.CLOTH });
      car(-12, 11, true); car(9, 20, false);
    });
    // ---------- A: MARKEDET (nord) / E: BASAREN (sør, speilet) ----------
    CQ.push({ id: 'A', x: 120, z: 150, r: 22, name: 'Markedet' });
    CQ.push({ id: 'E', x: 120, z: -151, r: 22, name: 'Basaren' });
    twin(() => {
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {     // boder: stolper + tøytak
        const x = 100 + i * 10, z = 132 + k * 12;
        for (const [a, b] of [[0, 0], [5, 0], [0, 4], [5, 4]]) B(x + a, x + a, 0, 2, z + b, z + b, T.WOOD);
        B(x, x + 5, 3, 3, z, z + 4, rnd() < 0.5 ? T.CLOTH : T.BLUE);
        B(x + 1, x + 4, 0, 0, z + 1, z + 1, T.WOOD);
        if (rnd() < 0.4) S(x + 2, 0, z + 3, T.BARREL);
      }
      house(98, 166, 12, 10, 3, 'S', T.CLAY2); house(132, 166, 14, 10, 4, 'S', T.PLASTER);
      tower(146, 140);
      car(118, 128, true);
    });
    // ---------- B: BRUA (vest) – brohode med sandsekker og betongsperrer ----------
    CQ.push({ id: 'B', x: -212, z: 0, r: 22, name: 'Brua' });
    twin(() => {
      nest(-200, 12); nest(-222, 12);
      B(-206, -205, 0, 1, 10, 13, T.CONC); B(-198, -197, 0, 1, 10, 13, T.CONC);
      house(-200, 14, 10, 8, 2, 'S', T.CLAY);
      car(-214, 5, true);
    });
    // ---------- D: SYKEHUSET (øst) – to fløyer, en på hver side av midtveien, høyt flatt tak ----------
    CQ.push({ id: 'D', x: 196, z: 0, r: 22, name: 'Sykehuset' });
    twin(() => {
      house(172, 12, 52, 16, 4, 'S', T.WHITE, { big: true, parapet: 1 });
      B(194, 197, 7, 8, 11, 11, T.RED);                            // rødt kors over inngangen
      B(195, 196, 6, 9, 11, 11, T.RED);
      roofNest(186, 18, 17); roofNest(210, 22, 17);
      for (let x = 174; x < 224; x += 12) car(x, 8, true);
    });
    // ---------- høyhuset under bygging + byggekran ----------
    twin(() => { skeleton(-102, 86, 19, 19, 6); crane(-76, 92, 'z'); });

    // ---------- tårn og boligblokker (snikskytter-steder) ----------
    twin(() => {
      for (const [x, z] of [[-60, 44], [62, 206], [-172, 182], [224, 96], [-20, 226]]) tower(x, z);
      house(26, 54, 22, 12, 6, 'S', T.PLASTER, { big: true });
      house(-50, 162, 12, 22, 5, 'E', T.PLASTER2, { big: true });
      house(196, 182, 20, 12, 5, 'S', T.BRICK, { big: true });
      house(-182, 58, 12, 20, 6, 'E', T.PLASTER, { big: true });
      house(84, 92, 18, 12, 5, 'S', T.PLASTER2, { big: true });
    });

    // ---------- alle de vanlige husene (tette kvartaler med smale smug) ----------
    const lots = [];
    for (let x = -198; x <= 270; x += 16) for (let z = 10; z <= 238; z += 16) {
      const w = ri(9, 13), d = ri(8, 13), hx = x + ri(0, 14 - w), hz = z + ri(0, 14 - d);
      if (nearRoad(hx, hx + w - 1, hz, hz + d - 1, 2) || inSite(hx, hx + w - 1, hz, hz + d - 1, 3)) continue;
      if (!free(hx, hx + w - 1, hz, hz + d - 1, 2)) continue;
      lots.push([hx, hz, w, d, x, z]);
    }
    lots.forEach(([hx, hz, w, d, lx, lz]) => twin(() => {
      const r = rnd();
      if (r < 0.07) return ruin(hx, hz);
      if (r < 0.12) { for (let k = 0; k < 3; k++) car(lx + ri(1, 9), lz + ri(1, 9), rnd() < 0.5); return; }   // tom tomt med bilvrak
      const n = r < 0.3 ? 1 : r < 0.68 ? 2 : r < 0.9 ? 3 : 4;
      const wall = WALLS[ri(0, WALLS.length - 1)], door = ['N', 'S', 'E'][ri(0, 2)];
      if (rnd() < 0.28 && n <= 2) yard(lx, lz, lx + 14, lz + 14, T.CLAY2, door);
      house(hx, hz, w, d, n, door, wall, { accent: rnd() < 0.35 ? (rnd() < 0.5 ? T.CLOTH : T.BLUE) : 0 });
      if (rnd() < 0.4) damage(hx, hz, w, d, n);
      if (n >= 3 && rnd() < 0.25) roofNest(hx + Math.floor(w / 2), hz + 2, n * 4 + 1);
    }));

    // ---------- gatene: bilvrak, sandsekker, palmer langs midtveien ----------
    twin(() => {
      for (let x = -186; x <= 280; x += ri(18, 30)) { const z = rnd() < 0.5 ? 9 : 10; if (!G(x, 0, z) && !G(x + 3, 0, z)) car(x, z, true); }
      for (let x = -280; x <= 290; x += 26) if (Math.abs(x) > 40) { if (!G(x, 0, 11)) palm(x, 11, 6 + ri(0, 2)); }
      for (let k = 0; k < 18; k++) { const x = ri(-190, 270), z = ri(12, 236); if (free(x - 2, x + 2, z - 1, z + 2, 1) && !inSite(x - 2, x + 2, z - 1, z + 2, 0)) nest(x, z); }
      for (let k = 0; k < 30; k++) { const x = ri(-190, 270), z = ri(12, 236); if (free(x, x + 3, z, z + 1, 1) && !inSite(x, x + 3, z, z + 1, 0)) car(x, z, rnd() < 0.5); }
      for (let k = 0; k < 40; k++) { const x = ri(-296, -262), z = ri(4, 250); if (free(x - 3, x + 3, z - 3, z + 3, 0)) palm(x, z, ri(6, 9)); }   // palmelund vest for elva
    });

    // ---------- myke bakker: utenfor byen (rundt basene, øst, vest for elva) ----------
    for (let k = 0; k < 46; k++) {
      const x = ri(-298, 298), z = ri(150, 298), r = ri(14, 30), h = 2 + rnd() * 5;
      if (Math.abs(x) < 60 && z > 240) continue;
      hills.push([x + 0.5, z + 0.5, r, h]); hills.push([x + 0.5, -0.5 - z, r, h]);
    }
    for (let k = 0; k < 14; k++) { const x = ri(272, 298), z = ri(0, 260), r = ri(10, 20), h = 2 + rnd() * 4; hills.push([x + 0.5, z + 0.5, r, h]); hills.push([x + 0.5, -0.5 - z, r, h]); }

    // ---------- bruer der veiene krysser elva ----------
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
            for (let v = -hw - 4; v <= hw + 4; v += 0.5) {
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
  if (typeof module !== 'undefined' && module.exports) module.exports = city;
  else root.CityGen = city;
})(typeof window !== 'undefined' ? window : this);
