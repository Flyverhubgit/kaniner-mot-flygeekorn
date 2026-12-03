// ===================================================================
//  [NY] LAGFARGER – lettere å se hvem som er venn og fiende (alle kart med lag)
//  1) Siktet blir RØDT over en fiende og GRØNT over en lagkamerat (også kjøretøy). Vegger og bakker sperrer.
//  2) Kjøretøy-merker (ørkenkartene): grønn ▼ over egne kjøretøy, liten rød ▼ over fiendens kjøretøy du faktisk ser.
//  ANGRE: TEAM_XHAIR = false / TEAM_VEH_MARKS = false
// ===================================================================
const TEAM_XHAIR = true, TEAM_VEH_MARKS = true;
{ const st = document.createElement('style');
  st.textContent = `#crosshair.tcE{background:#ff3b30!important}#crosshair.tcF{background:#3ee06a!important}
  #crosshair.tcE::before{background:linear-gradient(90deg,#ff3b30 0,#ff3b30 6px,transparent 6px,transparent 16px,#ff3b30 16px)!important}
  #crosshair.tcE::after{background:linear-gradient(180deg,#ff3b30 0,#ff3b30 6px,transparent 6px,transparent 16px,#ff3b30 16px)!important}
  #crosshair.tcF::before{background:linear-gradient(90deg,#3ee06a 0,#3ee06a 6px,transparent 6px,transparent 16px,#3ee06a 16px)!important}
  #crosshair.tcF::after{background:linear-gradient(180deg,#3ee06a 0,#3ee06a 6px,transparent 6px,transparent 16px,#3ee06a 16px)!important}`;
  document.head.appendChild(st); }

// Er linja fra a til b fri for klosser og bakker? (sjekker hver meter / hver 2. meter)
function tcClear(a, b, step) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), n = Math.ceil(d / (step || 1));
  for (let i = 1; i < n; i++) {
    const k = i / n, x = a.x + dx * k, y = a.y + dy * k, z = a.z + dz * k;
    if (typeof solidCell === 'function' && solidCell(Math.floor(x), Math.floor(y), Math.floor(z))) return false;
    if (typeof hillH === 'function' && y < hillH(x, z) - 0.1) return false;
  }
  return true;
}
function tcTeamOfHit(o) {                                  // hvem tilhører den truffede delen? → lag, eller null
  for (let q = o; q; q = q.parent) {
    if (q.userData && q.userData.tcTeam) return q.userData.tcTeam;
  }
  return null;
}
const tcRay = new THREE.Raycaster(), tcV = new THREE.Vector3(), tcCenter = new THREE.Vector2(0, 0);
const tcInv = new THREE.Matrix4(), tcLocal = new THREE.Ray(), tcBox = new THREE.Box3(), tcV2 = new THREE.Vector3();
let tcN = 0;
const tcLayer = document.createElement('div');
tcLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14';
document.body.appendChild(tcLayer);
const tcEls = {}, tcSeen = {};
const TC_ICON = { tank: '🛡️', jeep: '🚙', heli: '🚁', jet: '✈️', boat: '🚤' };
function tcMarks(mapOk) {
  const on = TEAM_VEH_MARKS && mapOk && typeof desertOn === 'function' && desertOn() && typeof dvInfo !== 'undefined';
  tcLayer.style.display = on ? 'block' : 'none';
  if (!on) return;
  const now = performance.now(), shown = {};
  dvInfo.forEach(v => {
    if (!v.alive || (typeof myDv !== 'undefined' && myDv === v.id)) return;
    const m = dvMeshes[v.id]; if (!m) return;
    const friend = v.team === myTeam, d = camera.position.distanceTo(m.position);
    if (d > (friend ? 600 : 260)) return;
    const top = m.position.clone(); top.y += v.kind === 'tank' ? 4.2 : v.kind === 'heli' ? 4.5 : 3.4;
    if (!friend) {                                          // fienden: bare når du faktisk ser kjøretøyet (sjekkes 4 ganger i sekundet)
      const s = tcSeen[v.id] || (tcSeen[v.id] = { at: 0, ok: false });
      if (now - s.at > 250) { s.at = now; const c = m.position.clone(); c.y += 1.5; s.ok = tcClear(camera.position, c, 2); }
      if (!s.ok) return;
    }
    tcV.copy(top).project(camera); if (tcV.z > 1 || Math.abs(tcV.x) > 1.1 || Math.abs(tcV.y) > 1.1) return;
    let el = tcEls[v.id];
    if (!el) { el = tcEls[v.id] = document.createElement('div'); el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);text-align:center;font:700 13px Fredoka,sans-serif;text-shadow:0 0 3px #000,0 0 2px #000;line-height:1'; tcLayer.appendChild(el); }
    shown[v.id] = 1; el.style.display = 'block';
    el.style.left = ((tcV.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - tcV.y) / 2 * innerHeight) + 'px';
    const html = friend ? '<div style="font-size:11px">' + (TC_ICON[v.kind] || '') + '</div><span style="color:#3ee06a;font-size:18px">▼</span>' : '<span style="color:#ff3b30;font-size:15px">▼</span>';
    if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
    el.style.opacity = friend ? String(Math.max(0.45, 1 - d / 700)) : '0.95';
  });
  for (const id in tcEls) if (!shown[id]) tcEls[id].style.display = 'none';
}

