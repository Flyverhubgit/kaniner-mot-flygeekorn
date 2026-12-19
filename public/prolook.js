// ===================================================================
//  [NY] PROFF-LOOK 🎬 (lastes etter craters.js)
//  1 PRO_BLOB:  myke mørke skygger under føttene (spillere, roboter, kjøretøy, fly/heli på bakken under dem)
//               – bare når de ekte skyggene er av (Skygger: Av, som er standard).
//  2 PRO_SCORE: ny poengtavle på Tab (to lag side om side, klasse, nivå, robot-merke, drap/død, deg i gull).
//  4 PRO_FEED_ICONS: små våpen-bilder i drapslisten (gevær, maskingevær, snikskytter, pistol, rakett, stridsvogn …),
//               💀 for hodeskudd.
//  ANGRE: sett flaggene under til false.
// ===================================================================
const PRO_BLOB = true, PRO_SCORE = true, PRO_FEED_ICONS = true;

// ---------- 1 skygger under føttene ----------
const pbTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.55, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const pbGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const pbPool = [];
let pbUsed = 0;
const pbUp = new THREE.Vector3(0, 1, 0), pbN = new THREE.Vector3();
function pbGet() {
  let m = pbPool[pbUsed];
  if (!m) {
    m = new THREE.Mesh(pbGeo, new THREE.MeshBasicMaterial({ map: pbTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    m.renderOrder = 1; m.raycast = () => {}; m.matrixAutoUpdate = true;
    pbPool.push(m); scene.add(m);
  }
  pbUsed++; m.visible = true;
  return m;
}
function pbGround(x, z, y) {
  if (typeof groundAt === 'function') { try { return groundAt(x, z, y + 0.6); } catch (e) {} }
  return typeof hillH === 'function' ? hillH(x, z) : 0;
}
function pbPlace(x, y, z, w, l, yaw, fadeH, alpha) {
  const g = pbGround(x, z, y), h = y - g;
  if (!(h > -1.5) || h > fadeH) return;
  const k = 1 - Math.max(0, h) / fadeH, m = pbGet();
  m.position.set(x, g + 0.04, z);
  m.scale.set(w * (1 + (1 - k) * 0.6), 1, l * (1 + (1 - k) * 0.6));
  if (typeof hillH === 'function' && Math.abs(g - hillH(x, z)) < 0.05) {          // på en bakke: legg skyggen langs bakken
    const e = 0.6;
    pbN.set(hillH(x - e, z) - hillH(x + e, z), 2 * e, hillH(x, z - e) - hillH(x, z + e)).normalize();
    m.quaternion.setFromUnitVectors(pbUp, pbN);
    m.rotateY(yaw);
  } else { m.quaternion.identity(); m.rotation.set(0, yaw, 0); }
  m.material.opacity = alpha * k;
}
function pbFrame() {
  pbUsed = 0;
  const on = PRO_BLOB && typeof GFX_SHADOWS !== 'undefined' && !GFX_SHADOWS && joined && typeof currentMap !== 'undefined' && currentMap !== 'space';
  if (on) {
    if (alive && !(typeof myDv !== 'undefined' && myDv)) pbPlace(player.x, player.feetY, player.z, 1.1, 1.1, 0, 4, 0.9);
    for (const id in others) {
      const r = others[id];
      if (!r.alive || !r.root || !r.root.visible) continue;
      const p = r.root.position;
      pbPlace(p.x, p.y, p.z, 1.1, 1.1, 0, 4, 0.9);
    }
    if (typeof dvInfo !== 'undefined' && typeof dvMeshes !== 'undefined') for (const v of dvInfo) {
      const m = dvMeshes[v.id], S = typeof DV_SPEC !== 'undefined' && DV_SPEC[v.kind];
      if (!m || !m.visible || !S || !v.alive) continue;
      const air = v.kind === 'jet' || v.kind === 'heli';
      if (v.kind === 'boat') continue;                                 // båten ligger i vannet
      pbPlace(m.position.x, m.position.y, m.position.z, S.hw * 2.5, S.hl * 2.3, m.rotation.y, air ? 70 : 4, air ? 0.75 : 0.95);
    }
  }
  for (let i = pbUsed; i < pbPool.length; i++) pbPool[i].visible = false;
}

// ---------- 2 poengtavle ----------
const psEl = document.createElement('div');
psEl.id = 'proScore';
psEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;display:none;pointer-events:none;font:15px Fredoka,sans-serif;color:#fff';
document.body.appendChild(psEl);
const psCss = document.createElement('style');
psCss.textContent = `
#proScore .ps-wrap { background: rgba(14,16,22,0.82); backdrop-filter: blur(6px); border: 1px solid rgba(255,255,255,0.12); border-radius: 14px; padding: 14px 16px 12px; box-shadow: 0 10px 40px rgba(0,0,0,0.55); }
#proScore .ps-top { display: flex; justify-content: space-between; align-items: baseline; margin: 0 4px 10px; opacity: 0.85; font-size: 14px; letter-spacing: 0.5px; }
#proScore .ps-top b { font-size: 18px; letter-spacing: 1px; opacity: 1; }
#proScore .ps-cols { display: flex; gap: 14px; }
#proScore .ps-team { width: 380px; }
#proScore .ps-head { display: flex; justify-content: space-between; align-items: center; padding: 7px 12px; border-radius: 9px 9px 0 0; font-weight: 700; font-size: 17px; }
#proScore .ps-head .n { font-size: 26px; }
#proScore .bunny .ps-head { background: linear-gradient(90deg, rgba(208,52,44,0.85), rgba(208,52,44,0.35)); }
#proScore .squirrel .ps-head { background: linear-gradient(90deg, rgba(90,138,42,0.9), rgba(90,138,42,0.35)); }
#proScore table { width: 100%; border-collapse: collapse; }
#proScore th { font-size: 11px; font-weight: 600; opacity: 0.55; text-align: right; padding: 4px 8px; letter-spacing: 1px; }
#proScore th.l, #proScore td.l { text-align: left; }
#proScore td { padding: 2px 8px; text-align: right; border-top: 1px solid rgba(255,255,255,0.06); white-space: nowrap; }
#proScore tr:nth-child(even) td { background: rgba(255,255,255,0.03); }
#proScore td.nm { max-width: 170px; overflow: hidden; text-overflow: ellipsis; }
#proScore td.rk { opacity: 0.5; width: 18px; }
#proScore .lv { display: inline-block; min-width: 22px; font-size: 11px; padding: 1px 4px; border-radius: 5px; background: rgba(255,255,255,0.12); text-align: center; margin-right: 5px; }
#proScore .bot { font-size: 10px; opacity: 0.5; margin-left: 4px; }
#proScore tr.me td { background: rgba(255,200,60,0.22) !important; color: #ffe08a; }
#proScore tr.dead td { opacity: 0.5; }
#proScore .ps-foot { text-align: center; font-size: 11px; opacity: 0.45; margin-top: 8px; }
@media (max-width: 820px) { #proScore .ps-team { width: 300px; } #proScore { font-size: 13px !important; } }
`;
document.head.appendChild(psCss);
const PS_MAP = { desert: '🏜️ Ørkenkrigen', jungle: '🌴 Jungelkrigen', castle: '🏰 Klosseslottet', medieval: '⚔️ Ridderborgen', room: '🧸 Kjempe-barnerommet', temple: '🛕 Tempelet', west: '🤠 Ville Vesten', pirate: '🏴‍☠️ Piratbukta', space: '🚀 Verdensrommet', dragon: '🐉 Dragetempelet', farm: '🐔 Zombie-kyllinger', sea: '🐙 Dyphavsbasen', lobby: '🛋️ Loungen' };
let psAt = 0;
function psFrame() {
  const show = PRO_SCORE && joined && keys['Tab'];
  if (!show) { if (psEl.style.display !== 'none') psEl.style.display = 'none'; return; }
  psEl.style.display = 'block';
  const now = performance.now(); if (now - psAt < 250) return; psAt = now;   // tegnes 4 ganger i sekundet
  const lay = currentMap === 'desert' && typeof DESERT !== 'undefined' ? DESERT.LAYOUT : '';
  const mapName = lay === 'refinery' ? '🏭 Oljeraffineriet' : lay === 'city' ? '🏙️ Støvbyen' : (PS_MAP[currentMap] || currentMap);
  const cq = typeof cqState !== 'undefined' && cqState && cqState.t ? cqState : null;
  const tl = Math.max(0, Math.round(timeLeft || 0)), clock = Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0');
  let html = '<div class="ps-wrap"><div class="ps-top"><b>' + mapName + '</b><span>⏱ ' + clock + '</span></div><div class="ps-cols">';
  for (const team of ['bunny', 'squirrel']) {
    const rows = lastBoard.filter(p => p.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    const sc = cq && Array.isArray(cq.t) ? cq.t[team === 'bunny' ? 0 : 1] : score[team];
    html += '<div class="ps-team ' + team + '"><div class="ps-head"><span>' + (team === 'bunny' ? '🐰 ' : '🐿️ ') + TEAM_NAME[team] + ' <span style="opacity:.6;font-size:13px">' + rows.length + '</span></span><span class="n">' + sc + (cq ? ' <span style="font-size:12px;opacity:.7">🎟️</span>' : '') + '</span></div>';
    html += '<table><tr><th class="l">#</th><th class="l">SPILLER</th><th>DRAP</th><th>DØD</th><th>K/D</th></tr>';
    rows.forEach((p, i) => {
      const me = p.id === myId, r = others[p.id];
      const cls = me ? (typeof myClass !== 'undefined' ? myClass : '') : (r && r.cls) || '';
      const icon = currentMap === 'desert' && typeof CLASSES !== 'undefined' && CLASSES[cls] ? CLASSES[cls].icon + ' ' : '';
      const lv = me ? (typeof myLevel === 'function' ? myLevel() : 1) : (r && r.level) || 1;
      const dead = me ? !alive : (r && !r.alive);
      const kd = (p.kills / Math.max(1, p.deaths)).toFixed(1);
      html += '<tr class="' + (me ? 'me' : '') + (dead ? ' dead' : '') + '"><td class="l rk">' + (i + 1) + '</td><td class="l nm"><span class="lv">' + lv + '</span>' + icon + esc(p.name) + (r && r.bot && !/🤖/.test(p.name) ? '<span class="bot">🤖</span>' : '') + '</td><td><b>' + p.kills + '</b></td><td>' + p.deaths + '</td><td>' + kd + '</td></tr>';
    });
    html += '</table></div>';
  }
  html += '</div><div class="ps-foot">Slipp Tab for å lukke</div></div>';
  psEl.innerHTML = html;
  const tall = psEl.firstChild.offsetHeight, wide = psEl.firstChild.offsetWidth;          // mange spillere / lite vindu: krymp tavla så alt får plass
  const k = Math.min(1, innerHeight * 0.94 / Math.max(1, tall), innerWidth * 0.96 / Math.max(1, wide));
  psEl.style.transform = 'translate(-50%,-50%) scale(' + k.toFixed(3) + ')';
}

// ---------- 4 våpen-bilder i drapslisten ----------
// Enkle hvite silhuetter (blokk-stil, som spillet). viewBox 48 x 16, munningen peker mot høyre.
const PF_SVG = {
  rifle:  '<path d="M1 6h9v-2h3v2h18v-1h9v2h7v2h-7v1h-14l-2 5h-4l1-5h-6l-1 3h-4l-1-3h-4z"/>',
  lmg:    '<path d="M1 6h8v-2h4v2h20v-1h7v2h7v2h-7v1h-12v6h-6v-6h-4l-1 3h-4l-1-3h-4zM22 10h2v4h-2z"/>',
  sniper: '<path d="M0 7h9v-1h4v1h22v-1h12v2h-12v1h-16l-2 4h-4l1-4h-4l-1 2h-4l-1-2h-4zM15 3h12v3h-12z"/>',
  pistol: '<path d="M12 4h24v4h-14l-3 7h-6l3-7h-4z"/>',
  rocket: '<path d="M2 6h30v4h-30zM32 5l9 3-9 3zM12 10h3v4h-3zM20 10h3v3h-3z"/>',
  tank:   '<path d="M6 9h30v5h-30zM12 5h14v4h-14zM26 6h20v2h-20zM8 14h2v1h-2zM14 14h2v1h-2zM20 14h2v1h-2zM26 14h2v1h-2zM32 14h2v1h-2z"/>',
  nade:   '<path d="M20 6h8v10h-8zM21 3h6v3h-6zM27 3h5v2h-5z"/>',
  boom:   '<path d="M24 1l3 5 6-3-2 6 6 2-6 2 2 6-6-3-3 5-3-5-6 3 2-6-6-2 6-2-2-6 6 3z"/>',
  fire:   '<path d="M24 1c3 4 7 6 7 10a7 5 0 0 1-14 0c0-3 3-4 3-7 2 1 2 3 3 4 1-2 1-4 1-7z"/>',
  blade:  '<path d="M2 7h28l6 1-6 1h-28zM30 4h3v8h-3zM33 7h10v2h-10z"/>',
  bow:    '<path d="M30 1c6 4 6 10 0 14l-1-1c5-4 5-8 0-12zM4 7h28v2h-28zM2 6l4 2-4 2z"/>',
  crash:  '<path d="M6 8h30v5h-30zM12 4h16v4h-16zM9 13h4v3h-4zM29 13h4v3h-4zM38 3l3 3-3 1 4 3-5-1v3z"/>'
};
function pfKind(d) {
  const w = d.wid || d.weapon || '';
  if (/^(c7|carbine|ak|gun|dart)$/.test(w)) return 'rifle';
  if (/^(minimi|mg42|m60|jeepmg|tankmg|heligun|jetgun)$/.test(w)) return 'lmg';
  if (/^(sniper|sniper50)$/.test(w)) return 'sniper';
  if (w === 'pistol') return 'pistol';
  if (/^(rocket|rpg|bazooka|baz|dvrocket|dvmissile|torpedo)$/.test(w)) return 'rocket';
  if (/^(dvshell|cannon|shell)$/.test(w)) return 'tank';
  if (/^(nade|firepot)$/.test(w)) return 'nade';
  if (/^(c4|mine|wire|mortar|gmlrs|chickboom|barrel|turret)$/.test(w)) return 'boom';
  if (/^(fire|flame|lava)$/.test(w)) return 'fire';
  if (/^(sword|ball|flail|hammer|knife)$/.test(w)) return 'blade';
  if (/^(longbow|crossbow|bow|arrow)$/.test(w)) return 'bow';
  if (/^(crash|ram|train)$/.test(w)) return 'crash';
  return null;
}
if (PRO_FEED_ICONS && typeof addKillfeed === 'function') {
  const addKillfeed0 = addKillfeed;
  addKillfeed = function (d) {
    const kind = d && pfKind(d);
    if (!kind) return addKillfeed0.apply(this, arguments);        // spesielle drap (fersken, kylling, laser …) beholder emojien
    const div = document.createElement('div');
    div.className = 'pf-row';
    const icon = '<svg class="pf-ic" viewBox="0 0 48 16" width="54" height="18" fill="currentColor">' + PF_SVG[kind] + '</svg>';
    div.innerHTML = teamSpan(d.killerTeam, esc(d.killerName)) + ' ' + icon + (d.head ? ' <span class="pf-hs">💀</span>' : '') + ' ' + teamSpan(d.victimTeam, esc(d.victimName));
    if (d.killer === myId || d.victim === myId) div.classList.add('pf-me');
    killfeed.prepend(div);
    while (killfeed.children.length > 5) killfeed.lastChild.remove();
    setTimeout(() => div.remove(), 6000);
  };
  const pfCss = document.createElement('style');
  pfCss.textContent = '#killfeed .pf-row { display: flex; align-items: center; gap: 2px; width: max-content; } #killfeed .pf-ic { color: #f2f2f2; filter: drop-shadow(0 0 2px #000); margin: 0 4px; vertical-align: middle; } #killfeed .pf-hs { font-size: 13px; } #killfeed .pf-me { box-shadow: inset 0 0 0 1px rgba(255,214,90,0.7); }';
  document.head.appendChild(pfCss);
}

// ---------- kobles inn i tegne-løkka ----------
if (typeof renderFrame === 'function') {
  const renderFramePL = renderFrame;
  renderFrame = function () {
    const r = renderFramePL.apply(this, arguments);
    try { pbFrame(); } catch (e) { console.warn('blob', e); }
    try { psFrame(); } catch (e) { console.warn('score', e); }
    return r;
  };
}
