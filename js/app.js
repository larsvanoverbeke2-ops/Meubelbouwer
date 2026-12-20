/* Bediening: afmetingen, stappenspeler, lijsten en afdruk */
'use strict';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let P, K, stap = 0, t = 1, speelt = false, tab = 'stap', x = 0, o = 0, oDoel = 0, klaar3D = true;
const opt = { schim: false, volg: true };

/* ---- bewaren: in de browser en in de link ---- */
const SLEUTELS = ['model', 'B', 'H', 'D', 't', 'tb', 'mat', 'p', 'planken', 'verstel', 'lades'];
function lees() {
  try { if (location.hash.length > 3) { const u = new URLSearchParams(location.hash.slice(1)); if (u.get('model')) { const q = Object.fromEntries(u); if (q.verstel !== undefined) q.verstel = q.verstel === 'true'; return schoon(q); } } } catch (e) { }
  try { const q = JSON.parse(localStorage.getItem('meubelbouwer')); if (q) return schoon(q); } catch (e) { }
  return standaard('boekenkast');
}
const hash = () => '#' + new URLSearchParams(SLEUTELS.filter(k => P[k] !== undefined).map(k => [k, P[k]]));
function bewaar() { try { localStorage.setItem('meubelbouwer', JSON.stringify(P)); } catch (e) { } history.replaceState(null, '', hash()); }

function zet(q, velden = true) {
  P = schoon(q); const n = bouw(P); $('fout').hidden = !n.fout; $('fout').textContent = n.fout || '';
  $('speler').inert = !!n.fout; $('labels').hidden = !!n.fout;
  if (velden) toonVelden(); bewaar();
  if (n.fout) { $('letop').innerHTML = ''; $('inhoud').innerHTML = `<p>${esc(n.fout)}</p>`; speelt = false; knoppen(); return; }
  K = n; $('letop').innerHTML = K.let_op.map(v => `<p>${esc(v)}</p>`).join('');
  if (klaar3D) Scene3D.laad(K); ga(0); maakBalk();
}

/* ---- instellingen ---- */
function toonVelden() {
  $('modellen').innerHTML = Object.entries(MODELLEN).map(([k, m]) => `<button data-m="${k}" class="${k === P.model ? 'aan' : ''}" aria-pressed="${k === P.model}">${m.naam}<small>${m.uitleg}</small></button>`).join('');
  const l = MODELLEN[P.model].lim, num = (k, n, [a, b], s = 10) => `<label>${n}<input type="number" name="${k}" value="${P[k]}" min="${a}" max="${b}" step="${s}" inputmode="numeric"></label>`;
  const kies = (k, n, op, c = '') => `<label class="${c}">${n}<select name="${k}">${op.map(([v, q]) => `<option value="${v}"${String(v) === String(P[k]) ? ' selected' : ''}>${q}</option>`).join('')}</select></label>`;
  $('velden').innerHTML = num('B', 'Breedte (mm)', l.B) + num('H', 'Hoogte (mm)', l.H) + num('D', P.model === 'boekenkast' ? 'Diepte (mm)' : 'Diepte zonder front', l.D) + num('p', 'Hoogte plint (mm)', LIMP.p) +
    (P.planken !== undefined ? num('planken', 'Aantal planken', LIMP.planken, 1) : num('lades', 'Aantal lades', LIMP.lades, 1)) + kies('t', 'Plaatdikte', DIKTES.map(v => [v, v + ' mm'])) +
    kies('tb', 'Dikte rug', RUG.map(v => [v, v + ' mm'])) + kies('mat', 'Materiaal', Object.entries(MAT).map(([k, m]) => [k, m.naam]), 'breed') +
    (P.verstel !== undefined ? `<label class="vink breed"><input type="checkbox" name="verstel"${P.verstel ? ' checked' : ''}>Verstelbare planken</label>` : '');
}
$('modellen').onclick = e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m !== P.model) zet({ ...standaard(b.dataset.m), t: P.t, tb: P.tb, mat: P.mat }); };
$('velden').onsubmit = e => e.preventDefault();
$('velden').onchange = e => { const i = e.target; zet({ ...P, [i.name]: i.type === 'checkbox' ? i.checked : i.value }, false); if (i.type === 'number') i.value = P[i.name]; };

