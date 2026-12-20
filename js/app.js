/* Bediening: afmetingen, stappenspeler, lijsten en afdruk */
'use strict';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let P, K, stap = 0, t = 1, speelt = false, tab = 'stap', x = 0, klaar3D = true;
const opt = { schim: false, volg: true, maten: true };
try { opt.maten = localStorage.getItem('meubelbouwer-maten') !== 'nee'; } catch (e) { }

/* ---- bewaren: in de browser en in de link ---- */
const LET = { b: 'boekenkast', d: 'deurkast', l: 'ladekast' }, VAST = ['B', 'H', 'D', 'p', 't', 'tb', 'mat', 'pl', 'pb', 'pm', 'wb', 'wv', 'wz', 'lb', 'gr', 'lt', 'll', 'kl'];
let eigenPlaat = false, nr = 0, info = ''; /* gekozen deel en melding over het aantal delen */
const deelCode = d => d.model[0] + (d.lades !== undefined ? d.lades : d.planken + (d.verstel ? 'v' : 'f')) + (d.schot ? 's' : '');
function leesDeel(c) { const m = /^([bdl])(\d{1,2})([vf]?)(s?)$/.exec(c); if (!m) return null; const d = { model: LET[m[1]] }; if (m[1] === 'l') d.lades = +m[2]; else { d.planken = +m[2]; d.verstel = m[3] === 'v'; } if (m[4]) d.schot = true; return d; }
function lees() {
  try {
    if (location.hash.length > 3) {
      const q = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
      if (q.delen) { const d = q.delen.split('.').map(leesDeel).filter(Boolean); if (d.length) return { ...q, delen: d }; }
      if (q.model) { if (q.verstel !== undefined) q.verstel = q.verstel === 'true'; return q; }
    }
  } catch (e) { }
  try { const q = JSON.parse(localStorage.getItem('meubelbouwer')); if (q) return q; } catch (e) { }
  return geheelStd('boekenkast');
}
const std = m => ({ ...(m === 'greeploos' ? greeploos() : geheelStd(m)), pl: P.pl, pb: P.pb, pm: P.pm }); /* nieuw ontwerp, met de platen die je al koos */
const hash = () => '#' + new URLSearchParams([...VAST.map(k => [k, P[k]]), ['delen', P.delen.map(deelCode).join('.')]]);
function bewaar() { try { localStorage.setItem('meubelbouwer', JSON.stringify(P)); } catch (e) { } history.replaceState(null, '', hash()); }

function zet(q, aantal) {
  const s = schoonGeheel(q, aantal); P = s.P; info = s.info; nr = Math.min(nr, P.delen.length - 1);
  const n = bouwGeheel(P); $('fout').hidden = !n.fout; $('fout').textContent = n.fout || '';
  $('speler').inert = !!n.fout; $('labels').hidden = !!n.fout;
  toonVelden(); bewaar();
  if (n.fout) { $('letop').innerHTML = ''; $('inhoud').innerHTML = `<p>${esc(n.fout)}</p>`; speelt = false; knoppen(); return; }
  K = n; toonTip(); $('letop').innerHTML = [info, ...K.let_op].filter(Boolean).map(v => `<p>${esc(v)}</p>`).join('');
  speelt = false; if (klaar3D) Scene3D.laad(K); ga(0); maakBalk();
}