(function tcLoop() {
  requestAnimationFrame(tcLoop);
  const xh = document.getElementById('crosshair');
  const mapOk = typeof myTeam !== 'undefined' && myTeam && typeof currentMap !== 'undefined' && currentMap !== 'lobby';
  // --- 1) siktet ---
  if (TEAM_XHAIR && xh && (tcN++ % 3 === 0)) {
    let cls = '';
    if (mapOk && typeof alive !== 'undefined' && alive) {
      const list = [];
      if (typeof others !== 'undefined') for (const id in others) {
        const r = others[id]; if (!r || !r.root || r.alive === false || !r.root.visible) continue;
        r.root.userData.tcTeam = r.team; list.push(r.root);
      }
      tcRay.setFromCamera(tcCenter, camera); tcRay.far = 350;
      let best = null;
      if (list.length) { const hit = tcRay.intersectObjects(list, true).find(h => h.object.visible !== false); if (hit) best = { d: hit.distance, p: hit.point, team: tcTeamOfHit(hit.object) }; }
      // kjøretøyene kan ikke treffes av stråler (serveren regner treff), så vi sjekker kassa rundt hvert kjøretøy
      if (typeof dvMeshes !== 'undefined' && typeof dvInfo !== 'undefined') dvInfo.forEach(v => {
        const m = dvMeshes[v.id]; if (!m || !v.alive || (typeof myDv !== 'undefined' && myDv === v.id)) return;
        const S = (typeof DV_SPEC !== 'undefined' && DV_SPEC[v.kind]) || {}, hw = S.hw || 1.6, hl = S.hl || 3, h = S.h || (v.kind === 'tank' ? 2.6 : 2.2);
        tcInv.copy(m.matrixWorld).invert(); tcLocal.copy(tcRay.ray).applyMatrix4(tcInv);
        tcBox.min.set(-hw, 0, -hl); tcBox.max.set(hw, h, hl);
        if (tcLocal.intersectBox(tcBox, tcV2)) { tcV2.applyMatrix4(m.matrixWorld); const d = tcV2.distanceTo(camera.position); if (d < 350 && (!best || d < best.d)) best = { d, p: tcV2.clone(), team: v.team }; }
      });
      if (best && best.team && tcClear(camera.position, best.p, 1)) cls = best.team === myTeam ? 'tcF' : 'tcE';
    }
    if (xh.dataset.tc !== cls) { xh.classList.remove('tcE', 'tcF'); if (cls) xh.classList.add(cls); xh.dataset.tc = cls; }
  }
  // --- 2) kjøretøy-merker ---
  tcMarks(mapOk);
})();