/* ---- speler ---- */
function ga(s, begin = false) { stap = Math.max(0, Math.min(K.stappen.length, s)); t = begin ? 0 : 1; if (stap) { x = 0; o = oDoel = 0; } if (opt.volg && klaar3D) Scene3D.richt(stap); knoppen(); opties(); inhoud(); }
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
  const kan = P.model !== 'boekenkast';
  $('opties').innerHTML = stap === 0 ? `<label>Uit elkaar<input type="range" id="explosie" min="0" max="100" value="${x * 100}"></label>${kan ? `<button id="open">${oDoel ? 'Sluiten' : 'Openen'}</button>` : ''}`
    : `<button id="overzicht">Afgewerkte kast</button><label><input type="checkbox" id="volg"${opt.volg ? ' checked' : ''}>Camera beweegt mee</label><label><input type="checkbox" id="schim"${opt.schim ? ' checked' : ''}>Toon wat nog komt</label>`;
}
$('opties').oninput = e => { if (e.target.id === 'explosie') { const v = e.target.value / 100; if (v > 0 !== x > 0) Scene3D.richt(0, false, v > 0 ? 2 : 0); x = v; } };
$('opties').onchange = e => { if (e.target.id === 'volg') { opt.volg = e.target.checked; if (opt.volg) Scene3D.richt(stap); } if (e.target.id === 'schim') opt.schim = e.target.checked; };
$('opties').onclick = e => { if (e.target.id === 'open') { oDoel = oDoel ? 0 : 1; opties(); } if (e.target.id === 'overzicht') { speelt = false; ga(0); } };