/* ---- instellingen ---- */
function toonVelden() {
  const d = P.delen[nr], n = P.delen.length, g = grenzen(P.delen), eigen = eigenPlaat || !PLATEN.some(([a, b]) => a === P.pl && b === P.pb), focus = document.activeElement && document.activeElement.name;
  $('delen').innerHTML = n > 1 ? P.delen.map((_, i) => `<button data-nr="${i}" class="${i === nr ? 'aan' : ''}" aria-pressed="${i === nr}">Kast ${i + 1}</button>`).join('') + '<button class="alle" data-alle="1">Maak alle delen zoals kast ' + (nr + 1) + '</button>' : '';
  $('modellen').innerHTML = Object.entries(MODELLEN).map(([k, m]) => `<button data-m="${k}" class="${k === d.model && !(k === 'ladekast' && P.gr) ? 'aan' : ''}" aria-pressed="${k === d.model}">${m.naam}<small>${m.uitleg}</small></button>`).join('') + `<button data-m="greeploos" class="${d.model === 'ladekast' && P.gr ? 'aan' : ''}">Ladekast zonder grepen<small>Schuine rand als handgreep</small></button>`;
  const num = (k, t, v, [a, b], s = 10) => `<label>${t}<input type="number" name="${k}" value="${v}" min="${a}" max="${b}" step="${s}" inputmode="numeric"></label>`;
  const kies = (k, t, op, c = '') => `<label class="${c}">${t}<select name="${k}">${op.map(([v, q]) => `<option value="${v}"${String(v) === String(P[k]) ? ' selected' : ''}>${q}</option>`).join('')}</select></label>`;
  $('velden').innerHTML = (n > 1 ? `<h3>Kast ${nr + 1}</h3>` : '') + (d.lades === undefined ? num('planken', 'Aantal planken', d.planken, LIMP.planken, 1) + `<label class="vink"><input type="checkbox" name="verstel"${d.verstel ? ' checked' : ''}>Verstelbaar</label>` : num('lades', d.schot ? 'Lades per rij' : 'Aantal lades', d.lades, LIMP.lades, 1)) +
    (P.B / n > MODELLEN[d.model].enkel ? `<label class="vink breed"><input type="checkbox" name="schot"${d.schot ? ' checked' : ''}>${d.lades === undefined ? 'Tussenschot in het midden' : 'Tussenschot (2 rijen lades)'}</label>` : '') +
    '<h3>Hele kast</h3>' + num('B', 'Totale breedte (mm)', P.B, [g.B[0], g.B[1] * MAXDELEN]) + num('aantal', 'Aantal delen', n, [1, MAXDELEN], 1) + num('H', P.wb ? 'Hoogte zonder blad' : 'Hoogte (mm)', P.H, g.H) + num('D', P.delen.every(x => x.model === 'boekenkast') ? 'Diepte (mm)' : 'Diepte zonder front', P.D, g.D) +
    num('p', 'Hoogte plint (mm)', P.p, LIMP.p) + kies('t', 'Plaatdikte', DIKTES.map(v => [v, v + ' mm'])) + kies('tb', 'Dikte rug', RUG.map(v => [v, v + ' mm'])) + (P.delen.some(x => x.model === 'ladekast') ? kies('lb', 'Ladebodem', BODEM.map(v => [v, v ? v + ' mm' : 'Auto'])) + kies('lt', 'Dikte ladebak', [[0, P.t + ' mm'], [12, '12 mm']]) + kies('ll', 'Lengte lades', [[0, 'Als geleider'], [1, 'Maximaal']]) : '') +
    (P.delen.some(x => x.model !== 'boekenkast') ? kies('gr', 'Grepen', [[0, 'Met'], [1, 'Zonder']]) : '') + kies('kl', 'Kleur', KLEUREN.map(([v], i) => [i, v])) + kies('mat', 'Materiaal', Object.entries(MAT).map(([k, m]) => [k, m.naam]), 'breed') +
    '<h3>Platen die je koopt</h3>' + `<label class="breed">Maat van de platen<select name="plaat"><option value="mix"${!eigen && P.pm ? ' selected' : ''}>Mix van alle paneelmaten</option>${PLATEN.map(([a, b]) => `<option value="${a}x${b}"${!eigen && !P.pm && a === P.pl && b === P.pb ? ' selected' : ''}>${a} x ${b} mm</option>`).join('')}<option value="eigen"${eigen ? ' selected' : ''}>Eigen maat</option></select></label>` + (eigen ? num('pl', 'Lengte plaat (mm)', P.pl, PLAATLIM.pl) + num('pb', 'Breedte plaat (mm)', P.pb, PLAATLIM.pb) : '') + (P.pm ? `<p class="mut breed">Het zaagplan kiest zelf de beste mix van deze maten:<br>${Object.entries(PANELEN).map(([l, b]) => `${l} x ${b.join(', ')}`).join('<br>')}${P.t === PANEELDIKTE ? '' : ` Die mix geldt enkel voor panelen van ${PANEELDIKTE} mm dik.`}</p>` : '') +
    '<h3>Werkblad</h3>' + kies('wb', 'Werkblad op de kast', BLAD.map(v => [v, v ? v + ' mm dik' : 'Geen']), 'breed') + (P.wb ? num('wv', 'Oversteek voor (mm)', P.wv, OVERSTEEK, 5) + num('wz', 'Oversteek opzij (mm)', P.wz, OVERSTEEK, 5) : '');
  if (focus) { const f = $('velden').querySelector(`[name="${focus}"]`); if (f) f.focus(); }
}
function toonTip() { /* geleiders gaan per 50 mm: zeg hoeveel dieper de kast moet zijn voor diepere lades */
  const q = !$('speler').inert && K && K.tip; if (!q) return;
  const hoog = grenzen(P.delen).D[1], verder = q.D && q.D <= hoog, voor = P.t + (P.delen.some(d => d.model === 'deurkast') ? 2 : 0);
  $('velden').querySelector('[name=D]').closest('label').insertAdjacentHTML('afterend', `<div class="tip breed">Met front is je kast <b>${P.D + voor} mm</b> diep${P.wb && P.wv ? `, en ${P.D + voor + P.wv} mm met het werkblad` : ''}. Je lades zijn binnenin <b>${mm(q.nu)} mm</b> diep.${q.door ? `<button type="button" data-door="1">Lades tot achteraan: ${mm(q.door)} mm</button>` : ''}${verder ? `<p>Geleiders gaan per 50 mm. ${q.reden}</p><button type="button" data-diep="${Math.ceil(q.D)}">Kast ${Math.ceil(q.D)} mm diep: lades ${mm(q.dan)} mm</button>` : ''}</div>`);
}
$('velden').onclick = e => { const b = e.target.closest('[data-diep]'); if (b) zet({ ...P, D: +b.dataset.diep }); if (e.target.closest('[data-door]')) zet({ ...P, ll: 1 }); };
$('delen').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.alle) zet({ ...P, delen: P.delen.map(() => ({ ...P.delen[nr] })) }); else { nr = +b.dataset.nr; toonVelden(); toonTip(); } };
$('modellen').onclick = e => {
  const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m, nu = P.delen[nr].model;
  if (m === 'greeploos') { if (nu === 'ladekast') return zet({ ...P, gr: 1 }); return zet(P.delen.length === 1 ? std('greeploos') : { ...P, gr: 1, delen: P.delen.map((d, i) => i === nr ? { ...deelStd('ladekast'), lades: 3 } : d) }); }
  if (m === nu) { if (m === 'ladekast' && P.gr) zet({ ...P, gr: 0 }); return; }
  if (P.delen.length === 1) zet({ ...std(m), t: P.t, tb: P.tb, mat: P.mat, wb: P.wb, wv: P.wv, wz: P.wz, lb: P.lb, gr: P.gr, lt: P.lt, ll: P.ll, kl: P.kl }); else zet({ ...P, delen: P.delen.map((d, i) => i === nr ? deelStd(m) : d) });
};
$('velden').onsubmit = e => e.preventDefault();
$('velden').onchange = e => {
  const i = e.target, v = i.type === 'checkbox' ? i.checked : i.value;
  if (i.name === 'aantal') return zet(P, +v || 1);
  if (i.name === 'B' && P.delen.length === 1 && voorstel(+v, P.delen) > 1) { const n = voorstel(+v, P.delen); zet({ ...P, B: v }, n); info = `Ik heb de kast in ${n} delen verdeeld. Kies zelf een ander aantal als je dat liever hebt.`; $('letop').insertAdjacentHTML('afterbegin', `<p>${esc(info)}</p>`); return; }
  if (i.name === 'plaat') { eigenPlaat = v === 'eigen'; const [pl, pb] = eigenPlaat ? [P.pl, P.pb] : v === 'mix' ? [2500, 800] : v.split('x'); return zet({ ...P, pl, pb, pm: v === 'mix' ? 1 : 0 }); }
  if (VAST.includes(i.name)) return zet({ ...P, [i.name]: v });
  zet({ ...P, delen: P.delen.map((d, j) => j === nr ? { ...d, [i.name]: v } : d) });
};

