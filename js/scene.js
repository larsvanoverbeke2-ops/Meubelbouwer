/* 3D-weergave met three.js: onderdelen, vijzen en lijm op hun plaats zetten voor elk moment */
'use strict';

const Scene3D = (() => {
  const T = THREE, KLEUR = { multiplex: 0xe3c595, mdf: 0xb8946a, melamine: 0xf2f2ef };
  let ren, scene, cam, host, K = null, groep, mParts = [], mVijs = [], mLijm = [], diag = [], zon, maten, stapMaten, labels;
  const kijk = { az: -35, el: 18, r: 3000, doel: new T.Vector3(0, 500, 0), naar: null };
  const rad = v => v * Math.PI / 180, ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3), deel = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a || 1)));

  function nerf(basis) { /* eenvoudige houtnerf */
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'), k = new T.Color(basis);
    x.fillStyle = '#' + k.getHexString(); x.fillRect(0, 0, 256, 512);
    let z = 7; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const px = rnd() * 256, a = rnd() * 14, f = rnd() * 6; x.strokeStyle = `rgba(110,70,25,${.04 + rnd() * .1})`; x.lineWidth = .5 + rnd() * 2; x.beginPath(); for (let y = 0; y <= 512; y += 16) x.lineTo(px + Math.sin(y / 512 * Math.PI * 2 + f) * a, y); x.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  let hout;
  function nerfRichting(g, size) { /* de nerf loopt langs de langste zijde */
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, as = size.indexOf(Math.max(...size)), v = [0, 0, 0], k = [0, 0, 0];
    for (let i = 0; i < p.count; i++) { v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i); k[0] = n.getX(i); k[1] = n.getY(i); k[2] = n.getZ(i); const vlak = [0, 1, 2].filter(j => Math.abs(k[j]) < .5), l = vlak.includes(as) ? as : vlak[0], d = vlak.find(j => j !== l); u.setXY(i, v[d] / 420 + size[0] * .37, v[l] / 1100 + size[2] * .21); }
  }

  function start(el, lab) {
    host = el; labels = lab;
    ren = new T.WebGLRenderer({ antialias: true, alpha: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    el.prepend(ren.domElement);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(35, 1, 10, 40000);
    scene.add(new T.HemisphereLight(0xffffff, 0xb9b2a6, 1.9));
    zon = new T.DirectionalLight(0xfff4e2, 2.1); zon.position.set(-1600, 3600, 2600); zon.castShadow = true; zon.shadow.mapSize.set(2048, 2048); zon.shadow.bias = -.0004; zon.shadow.normalBias = 3;
    Object.assign(zon.shadow.camera, { left: -2600, right: 2600, top: 2600, bottom: -2600, near: 100, far: 9000 }); scene.add(zon);
    const vloer = new T.Mesh(new T.CircleGeometry(6000, 64), new T.ShadowMaterial({ opacity: .18 })); vloer.rotation.x = -Math.PI / 2; vloer.position.y = -1; vloer.receiveShadow = true; scene.add(vloer);
    const gr = new T.GridHelper(6000, 60, 0x9aa7a0, 0xc9d1cc); gr.material.transparent = true; gr.material.opacity = .35; gr.position.y = -2; scene.add(gr);
    hout = nerf(KLEUR.multiplex);
    bediening(ren.domElement); new ResizeObserver(maat).observe(host); maat();
  }
  function maat() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }

  const schroefGeo = {};
  function vijsGeo(v) {
    const k = [v.d, v.len, v.pen].join(); if (schroefGeo[k]) return schroefGeo[k];
    const r = v.d / 2, p = [];
    if (v.pen) p.push([0, -8], [r, -8], [r, v.len], [0, v.len]);
    else { p.push([0, 0], [r * 1.95, 0], [r, r * 1.6]); for (let y = r * 1.6 + 2; y < v.len - r * 2; y += 2.4) p.push([r, y], [r * .62, y + 1.2]); p.push([0, v.len]); }
    return schroefGeo[k] = new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), 10);
  }

  function schuinFront([w, h, d], c) { /* front met een schuine bovenrand aan de achterkant, als handgreep */
    const g = new T.ExtrudeGeometry(new T.Shape([[-d / 2, -h / 2], [d / 2, -h / 2], [d / 2, h / 2 - c], [d / 2 - c, h / 2], [-d / 2, h / 2]].map(p => new T.Vector2(...p))), { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g;
  }

  function laad(kast) {
    if (groep) { scene.remove(groep); groep.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.dispose()); if (o.geometry && !Object.values(schroefGeo).includes(o.geometry)) o.geometry.dispose(); }); }
    K = kast; groep = new T.Group(); scene.add(groep); labels.innerHTML = '';
    mParts = K.parts.map(p => {
      const metaal = p.soort === 'metaal', g = p.schuin ? schuinFront(p.size, p.schuin) : new T.BoxGeometry(...p.size);
      const m = new T.MeshStandardMaterial({ color: metaal ? 0x8b949b : p.soort === 'blad' ? 0xcbb094 : K.P.kl ? KLEUREN[K.P.kl][1] : K.P.mat === 'multiplex' ? 0xffffff : KLEUR[K.P.mat], roughness: metaal ? .35 : .75, metalness: metaal ? .7 : 0, transparent: true });
      if (!metaal && (K.P.mat === 'multiplex' && !K.P.kl || p.soort === 'blad')) { m.map = hout; nerfRichting(g, p.size); }
      if (p.soort === 'rug') m.color.multiplyScalar(.9);
      const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true;
      const rand = new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color: 0x4d3b22, transparent: true, opacity: .55 })); mesh.add(rand);
      const houder = new T.Group(); houder.add(mesh); groep.add(houder);
      const s = p.scharnier; if (s) { houder.position.set(s.x, 0, s.z); mesh.position.set(p.pos[0] - s.x, p.pos[1], p.pos[2] - s.z); }
      return { p, mesh, rand, houder };
    });
    const staal = new T.MeshStandardMaterial({ color: 0xd9a62e, metalness: .65, roughness: .3 });
    mVijs = K.vijzen.map(v => { const m = new T.Mesh(vijsGeo(v), staal); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...v.dir)); const q = m.quaternion.clone(); groep.add(m); return { v, m, q }; });
    const lm = new T.MeshStandardMaterial({ color: 0xf6f1d6, emissive: 0xd9b84a, emissiveIntensity: .35, roughness: .3 });
    mLijm = K.lijm.map(l => { const m = new T.Mesh(new T.BoxGeometry(...l.size.map(s => Math.max(3, s))), lm); groep.add(m); return { l, m }; });
    diag = K.stappen.flatMap((q, i) => {
      if (!q.diag) return []; const [B, p, H, z] = q.diag, x = q.kast === undefined ? 0 : K.ox[q.kast] + K.kier[q.kast], g = new T.BufferGeometry().setFromPoints([[x - B / 2, p, z], [x + B / 2, H, z], [x + B / 2, p, z], [x - B / 2, H, z]].map(a => new T.Vector3(...a)));
      const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xd0342c })); l.userData.s = i + 1; groep.add(l); return [l];
    });
    const zk = zon.shadow.camera; zk.right = zk.top = Math.max(2600, K.P.B * .8); zk.left = zk.bottom = -zk.right; zk.updateProjectionMatrix();
    const { B, D, wb } = K.P, H = K.P.H + (wb || 0), zt = D / 2 + 90 + (K.n > 1 ? B * .13 : 0), a = (x, y) => [new T.Vector3(...x), new T.Vector3(...y)];
    const pts = [...a([-B / 2, 0, zt], [B / 2, 0, zt]), ...a([B / 2 + 90, 0, D / 2], [B / 2 + 90, H, D / 2]), ...a([B / 2 + 90, 0, -D / 2], [B / 2 + 90, 0, D / 2])];
    if (K.n > 1) K.ox.forEach(x => pts.push(...a([x - K.w / 2 + 12, 0, D / 2 + 90], [x + K.w / 2 - 12, 0, D / 2 + 90])));
    maten = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x1f5f4a })); groep.add(maten);
    stapMaten = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x1f5f4a, depthTest: false, transparent: true })); stapMaten.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * MAXPUNT), 3).setUsage(T.DynamicDrawUsage));
    stapMaten.frustumCulled = false; stapMaten.renderOrder = 5; stapMaten.visible = false; stapMaten.userData.txt = []; groep.add(stapMaten);
    maten.userData.txt = [[`${B} mm`, [0, 0, zt]], [`${H} mm`, [B / 2 + 90, H / 2, D / 2]], [`${D} mm`, [B / 2 + 90, 0, 0]], ...(K.n > 1 ? K.ox.map(x => [`${K.w} mm`, [x, 0, D / 2 + 90]]) : [])];
  }

  /* maatlijnen bij de onderdelen van de huidige stap: lengte, breedte en de hoogte vanaf de vloer */
  const MAXPUNT = 600;
  function tekenMaten(aan) {
    const st = staat && staat.s ? K.stappen[staat.s - 1] : null; stapMaten.visible = !!(aan && st && staat.t > .3 && !st.samen); const txt = stapMaten.userData.txt = []; if (!stapMaten.visible) return;
    const pts = [], k = Math.min(1.6, Math.max(.35, kijk.r / 3000)), kant = [0, 1, 2].map(i => cam.position.getComponent(i) >= kijk.doel.getComponent(i) ? 1 : -1), gez = new Set(), wp = new T.Vector3();
    const lijn = (a, b, as, tik, t) => { /* lijn van a naar b met streepjes op de einden */ if (pts.length + 6 > MAXPUNT) return; const u = [0, 0, 0]; u[tik] = 16 * k; const q = (p, s) => p.map((v, i) => v + s * u[i]); pts.push(a, b, q(a, 1), q(a, -1), q(b, 1), q(b, -1)); txt.push([t, a.map((v, i) => (v + b[i]) / 2)]); };
    staat.nu.forEach(({ p, mesh }) => {
      const naam = p.naam.replace(/ (links|rechts)$/, ''), sleutel = naam + (p.soort === 'blad' ? p.id : ''); if (!p.maat || gez.has(sleutel) || !mesh.visible || mesh.material.opacity < .9) return; gez.add(sleutel);
      const c = mesh.getWorldPosition(wp).toArray(), [l, b, d] = [0, 1, 2].sort((i, j) => p.size[j] - p.size[i]);
      [[l, b], [b, l]].forEach(([as, opzij]) => { const a = [...c]; a[opzij] += kant[opzij] * (p.size[opzij] / 2 + 45 * k); a[d] += kant[d] * p.size[d] / 2; const e = [...a]; a[as] -= p.size[as] / 2; e[as] += p.size[as] / 2; lijn(a, e, as, opzij, `${mm(p.size[as])} mm`); });
    });
    /* op welke hoogte komt het? zelfde maat als in de tekst: midden van de plaat, of onderkant bij verstelbare planken */
    const op = staat.nu.filter(q => /^(Kastbodem|Vaste plank|Bovenkant|Verstelbare plank|Ladegeleider)$/.test(q.p.naam) && q.mesh.visible && q.mesh.material.opacity >= .9);
    if (op.length) {
      const x = (st.kast === undefined ? 0 : K.ox[st.kast] + (staat.s < K.join ? K.kier[st.kast] : 0)) - kant[0] * (K.w / 2 + 70 * k), z = K.P.D / 2, hs = [...new Set(op.map(q => Math.round((q.p.pos[1] - (q.p.naam === 'Verstelbare plank' ? q.p.size[1] / 2 : 0)) * 10) / 10))].sort((a, b) => a - b);
      pts.push([x, 0, z], [x, hs[hs.length - 1], z], [x - 16 * k, 0, z], [x + 16 * k, 0, z]); hs.forEach(y => { if (pts.length + 2 > MAXPUNT) return; pts.push([x - 16 * k, y, z], [x + 16 * k, y, z]); txt.push([`op ${mm(y)} mm`, [x, y, z]]); });
    }
    const at = stapMaten.geometry.attributes.position; pts.forEach((p, i) => at.setXYZ(i, ...p)); at.needsUpdate = true; stapMaten.geometry.setDrawRange(0, pts.length);
  }

  /* rustpositie van een onderdeel op stap s, met overgang tijdens die stap */
  function verschuiving(p, s, e) {
    const tr = p.track; if (!tr.length) return [0, 0, 0];
    let i = -1; tr.forEach((q, j) => { if (q.s <= s) i = j; }); if (i < 0) return tr[0].off;
    if (tr[i].s === s && i > 0) return tr[i].off.map((v, j) => tr[i - 1].off[j] + (v - tr[i - 1].off[j]) * e);
    return tr[i].off;
  }

  /* losse kasten staan uit elkaar tot de stap waarin ze verbonden worden */
  const gat = (o, s, t) => K.join && o.kast !== undefined && s <= K.join ? K.kier[o.kast] * (s < K.join ? 1 : 1 - ease(deel(t, .05, .55))) : 0;

  /* lades en deuren openen in het overzicht: elk onderdeel van een lade of deur heeft dezelfde sleutel */
  const stand = new Map(); let laatste = null, naOpenen = null;
  const sleutel = p => p.lade !== undefined ? `${p.kast || 0}|L${p.lade}` : p.scharnier ? `${p.kast || 0}|D${Math.round(p.scharnier.x)}|${p.scharnier.s}` : null;
  const zetOpen = (k, doel) => { const q = stand.get(k) || { nu: 0 }; q.doel = doel; stand.set(k, q); };
  const isOpen = () => [...stand.values()].some(q => q.doel);
  const allesOpen = aan => { laatste = null; new Set(mParts.map(q => sleutel(q.p)).filter(Boolean)).forEach(k => zetOpen(k, aan ? 1 : 0)); };
  const sluit = () => { stand.clear(); laatste = null; };
  const straal = new T.Raycaster(), muis = new T.Vector2();
  function raak(e) { /* welke lade of deur ligt onder de muis? */
    if (!staat || !staat.over || staat.x) return null; const r = ren.domElement.getBoundingClientRect(); muis.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); straal.setFromCamera(muis, cam);
    const t = straal.intersectObjects(mParts.filter(q => q.mesh.visible).map(q => q.mesh), false)[0]; return t ? sleutel(mParts.find(q => q.mesh === t.object).p) : null;
  }
  function klik(e) {
    const k = raak(e); if (!k) return; const open = !(stand.get(k) || {}).doel; zetOpen(k, open ? 1 : 0); laatste = open ? k : laatste === k ? null : laatste;
    if (open && k.includes('|L') && kijk.el < 32) kijk.naar = { az: kijk.az, el: 32, r: kijk.r, doel: kijk.doel.clone() }; /* wat hoger kijken, zodat je in de lade ziet */
    if (naOpenen) naOpenen();
  }

  /* s = 0: overzicht (explosie x, openen); s >= 1: bouwstap met tijd t van 0 tot 1 */
  function pose(s, t, { x = 0, open = false, schim = false, afm = true, maat: toonMaat = false } = {}) {
    const over = s === 0, nu = mParts.filter(q => q.p.stap === s), heeftV = mVijs.some(q => q.v.stap === s && !q.v.eerst), heeftL = mLijm.some(q => q.l.stap === s);
    const a = heeftL ? .2 : .03, b = heeftV ? .68 : 1, e = ease(deel(t, .05, .85)), off = {}, c = [0, K.P.H / 2, 0];
    mParts.forEach(q => {
      const { p, mesh, rand, houder } = q, w = p.scharnier, o = over && open ? (stand.get(sleutel(p)) || { nu: 0 }).nu : 0; let i = nu.indexOf(q), dx = [0, 0, 0], op = 1, zicht = true, hoek = 0;
      if (over) { dx = p.pos.map((v, j) => (j === 1 ? v * .55 : v - c[j]) * x * 1.1); if (p.soort === 'rug' && p.lade === undefined) dx[2] -= 350 * x; if (w || p.naam === 'Ladefront' || p.soort === 'metaal') dx[2] += 450 * x * (p.naam === 'Hoekijzer' ? 0 : 1); if (p.soort === 'blad') dx[1] += 260 * x; if (p.lade !== undefined) dx[2] += (p.schuif || 0) * o * (1 - x) + 300 * x; if (w) hoek = -w.s * -1 * rad(105) * o * (1 - x); }
      else {
        zicht = p.stap <= s; dx = verschuiving(p, s, e);
        const gx = gat(p, s, t);
        if (i >= 0) { if (p.mee) i = nu.findIndex(z => z.p.id === p.mee); const n = nu.length, st = (b - a) / (n + .6), v = ease(deel(t, a + st * i, a + st * (i + 1.6))); op = Math.min(1, v * 2.5); zicht = v > 0; dx = dx.map((d, j) => d + p.van[j] * 520 * (1 - v)); if (w) hoek = w.s * rad(80) * (1 - v) * .9; }
        if (zicht && i < 0 && K.stappen[s - 1].doorkijk) op = .2; /* doorkijken naar vijzen en hoekijzers aan de binnenkant */
        if (!zicht && schim) { zicht = true; op = .07; dx = verschuiving(p, 999, 1); }
        dx = [dx[0] + gx, dx[1], dx[2]];
      }
      off[p.id] = dx; mesh.visible = zicht; if (!zicht) return;
      if (w) { houder.position.set(w.x + dx[0], dx[1], w.z + dx[2]); houder.rotation.y = hoek; } else mesh.position.set(p.pos[0] + dx[0], p.pos[1] + dx[1], p.pos[2] + dx[2]);
      mesh.material.opacity = op; mesh.material.depthWrite = op > .5; mesh.castShadow = op > .5;
      const actief = !over && i >= 0 && op > .5; rand.material.color.set(actief ? 0xd9480f : 0x4d3b22); rand.material.opacity = op === .2 ? .4 : op < .5 ? .12 : actief ? 1 : .5;
      mesh.material.emissive.set(actief ? 0x5a2300 : 0); mesh.material.emissiveIntensity = actief ? .45 : 0;
    });
    const vn = mVijs.filter(q => q.v.stap === s);
    mVijs.forEach(q => {
      const { v, m } = q; let d = [0, 0, 0], k = 1; m.scale.setScalar(1); m.visible = over ? x === 0 : v.stap <= s; if (!m.visible) return;
      if (v.volg) d = off[v.volg] || d; else if (!over) d = [gat(v, s, t), 0, 0];
      if (!over && v.stap === s) { const i = vn.indexOf(q), n = vn.length, [f, g] = v.eerst ? [0, .3] : [b, .99], w = (g - f) / (1 + Math.min(n, 12) * .12), st = (g - f - w) / Math.max(1, n - 1); k = deel(t, f + st * i, f + st * i + w); if (k <= 0) { m.visible = false; return; } k = ease(k); }
      m.position.set(...v.pos.map((z, j) => z + d[j] - v.dir[j] * 150 * (1 - k)));
      m.scale.setScalar(1 + 2.2 * (1 - k));
      m.quaternion.copy(q.q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), v.pen ? 0 : (1 - k) * 40));
    });
    mLijm.forEach(({ l, m }) => { m.visible = !over && l.stap === s && t < .97 && !K.stappen[s - 1].samen; if (!m.visible) return; const d = l.volg ? off[l.volg] : [gat(l, s, t), 0, 0], g = ease(deel(t, 0, .18)); m.position.set(...l.pos.map((z, j) => z + d[j])); const as = l.size.indexOf(Math.max(...l.size)); m.scale.set(1, 1, 1).setComponent(as, Math.max(.01, g)); });
    diag.forEach(l => l.visible = l.userData.s === s && t > .5);
    const st = over ? null : K.stappen[s - 1];
    const hoog = K.P.H + (over ? K.P.wb || 0 : 0), mp = maten.geometry.attributes.position; /* tijdens het bouwen ligt het werkblad er nog niet op */
    if (mp.getY(3) !== hoog) { mp.setY(3, hoog); mp.needsUpdate = true; maten.userData.txt[1] = [`${hoog} mm`, [K.P.B / 2 + 90, hoog / 2, K.P.D / 2]]; }
    maten.visible = over ? afm && x === 0 : toonMaat && st.kast === undefined && s !== K.join && !nu.some(q => q.p.maat) && !st.samen; staat = { s, t, over, nu, toonMaat, x };
  }
  let staat = null;

  function tekenLabels(aan) {
    const L = []; if (aan && staat) {
      if (maten.visible) maten.userData.txt.forEach(([t, p]) => L.push([t, new T.Vector3(...p), 'maat']));
      if (staat.over && laatste && !staat.x && stand.get(laatste) && stand.get(laatste).nu > .6) { const q = mParts.find(q => q.p.binnen && sleutel(q.p) === laatste); if (q) L.push([`Binnenmaat<small>${q.p.binnen} mm</small>`, q.mesh.getWorldPosition(new T.Vector3()), '']); }
      if (stapMaten.visible) stapMaten.userData.txt.forEach(([t, p]) => L.push([t, new T.Vector3(...p), 'maat']));
      if (!staat.over && staat.t > .3) { const gez = new Set(); staat.nu.forEach(q => { if (gez.has(q.p.naam) || q.p.dubbel || q.p.naam === 'Greep' || !q.mesh.visible || q.mesh.material.opacity < .9) return; gez.add(q.p.naam); L.push([q.p.naam.replace(/ (links|rechts)$/, '') + (q.p.maat && staat.toonMaat ? `<small>${q.p.maat} mm</small>` : ''), q.mesh.getWorldPosition(new T.Vector3()), '']); }); }
    }
    while (labels.children.length < L.length) labels.append(document.createElement('div'));
    const vak = [], wijk = staat && !staat.over;
    [...labels.children].forEach((e, i) => { if (!L[i]) { e.hidden = true; return; } const v = L[i][1].project(cam); e.hidden = v.z > 1; if (e.dataset.t !== L[i][0]) { e.innerHTML = L[i][0]; e.dataset.t = L[i][0]; } e.className = L[i][2]; const x = (v.x + 1) / 2 * host.clientWidth; let y = (1 - v.y) / 2 * host.clientHeight;
      if (wijk && !e.hidden) { /* labels die elkaar raken schuiven uit elkaar */ const w = e.offsetWidth / 2, h = e.offsetHeight / 2, y0 = y, raakt = () => vak.find(q => Math.abs(q[0] - x) < q[2] + w + 2 && Math.abs(q[1] - y) < q[3] + h + 2); let b; for (let k = 0; k < 8 && (b = raakt()); k++) y = b[1] + b[3] + h + 3; if (raakt()) y = y0; vak.push([x, y, w, h]); }
      e.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`; });
  }

  function afstand(extra, B) { const { H, D } = K.P, h = Math.max(H, 500) * 1.12, w = Math.hypot(B, D) * 1.15, f = Math.tan(rad(cam.fov / 2)); return Math.max(h / 2 / f, w / 2 / f / cam.aspect) * extra + D / 2; }
  function richt(s, snel, fase = 0) {
    if (!K) return; /* nog geen kast die kan */
    const { H } = K.P, st = s ? K.stappen[s - 1] : null, naad = st && s === K.join && fase, een = st && st.kast !== undefined, B = een || naad ? K.w : K.P.B + (st && s === K.join ? KIER * .6 * K.n : 0), dxk = naad ? (1 - K.n / 2) * K.w : een ? K.ox[st.kast] + (s < K.join ? K.kier[st.kast] : 0) : 0, lades = st && mParts.some(q => q.p.track.length && (q.p.stap === s || q.p.track.some(x => x.s === s && x.off[2])));
    const hk = st && (fase && st.kijk2 || st.kijk), z = lades ? K.P.D * .6 : 0, n = { az: st ? hk[0] : 30, el: st ? hk[1] : 16, r: afstand(lades ? 1.75 : naad ? .95 : fase === 2 ? 1.9 : 1.3, B), doel: new T.Vector3(dxk, H * (fase === 2 ? .72 : .48), z) };
    while (n.az - kijk.az > 180) kijk.az += 360; while (n.az - kijk.az < -180) kijk.az -= 360;
    if (snel) { Object.assign(kijk, { az: n.az, el: n.el, r: n.r, naar: null }); kijk.doel.copy(n.doel); } else kijk.naar = n;
  }
  function camera(dt) {
    stand.forEach(q => q.nu += (q.doel - q.nu) * (1 - Math.exp(-dt * 5)));
    if (kijk.naar) { const k = 1 - Math.exp(-dt * 3.2), n = kijk.naar; ['az', 'el', 'r'].forEach(q => kijk[q] += (n[q] - kijk[q]) * k); kijk.doel.lerp(n.doel, k); if (Math.abs(n.az - kijk.az) + Math.abs(n.r - kijk.r) < .3) kijk.naar = null; }
    const e = rad(kijk.el), a = rad(kijk.az); cam.position.set(kijk.doel.x + kijk.r * Math.sin(a) * Math.cos(e), kijk.doel.y + kijk.r * Math.sin(e), kijk.doel.z + kijk.r * Math.cos(a) * Math.cos(e)); cam.lookAt(kijk.doel); cam.updateMatrixWorld();
  }
  function bediening(el) {
    const P = new Map(); let d0 = 0, begin = null;
    el.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); kijk.naar = null; d0 = 0; begin = P.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null; });
    el.addEventListener('pointermove', e => {
      const v = P.get(e.pointerId); if (!v) { el.style.cursor = raak(e) ? 'pointer' : ''; return; } if (begin && Math.hypot(e.clientX - begin[0], e.clientY - begin[1]) < 6) return; begin = null; const dx = e.clientX - v[0], dy = e.clientY - v[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) kijk.r = Math.min(20000, Math.max(300, kijk.r * d0 / d)); d0 = d; return; }
      if (e.buttons & 2 || e.shiftKey) { const k = kijk.r / host.clientHeight * .63, a = rad(kijk.az); kijk.doel.x -= dx * k * Math.cos(a); kijk.doel.z += dx * k * Math.sin(a); kijk.doel.y += dy * k; }
      else { kijk.az -= dx * .4; kijk.el = Math.min(88, Math.max(-60, kijk.el + dy * .35)); }
    });
    ['pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, e => { P.delete(e.pointerId); d0 = 0; if (begin && n === 'pointerup') klik(e); begin = null; }));
    el.addEventListener('wheel', e => { e.preventDefault(); kijk.naar = null; kijk.r = Math.min(20000, Math.max(300, kijk.r * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const teken = lab => { tekenMaten(staat && staat.toonMaat); ren.render(scene, cam); tekenLabels(lab); };

  /* afbeelding van elke stap voor de afdruk */
  function fotos(w = 900, h = 640) {
    const oud = { ...kijk, doel: kijk.doel.clone() }, pr = ren.getPixelRatio(), uit = [];
    ren.setPixelRatio(1); ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    for (let s = 0; s <= K.stappen.length; s++) { pose(s, .995, { afm: false }); tekenMaten(false); richt(s, true, 1); camera(0); ren.render(scene, cam); uit.push(ren.domElement.toDataURL('image/png')); }
    Object.assign(kijk, oud); kijk.doel.copy(oud.doel); ren.setPixelRatio(pr); maat(); return uit;
  }
  return { start, laad, isOpen, allesOpen, sluit, bijOpenen: f => naOpenen = f, heeft2: s => s > 0 && !!K.stappen[s - 1].kijk2, pose, richt, camera, teken, fotos };
})();