/* ---- lijsten ---- */
const telPer = a => { const r = {}; a.forEach(v => r[v] = (r[v] || 0) + 1); return Object.entries(r); };
function nodig(s) {
  const d = telPer(K.parts.filter(p => p.stap === s && !p.dubbel).map(p => p.naam + (p.maat ? ` (${p.maat})` : ''))), v = telPer(K.vijzen.filter(q => q.stap === s).map(q => q.naam));
  return [...d, ...v].map(([n, c]) => `${c} x ${esc(n)}`).concat(K.lijm.some(l => l.stap === s) ? ['houtlijm'] : []).join('<br>');
}
const tabel = (kop, rijen) => `<table><tr>${kop.map((k, i) => `<th${i ? ' class="n"' : ''}>${k}</th>`).join('')}</tr>${rijen.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const zaagTabel = () => tabel(['Onderdeel', 'Aantal', 'Maat in mm'], K.zaag.map(z => [esc(z.naam), z.n, z.maat]));
function platen() {
  const pl = zaagplan(K.zaag), n = telPer(pl.map(p => mm(p.T)));
  return `<h3>Platen van 2440 x 1220 mm</h3><p class="mut">${n.map(([d, c]) => `${c} x ${d} mm`).join(', ')}. Dit is een mogelijke indeling met 4 mm zaagsnede. Let op de nerfrichting als je die mooi wilt laten doorlopen.</p>` +
    pl.map(p => `<svg class="plan" viewBox="-6 -6 2452 1232" role="img" aria-label="Zaagplan plaat ${mm(p.T)} mm"><rect width="2440" height="1220" fill="#f1f4f2" stroke="#5d6e67" stroke-width="6"/>${p.st.map(s => `<rect x="${s.x}" y="${s.y}" width="${s.l}" height="${s.w}" fill="#e3c595" stroke="#4d3b22" stroke-width="4"/>${s.w > 70 ? `<text x="${s.x + s.l / 2}" y="${s.y + s.w / 2 + 16}" text-anchor="middle" font-size="${Math.min(46, s.l * 1.75 / (s.naam.length + 10))}" fill="#20302a">${esc(s.naam)} ${mm(s.l)} x ${mm(s.w)}</text>` : ''}`).join('')}</svg><p class="mut">Plaat van ${mm(p.T)} mm</p>`).join('');
}
const beslagTabel = () => tabel(['Vijzen en beslag', 'Aantal'], [...Object.entries(K.tel), ...Object.entries(K.beslag)].map(([n, c]) => [esc(n), c]));
const lijmTekst = () => `<h3>Lijm</h3><p>${K.gram ? `Witte houtlijm (D3): ongeveer ${K.gram} gram. Een klein flesje is genoeg.` : 'Geen. Houtlijm hecht niet op de melaminelaag.'}</p><h3>Gereedschap</h3><p>Schroefmachine, ${K.boor}${K.vijzen.some(v => v.pen) ? ', 5 mm boor' : ''}, verzinkboor, lijmklemmen, winkelhaak, rolmeter, waterpas${P.model === 'deurkast' ? ', potboor van 35 mm' : ''} en schuurpapier. Draag een veiligheidsbril, en een stofmasker bij het zagen en schuren.</p>`;
function inhoud() {
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('aan', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); b.setAttribute('role', 'tab'); });
  let h = '';
  if (tab === 'stap') h = K.stappen.map((s, i) => i + 1 === stap ? `<div class="stap nu"><div class="kop"><span class="nr">${i + 1}</span>${esc(s.titel)}</div><ul>${s.tekst.map(r => `<li>${esc(r)}</li>`).join('')}</ul>${nodig(i + 1) ? `<p class="nodig">${nodig(i + 1)}</p>` : ''}</div>` : `<button class="stap" data-s="${i + 1}"><span class="kop"><span class="nr">${i + 1}</span>${esc(s.titel)}</span></button>`).join('');
  if (tab === 'zaag') h = `<p class="mut">Zaag alles in een keer, dan zijn gelijke delen ook echt even groot. De kast weegt ongeveer ${Math.round(K.kg)} kg.</p>` + zaagTabel() + platen();
  if (tab === 'mat') h = beslagTabel() + '<p class="mut">Koop ongeveer 10% meer vijzen dan je nodig hebt.</p>' + lijmTekst();
  $('inhoud').innerHTML = h; const nu = $('inhoud').querySelector('.nu'); if (nu && innerWidth > 980) nu.scrollIntoView({ block: 'nearest' });
}
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b && !$('speler').inert) { tab = b.dataset.tab; inhoud(); } };
$('inhoud').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { ga(+b.dataset.s, true); speelEen(); } };

$('link').onclick = async () => { bewaar(); try { await navigator.clipboard.writeText(location.href); $('link').textContent = 'Gekopieerd'; } catch (e) { prompt('Kopieer deze link:', location.href); } setTimeout(() => $('link').textContent = 'Link kopiëren', 1800); };

/* ---- afdruk ---- */
async function maakAfdruk() {
  const f = klaar3D ? Scene3D.fotos() : [];
  $('afdruk').innerHTML = `<section class="kaft"><h1>${MODELLEN[P.model].naam} ${P.B} x ${P.H} x ${P.D} mm</h1><p>${MAT[P.mat].naam}, ${P.t} mm. Breedte x hoogte x diepte${P.model === 'boekenkast' ? '' : ' zonder front'}.</p>${f[0] ? `<img src="${f[0]}" alt="">` : ''}</section><section>${beslagTabel()}${lijmTekst()}</section><section class="nieuw"><h2>Zaaglijst</h2>${zaagTabel()}${platen()}</section><h2 class="nieuw">Stappenplan</h2>` +
    K.stappen.map((s, i) => `<section class="pst"><div>${f[i + 1] ? `<img src="${f[i + 1]}" alt="">` : ''}</div><div><h3>${i + 1}. ${esc(s.titel)}</h3><ul>${s.tekst.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p>${nodig(i + 1)}</p></div></section>`).join('');
  await Promise.all([...$('afdruk').querySelectorAll('img')].map(i => i.decode().catch(() => { })));
}
$('print').onclick = async () => { if ($('speler').inert) return; speelt = false; knoppen(); await maakAfdruk(); window.print(); };

/* ---- lus ---- */
let vorig = performance.now();
function lus(n) {
  const dt = Math.min(.1, (n - vorig) / 1000); vorig = n; requestAnimationFrame(lus); if (!K || document.hidden) return;
  if (speelt) {
    const a = K.parts.filter(p => p.stap === stap).length, duur = 2.6 + Math.min(4, a * .35) + (K.vijzen.some(v => v.stap === stap) ? 1.6 : 0);
    if (t < 1) t = Math.min(1, t + dt / duur * $('snel').value);
    else if (een || stap === K.stappen.length) { speelt = false; knoppen(); }
    else if ((wacht += dt * $('snel').value) > 1) { wacht = 0; ga(stap + 1, true); }
  } else wacht = 0;
  o += (oDoel - o) * (1 - Math.exp(-dt * 5));
  document.querySelectorAll('#balk b').forEach((b, i) => b.style.width = (i + 1 < stap ? 100 : i + 1 === stap ? t * 100 : 0) + '%');
  if (klaar3D) { const f = stap ? (t > .64 ? 1 : 0) : 0; if (speelt && opt.volg && f !== faseNu && Scene3D.heeft2(stap)) Scene3D.richt(stap, false, f); faseNu = f; Scene3D.pose(stap, t, { x, o, schim: opt.schim }); Scene3D.camera(dt); Scene3D.teken(true); }
}
let wacht = 0, faseNu = 0;
try { Scene3D.start($('doek'), $('labels')); } catch (e) { klaar3D = false; $('labels').innerHTML = '<p style="padding:20px">De 3D-weergave werkt niet in deze browser. De lijsten en stappen werken wel.</p>'; }
zet(lees()); if (klaar3D) Scene3D.richt(0, true);
requestAnimationFrame(lus);