/* ---- nieuw project: de vorige kast blijft bewaard tot je ze terugzet of weer opnieuw begint ---- */
let vorige = null; try { vorige = JSON.parse(localStorage.getItem('meubelbouwer-vorige')); } catch (e) { }
const leeg = () => JSON.stringify(P) === JSON.stringify(schoonGeheel(std('boekenkast')).P);
function bewaarVorige(q) { vorige = q; $('terug').hidden = !q; try { q ? localStorage.setItem('meubelbouwer-vorige', JSON.stringify(q)) : localStorage.removeItem('meubelbouwer-vorige'); } catch (e) { } }
function begin(q) { nr = 0; tab = 'stap'; x = 0; if (klaar3D) Scene3D.sluit(); zet(q); if (klaar3D) Scene3D.richt(0); }
let meldTijd; const meld = s => { $('melding').textContent = s; clearTimeout(meldTijd); meldTijd = setTimeout(() => $('melding').textContent = '', 7000); };
$('nieuw').onclick = () => { const al = leeg(); if (!al) bewaarVorige(P); begin(std('boekenkast')); meld(al ? 'Dit is al een nieuw project. Kies hieronder een model en vul je maten in.' : 'Nieuw project gestart. Je vorige kast krijg je terug met Ongedaan maken.'); };
$('terug').onclick = () => { if (!vorige) return; const q = vorige; bewaarVorige(leeg() ? null : P); begin(q); meld('Je vorige kast staat terug.'); };
$('terug').hidden = !vorige;

/* ---- speler ---- */
function ga(s, begin = false) { stap = Math.max(0, Math.min(K.stappen.length, s)); t = begin ? 0 : 1; if (stap) { x = 0; if (klaar3D) Scene3D.sluit(); } if (opt.volg && klaar3D) Scene3D.richt(stap); knoppen(); opties(); inhoud(); }
function knoppen() {
  $('speel').textContent = speelt ? 'Pauze' : stap && (stap < K.stappen.length || t < 1) ? 'Verder' : stap ? 'Opnieuw' : 'Bouw de kast';
  $('vorige').disabled = stap === 0; $('volgende').disabled = K && stap === K.stappen.length && t >= 1;
}
function maakBalk() { $('balk').innerHTML = K.stappen.map((s, i) => `<button data-s="${i + 1}" title="${i + 1}. ${esc(s.titel)}" aria-label="Stap ${i + 1}: ${esc(s.titel)}"><i><b></b></i></button>`).join(''); }
$('balk').onclick = e => { const b = e.target.closest('[data-s]'); if (b) ga(+b.dataset.s, true), speelEen(); };
let een = false;
const speelEen = () => { speelt = true; een = true; knoppen(); };
$('speel').onclick = () => { if (speelt) speelt = false; else { een = false; speelt = true; if (stap === 0 || (stap === K.stappen.length && t >= 1)) ga(1, true); else if (t >= 1) ga(stap + 1, true); } knoppen(); };
$('volgende').onclick = () => { if (stap < K.stappen.length) { ga(stap + 1, true); speelEen(); } else { t = 1; speelt = false; knoppen(); } };
$('vorige').onclick = () => { speelt = false; ga(stap - 1); };
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) && e.key === ' ' || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') $('volgende').click(); if (e.key === 'ArrowLeft') $('vorige').click(); if (e.key === ' ') { e.preventDefault(); $('speel').click(); } });

function opties() {
  const lade = P.delen.some(d => d.model === 'ladekast'), deur = P.delen.some(d => d.model === 'deurkast'), kan = klaar3D && (lade || deur);
  $('opties').innerHTML = stap === 0 ? `<label>Uit elkaar<input type="range" id="explosie" min="0" max="100" value="${x * 100}"></label>${kan ? `<button id="open">${Scene3D.isOpen() ? 'Alles sluiten' : 'Alles openen'}</button><span class="tip">Klik op een ${[lade && 'lade', deur && 'deur'].filter(Boolean).join(' of ')} om alleen die te openen</span>` : ''}`
    : `<button id="overzicht">Afgewerkte kast</button><label><input type="checkbox" id="maten"${opt.maten ? ' checked' : ''}>Toon maten</label><label><input type="checkbox" id="volg"${opt.volg ? ' checked' : ''}>Camera beweegt mee</label><label><input type="checkbox" id="schim"${opt.schim ? ' checked' : ''}>Toon wat nog komt</label>`;
}
$('opties').oninput = e => { if (e.target.id === 'explosie') { const v = e.target.value / 100; if (v > 0 !== x > 0) Scene3D.richt(0, false, v > 0 ? 2 : 0); x = v; } };
$('opties').onchange = e => { if (e.target.id === 'volg') { opt.volg = e.target.checked; if (opt.volg) Scene3D.richt(stap); } if (e.target.id === 'maten') { opt.maten = e.target.checked; try { localStorage.setItem('meubelbouwer-maten', opt.maten ? 'ja' : 'nee'); } catch (e) { } } if (e.target.id === 'schim') opt.schim = e.target.checked; };
$('opties').onclick = e => { if (e.target.id === 'open') { Scene3D.allesOpen(!Scene3D.isOpen()); opties(); } if (e.target.id === 'overzicht') { speelt = false; ga(0); } };

/* ---- lijsten ---- */
const telPer = a => { const r = {}; a.forEach(v => r[v] = (r[v] || 0) + 1); return Object.entries(r); };
function nodig(s) {
  const d = telPer(K.parts.filter(p => p.stap === s && !p.dubbel).map(p => p.naam + (p.maat ? ` (${p.maat})` : ''))), v = telPer(K.vijzen.filter(q => q.stap === s).map(q => q.naam));
  return [...d, ...v].map(([n, c]) => `${c} x ${esc(n)}`).concat(K.lijm.some(l => l.stap === s) ? ['houtlijm'] : []).join('<br>');
}
const tabel = (kop, rijen) => `<table><tr>${kop.map((k, i) => `<th${i ? ' class="n"' : ''}>${k}</th>`).join('')}</tr>${rijen.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</table>`;
/* elk soort onderdeel krijgt een letter, dezelfde in de lijst en op het zaagplan */
const soortVan = z => [z.naam, z.L, z.W, z.T].join('|'), letters = () => new Map(K.zaag.filter(z => !z.blad).map((z, i) => [soortVan(z), String.fromCharCode(65 + i % 26) + (i > 25 ? Math.floor(i / 26) + 1 : '')]));
const TINT = ['#ecd3a6', '#bcd9e6', '#cfe3b8', '#e6c5dc', '#f2e08f'], diktes = () => [...new Set(K.zaag.filter(z => !z.blad).map(z => z.T))], tint = T => TINT[diktes().indexOf(T) % TINT.length];
const dikKop = T => `<h3 class="dik"><i style="background:${tint(T)}"></i>${mm(T)} mm dik</h3>`;
function zaagTabel() {
  const L = letters(), blad = K.zaag.filter(z => z.blad), maat = z => `${mm(z.L)} x ${mm(z.W)}`;
  return diktes().map(T => dikKop(T) + `<table class="zaag"><tr><th></th><th>Onderdeel</th><th class="n">Aantal</th><th class="n">Maat in mm</th></tr>${K.zaag.filter(z => !z.blad && z.T === T).map(z => `<tr><td><b class="let" style="background:${tint(T)}">${L.get(soortVan(z))}</b></td><td>${esc(z.naam)}</td><td class="n">${z.n}</td><td class="n">${maat(z)}</td></tr>`).join('')}</table>`).join('') +
    (blad.length ? `<h3>Werkblad, ${P.wb} mm dik</h3>${tabel(['Onderdeel', 'Aantal', 'Maat in mm'], blad.map(z => [esc(z.naam), z.n, maat(z)]))}` : '') +
    (P.gr && P.delen.some(d => d.model === 'ladekast') ? '<p class="mut">Zaag de bovenrand van elk ladefront achteraan schuin onder 45 graden. De maat in de lijst is de volle hoogte.</p>' : '');
}
let plan = null, planVan = null; /* het plan berekenen duurt even, dus enkel bij een nieuwe kast */
function maakPlan() {
  if (planVan === K) return plan; planVan = K; plan = [];
  zaagplan(K.zaag, P).forEach(p => { const k = JSON.stringify(p), q = plan.find(v => v.k === k); if (q) q.n++; else plan.push({ ...p, k, n: 1 }); }); /* gelijke platen samen */
  return plan;
}
function koopTabel() {
  const r = {}; maakPlan().forEach(p => { const k = [p.T, p.pl, p.pb].join(' '); (r[k] = r[k] || { ...p, n: 0 }).n += p.n; });
  return diktes().map(T => dikKop(T) + tabel(['Plaat in mm', 'Aantal'], Object.values(r).filter(p => p.T === T).map(p => [`${p.pl} x ${p.pb}`, p.n]))).join('');
}
/* groot: met naam en maat in elk stuk, anders enkel de letter */
function platen(groot) {
  const L = letters(), breed = Math.max(...maakPlan().map(q => q.pl)), deel = p => Math.round(p.st.reduce((a, s) => a + s.l * s.w, 0) / p.pl / p.pb * 100); let nr = 0;
  const tekst = s => {
    const op = s.w > s.l, lang = op ? s.w : s.l, kort = op ? s.l : s.w, x = s.x + s.l / 2, y = s.y + s.w / 2, t = groot ? `${s.let} ${s.naam} ${mm(s.L)} x ${mm(s.W)}` : s.let, f = groot ? Math.min(44, kort * .72, lang * 1.8 / t.length) : Math.min(130, kort * .85, lang * .6);
    return `<text x="${x}" y="${y}" dominant-baseline="central" text-anchor="middle"${op ? ` transform="rotate(-90 ${x} ${y})"` : ''} font-size="${f}" font-weight="600" fill="#20302a">${esc(t)}</text>`;
  };
  return diktes().map(T => dikKop(T) + plan.map((p, i) => [p, i]).filter(([p]) => p.T === T).map(([p, i]) => {
    const st = p.st.map(s => ({ ...s, let: L.get(soortVan({ ...s, T })) })), van = nr + 1, tot = nr += p.n, soorten = [...new Map(st.map(s => [s.let, s])).values()].sort((a, b) => a.let.length - b.let.length || a.let.localeCompare(b.let));
    return `<figure class="plaat"${groot ? ` id="plaat${i}"` : ''}><figcaption><b>Plaat ${van === tot ? van : `${van} tot ${tot}`}: ${p.pl} x ${p.pb}</b>${p.n > 1 ? `, ${p.n} keer zagen` : ''} <span>${deel(p)}% gebruikt</span></figcaption>` +
      `<svg class="plan" data-plaat="${i}" style="width:${p.pl / breed * 100}%" viewBox="-6 -6 ${p.pl + 12} ${p.pb + 12}" role="img" aria-label="Zaagplan plaat ${van}"><rect width="${p.pl}" height="${p.pb}" fill="#f1f4f2" stroke="#5d6e67" stroke-width="6"/>${st.map(s => `<rect x="${s.x}" y="${s.y}" width="${s.l}" height="${s.w}" fill="${tint(T)}" stroke="#4d3b22" stroke-width="4"/>${tekst(s)}`).join('')}</svg>` +
      `<ul class="stukken">${soorten.map(s => `<li><b>${s.let}</b> ${st.filter(q => q.let === s.let).length} x ${esc(s.naam)} <span>${mm(s.L)} x ${mm(s.W)}</span></li>`).join('')}</ul></figure>`;
  }).join('')).join('');
}
const planTekst = () => `<p class="mut">Zo weinig mogelijk afval, met 4 mm per zaagsnede. Elke snede loopt van rand tot rand. ${draaibaar(P) ? 'Stukken mogen dwars liggen, want in een egale kleur zie je dat niet.' : 'Alle stukken liggen met de lange kant in de lengte, zodat de houtnerf overal klopt.'}${diktes().some(T => T !== P.t) ? ' Dunne platen bestaan vaak in andere maten: kijk dat na in de winkel.' : ''}${P.wb ? ' Het werkblad staat er niet bij: dat koop je apart en laat je op maat zagen.' : ''}</p>`;
function toonGroot(i) { $('groot').querySelector('div').innerHTML = platen(true); $('groot').showModal(); $('groot').scrollTop = 0; if (i) { const e = $('plaat' + i); if (e) e.scrollIntoView(); } }
$('groot').onclick = e => { if (e.target === $('groot') || e.target.closest('button')) $('groot').close(); };
const beslagTabel = () => tabel(['Vijzen en beslag', 'Aantal'], [...Object.entries(K.tel), ...Object.entries(K.beslag)].map(([n, c]) => [esc(n), c]));
const lijmTekst = () => `<h3>Lijm</h3><p>${K.gram ? `Witte houtlijm (D3): ongeveer ${K.gram} gram. Een klein flesje is genoeg.` : 'Geen. Houtlijm hecht niet op de melaminelaag.'}</p><h3>Gereedschap</h3><p>Schroefmachine, ${K.boor}${K.vijzen.some(v => v.pen) ? ', 5 mm boor' : ''}, verzinkboor, lijmklemmen, winkelhaak, rolmeter, waterpas${P.delen.some(d => d.model === 'deurkast') ? ', potboor van 35 mm' : ''} en schuurpapier. Draag een veiligheidsbril, en een stofmasker bij het zagen en schuren.</p>`;
function inhoud() {
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('aan', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); b.setAttribute('role', 'tab'); });
  let h = '';
  if (tab === 'stap') h = K.stappen.map((s, i) => i + 1 === stap ? `<div class="stap nu"><div class="kop"><span class="nr">${i + 1}</span>${esc(s.titel)}</div><ul>${s.tekst.map(r => `<li>${esc(r)}</li>`).join('')}</ul>${nodig(i + 1) ? `<p class="nodig">${nodig(i + 1)}</p>` : ''}</div>` : `<button class="stap" data-s="${i + 1}"><span class="kop"><span class="nr">${i + 1}</span>${esc(s.titel)}</span></button>`).join('');
  if (tab === 'zaag') h = `<p class="mut">Zaag alles in een keer, dan zijn gelijke delen ook echt even groot. Alles samen weegt ongeveer ${Math.round(K.kg)} kg.</p>` + '<button class="prim vol" data-groot="0">Zaagplan groot bekijken</button><h2>Onderdelen</h2>' + zaagTabel() + '<h2>Platen die je nodig hebt</h2>' + koopTabel() + planTekst() + '<h2>Zaagplan</h2>' + platen();
  if (tab === 'mat') h = beslagTabel() + '<p class="mut">Koop ongeveer 10% meer vijzen dan je nodig hebt.</p>' + lijmTekst();
  $('inhoud').innerHTML = h; const nu = $('inhoud').querySelector('.nu'); if (nu && innerWidth > 980) nu.scrollIntoView({ block: 'nearest' });
}
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b && !$('speler').inert) { tab = b.dataset.tab; inhoud(); } };
$('inhoud').onclick = e => { const g = e.target.closest('[data-groot],[data-plaat]'); if (g) return toonGroot(+(g.dataset.plaat || 0)); const b = e.target.closest('[data-s]'); if (b) { ga(+b.dataset.s, true); speelEen(); } };

$('link').onclick = async () => { bewaar(); try { await navigator.clipboard.writeText(location.href); $('link').textContent = 'Gekopieerd'; } catch (e) { prompt('Kopieer deze link:', location.href); } setTimeout(() => $('link').textContent = 'Link kopiëren', 1800); };

/* ---- afdruk ---- */
async function maakAfdruk() {
  const f = klaar3D ? Scene3D.fotos() : [];
  $('afdruk').innerHTML = `<section class="kaft"><h1>${P.delen.length > 1 ? 'Kast in ' + P.delen.length + ' delen,' : MODELLEN[P.delen[0].model].naam} ${P.B} x ${P.H} x ${P.D} mm</h1><p>${MAT[P.mat].naam}, ${P.t} mm. Breedte x hoogte x diepte${P.delen.every(d => d.model === 'boekenkast') ? '' : ' zonder front'}.${P.wb ? ` Met een werkblad van ${P.wb} mm is de kast ${P.H + P.wb} mm hoog.` : ''}${P.delen.length > 1 ? ' Van links naar rechts: ' + P.delen.map(d => MODELLEN[d.model].naam.toLowerCase()).join(', ') + `, elk ${K.w} mm breed.` : ''}</p>${f[0] ? `<img src="${f[0]}" alt="">` : ''}</section><section>${beslagTabel()}${lijmTekst()}</section><section class="nieuw"><h2>Zaaglijst</h2>${zaagTabel()}<h2>Platen die je nodig hebt</h2>${koopTabel()}${planTekst()}</section><div class="nieuw"><h2>Zaagplan</h2>${platen(true)}</div><h2 class="nieuw">Stappenplan</h2>` +
    K.stappen.map((s, i) => `<section class="pst"><div>${f[i + 1] ? `<img src="${f[i + 1]}" alt="">` : ''}</div><div><h3>${i + 1}. ${esc(s.titel)}</h3><ul>${s.tekst.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p>${nodig(i + 1)}</p></div></section>`).join('');
  await Promise.all([...$('afdruk').querySelectorAll('img')].map(i => i.decode().catch(() => { })));
}
$('print').onclick = async () => { if ($('speler').inert) return; speelt = false; knoppen(); await maakAfdruk(); window.print(); };

/* ---- lus ---- */
let vorig = performance.now();
function lus(n) {
  const dt = Math.min(.1, (n - vorig) / 1000); vorig = n; requestAnimationFrame(lus); if (!K || document.hidden) return;
  if (speelt) {
    const a = K.parts.filter(p => p.stap === stap).length, duur = 2.6 + Math.min(6, a * .35) + (K.vijzen.some(v => v.stap === stap) ? 1.6 : 0);
    if (t < 1) t = Math.min(1, t + dt / duur * $('snel').value);
    else if (een || stap === K.stappen.length) { speelt = false; knoppen(); }
    else if ((wacht += dt * $('snel').value) > 1) { wacht = 0; ga(stap + 1, true); }
  } else wacht = 0;
  document.querySelectorAll('#balk b').forEach((b, i) => b.style.width = (i + 1 < stap ? 100 : i + 1 === stap ? t * 100 : 0) + '%');
  if (klaar3D) { const f = stap ? (t > .64 ? 1 : 0) : 0; if (speelt && opt.volg && f !== faseNu && Scene3D.heeft2(stap)) Scene3D.richt(stap, false, f); faseNu = f; Scene3D.pose(stap, t, { x, open: true, schim: opt.schim, maat: opt.maten }); Scene3D.camera(dt); Scene3D.teken(true); }
}
let wacht = 0, faseNu = 0;
try { Scene3D.start($('doek'), $('labels')); Scene3D.bijOpenen(() => opties()); } catch (e) { klaar3D = false; $('labels').innerHTML = '<p style="padding:20px">De 3D-weergave werkt niet in deze browser. De lijsten en stappen werken wel.</p>'; }
zet(lees()); if (klaar3D) Scene3D.richt(0, true);
requestAnimationFrame(lus);
