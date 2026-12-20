/* Berekent een kast: onderdelen, vijzen, lijm en bouwstappen. Alles in mm.
   x = breedte, y = hoogte (vloer = 0), z = diepte (voorkant = +). Geen 3D-code hier. */
'use strict';

const MAT = {
  multiplex: { naam: 'Multiplex (berk)', lijm: true, E: 6000, rho: 680 },
  mdf: { naam: 'MDF', lijm: true, E: 2500, rho: 750 },
  melamine: { naam: 'Melamine (gecoate spaanplaat)', lijm: false, E: 2000, rho: 650 }
};
/* enkel = breedte tot waar een kast zonder tussenschot zeker stevig is; daarboven kan je er een kiezen */
const MODELLEN = {
  boekenkast: { naam: 'Boekenkast', uitleg: 'Open kast met planken', def: { B: 800, H: 1800, D: 300, p: 60, planken: 4, verstel: false }, enkel: 1200, lim: { B: [300, 2000], H: [400, 2400], D: [200, 600] } },
  deurkast: { naam: 'Deurkast', uitleg: 'Kast met deuren en planken', def: { B: 900, H: 900, D: 400, p: 80, planken: 2, verstel: true }, enkel: 1200, lim: { B: [300, 2000], H: [400, 2200], D: [250, 650] } },
  ladekast: { naam: 'Ladekast', uitleg: 'Kast met lades op geleiders', def: { B: 800, H: 800, D: 450, p: 60, lades: 4 }, enkel: 1200, lim: { B: [350, 2000], H: [300, 1400], D: [300, 700] } }
};
/* maat van de platen die je koopt: PLATEN zijn de keuzes, de eerste is standaard; PLAATLIM begrenst een eigen maat */
/* meubelpanelen uit de doe-het-zelfzaak: lengte en de breedtes die daarbij bestaan; met pm = 1 mengt het zaagplan ze */
const PANELEN = { 800: [200, 250, 300, 400, 500, 600], 1200: [200, 250, 300, 400, 500, 600], 2500: [200, 300, 400, 500, 600, 800], 3050: [300, 400] }, PANEELDIKTE = 18, KLEIN = 1e5;
const PANEEL = Object.entries(PANELEN).flatMap(([l, b]) => b.map(w => [+l, w])).sort((a, b) => a[0] * a[1] - b[0] * b[1]);
const PLATEN = [[2500, 800], [2500, 600], [2500, 500], [2500, 400], [2500, 300], [2440, 1220], [2500, 1250], [2800, 2070], [3050, 1530], [1220, 610]], PLAATLIM = { pl: [600, 4200], pb: [300, 2100] }, SNEDE = 4;
const past = (P, a, b) => Math.max(a, b) <= P.pl && Math.min(a, b) <= P.pb;
const ALG = { t: 18, tb: 6, mat: 'multiplex', pl: PLATEN[0][0], pb: PLATEN[0][1] };
const DIKTES = [15, 18, 22], RUG = [3, 6, 8];
/* werkblad: dikte (0 = geen), oversteek vooraan en opzij; langste stuk dat je gewoonlijk kunt kopen */
const BLAD = [0, 18, 28, 38], OVERSTEEK = [0, 100], BLADLENGTE = 4100;
/* dikte van de ladebodem: 0 = automatisch volgens de breedte van de lade */
const BODEM = [0, 6, 8, 10, 12, 15, 18], bodemDikte = bw => bw <= 600 ? 8 : bw <= 1000 ? 10 : 12;
/* extra keuzes, telkens het eerste is standaard: gr 1 = zonder grepen, lt = dikte ladebak (0 = zoals de kast), ll 1 = lades tot achteraan, kl = kleur */
const KEUZE = { gr: [0, 1], lt: [0, 12], ll: [0, 1], kl: [0, 1, 2, 3] }, KLEUREN = [['Naturel'], ['Wit', 0xf4f3ef], ['Greige', 0xcbc5bc], ['Antraciet', 0x4a4d50]];
const GROEF = 22, VINGER = 22, VLAK = 4; /* greeploos: hoogte van de groef boven elk front, vrije diepte achter het front, en het vlakke randje boven de schuine kant */
const LIMP = { p: [0, 150], planken: [0, 10], lades: [1, 8] };
const standaard = m => ({ model: m, ...ALG, ...MODELLEN[m].def });

/* waarden binnen de grenzen houden */
function schoon(Q) {
  const m = MODELLEN[Q.model] ? Q.model : 'boekenkast', P = { ...standaard(m), ...Q, model: m }, d = standaard(m);
  const klem = (k, [a, b]) => { const v = Math.round(+P[k]); P[k] = Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d[k]; };
  Object.entries(MODELLEN[m].lim).forEach(([k, l]) => klem(k, l));
  Object.entries(LIMP).forEach(([k, l]) => { if (d[k] !== undefined) klem(k, l); else delete P[k]; });
  if (P.p > 0 && P.p < 40) P.p = P.p < 20 ? 0 : 40;
  P.t = DIKTES.includes(+P.t) ? +P.t : 18; P.tb = RUG.includes(+P.tb) ? +P.tb : 6; if (!MAT[P.mat]) P.mat = 'multiplex';
  if (d.verstel === undefined) delete P.verstel; else P.verstel = !!P.verstel;
  P.schot = !!P.schot;
  Object.entries(PLAATLIM).forEach(([k, l]) => klem(k, l)); if (P.pb > P.pl) [P.pl, P.pb] = [P.pb, P.pl];
  P.pm = P.pl === 2500 && P.pb === 800 && (Q.pm === undefined || +Q.pm) ? 1 : 0;
  return P;
}

const mm = v => String(Math.round(v * 10) / 10).replace('.', ',');
const tussen = (a, b, max) => { const n = Math.max(1, Math.ceil((b - a) / max)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

function bouw(Q) {
  const P = schoon(Q), { B, H, D, t, tb, p } = P, M = MAT[P.mat];
  const parts = [], vijzen = [], lijm = [], stappen = [], let_op = [], beslag = {};
  const d = D - tb, iw = B - 2 * t, zf = D / 2, zc = -D / 2 + tb + d / 2, y0 = p + t, y1 = H - t;
  /* hoogtes van de planken */
  const n = P.planken || 0, vakH = y1 - y0, planken = []; for (let i = 1; i <= n; i++) planken.push(y0 + (vakH + t) * i / (n + 1) - t / 2);
  /* met een tussenschot zijn er twee vakken (bw1 = breedte van een vak, cx = midden van elk vak) */
  const nv = B > MODELLEN[P.model].enkel && P.schot ? 2 : 1, bw1 = (iw - (nv - 1) * t) / nv, cx = nv > 1 ? [-(bw1 + t) / 2, (bw1 + t) / 2] : [0];
  /* een rug die niet op een plaat past, krijgt naden op vaste planken, of op een achterlat waar geen vaste plank kan zitten */
  const naden = [], latten = [], rugH = B / nv <= P.pb ? P.pl : P.pb;
  if (!past(P, B / nv, H - p)) for (let a = p; H - a > rugH;) {
    let y = nv > 1 ? undefined : planken.filter(v => v > a + 1 && v - a <= rugH).pop();
    if (y === undefined) { y = Math.round(a + (H - a) / Math.ceil((H - a) / rugH) - .5); for (let q; (q = planken.find(v => Math.abs(v - y) < 38 + t / 2)) !== undefined;) y = Math.floor(q - 38 - t / 2); if (y < a + 80) break; latten.push(y); }
    naden.push(y); a = y;
  }
  const hw = (naam, n) => beslag[naam] = (beslag[naam] || 0) + n;

  /* vijzen: lengte volgens plaatdikte */
  const HOOFD = P.mat === 'melamine' && t >= 18 ? { naam: 'Confirmaatvijs 7 x 50', d: 7, len: 50, boor: 'stappenboor voor confirmaatvijzen (5 en 7 mm)' }
    : t === 15 ? { naam: 'Houtvijs 4 x 40', d: 4, len: 40, boor: '3 mm boor' } : t === 18 ? { naam: 'Houtvijs 4 x 50', d: 4, len: 50, boor: '3 mm boor' } : { naam: 'Houtvijs 5 x 60', d: 5, len: 60, boor: '3,5 mm boor' };
  const RUGV = { 3: { naam: 'Vijs 3 x 16', d: 3, len: 16 }, 6: { naam: 'Vijs 3 x 20', d: 3, len: 20 }, 8: { naam: 'Vijs 3 x 25', d: 3, len: 25 } }[tb];
  const BESL = { naam: 'Vijs 3,5 x 16', d: 3.5, len: 15.5 - 0.5 };
  if (t === 15) BESL.naam = 'Vijs 3,5 x 13', BESL.len = 13;
  const FRONT = { 15: { naam: 'Houtvijs 4 x 25', d: 4, len: 25 }, 18: { naam: 'Houtvijs 4 x 30', d: 4, len: 30 }, 22: { naam: 'Houtvijs 4 x 35', d: 4, len: 35 } }[t];

  let tip = null; /* vanaf welke diepte past een langere ladegeleider? */
  const st = () => stappen.length;
  let fase = 'romp'; /* romp, front of muur: nodig om meerdere kasten te combineren */
  const stap = (titel, tekst, kijk, kijk2) => stappen.push({ titel, tekst, kijk, kijk2, fase }); /* kijk2: camera tijdens het vijzen */
  function deel(naam, size, pos, o = {}) {
    const x = { id: 'd' + parts.length, naam, size, pos, stap: st(), van: [0, 0, 1], soort: 'plaat', track: [], ...o };
    if (x.soort === 'plaat' || x.soort === 'rug') { const s = [...size].sort((a, b) => b - a); x.maat = `${mm(s[0])} x ${mm(s[1])} x ${mm(s[2])}`; x.L = s[0]; x.W = s[1]; x.T = s[2]; }
    parts.push(x); return x;
  }
  const vijs = (v, pos, dir, o = {}) => vijzen.push({ ...v, pos, dir, stap: st(), ...o });
  const plak = (pos, size, vlak, o = {}) => { if (M.lijm) lijm.push({ pos, size, vlak, stap: st(), ...o }); };
  const nz = dp => dp < 260 ? 2 : dp < 460 ? 3 : 4;
  const rijZ = (dp, z) => { const e = Math.min(50, dp * .18), n = nz(dp); return Array.from({ length: n }, (_, i) => z - dp / 2 + e + (dp - 2 * e) * i / (n - 1)); };

  /* een plaat tussen de zijden: links nu vastzetten, rechts pas als de rechterzijde komt */
  const rechts = [];
  function tussenplaat(naam, y, dp, z, van) {
    const x = deel(naam, [iw, t, dp], [0, y, z], { van });
    const kop = (s, q) => { plak([s * iw / 2, y, z], [1, t * .5, dp - 30], t * dp, q); rijZ(dp, z).forEach(a => vijs(HOOFD, [s * B / 2, y, a], [-s, 0, 0], q)); };
    kop(-1, {}); rechts.push(q => kop(1, q));
    return x;
  }

  /* ---- romp ---- */
  const midden = nv === 1 && n && H > 1200 ? Math.floor(n / 2) : -1;
  const isVast = (y, i) => nv === 1 && (!P.verstel || i === midden || naden.includes(y)), vast = planken.filter(isVast), los = planken.filter((y, i) => !isVast(y, i));
  const inspr = P.model === 'deurkast' ? 20 : 0, dpl = d - inspr, zpl = zc - inspr / 2;
  const lijnen = [y0 - t / 2, ...vast, y1 + t / 2];

  stap('Leg de linkerzijde klaar', [
    `Teken op beide zijden, aan de binnenkant, de middellijn van elke plaat. Gemeten vanaf de onderkant: ${lijnen.map(mm).join(', ')} mm.`,
    `Boor de gaten voor in de zijden (${HOOFD.boor}) en verzink ze aan de buitenkant.`,
    'Werk op een vlakke ondergrond en leg een deken onder de platen.'], [-35, 18]);
  deel('Zijde links', [t, H, d], [-B / 2 + t / 2, H / 2, zc], { van: [-1, 0, 0] });

  stap('Bevestig de bodem', [`${M.lijm ? 'Breng een dunne streep houtlijm aan op de kopse kant. ' : ''}Zet de bodem op ${mm(y0 - t / 2)} mm (midden van de plaat) en vijs hem vast door de zijde.`, 'Boor ook voor in de kopse kant, anders kan de plaat splijten.'], [42, 20], [-52, 14]);
  tussenplaat('Kastbodem', y0 - t / 2, d, zc, [1, 0, 0]);

  if (p) {
    stap('Plaats de plint', [`De plint zit onder de bodem, 30 mm naar achter. Zo stoot je er niet met je voeten tegen.`], [42, 4], [-48, 6]);
    const z = zf - 30 - t / 2; deel('Plint', [iw, p, t], [0, p / 2, z], { van: [1, 0, .6] });
    const ys = p >= 70 ? [p * .28, p * .72] : [p / 2];
    const kop = (s, q) => { plak([s * iw / 2, p / 2, z], [1, p - 14, t * .5], t * p, q); ys.forEach(y => vijs(HOOFD, [s * B / 2, y, z], [-s, 0, 0], q)); };
    kop(-1, {}); rechts.push(q => kop(1, q));
    plak([0, p, z], [iw - 30, 1, t * .5], iw * t, {});
  }
  if (vast.length) {
    stap(vast.length > 1 ? `Bevestig de ${vast.length} vaste planken` : 'Bevestig de vaste plank', [`Midden van de plank op ${vast.map(mm).join(', ')} mm, gemeten vanaf de onderkant.`, ...(P.verstel ? [vast.length > 1 ? 'Deze planken blijven vast, want ze houden de hoge kast stijf.' : 'Deze plank blijft vast, want ze houdt de hoge kast stijf.'] : [])], [42, 18], [-52, 16]);
    vast.forEach(y => tussenplaat('Vaste plank', y, dpl, zpl, [1, 0, 0]));
  }
  stap('Bevestig de bovenkant', ['De bovenkant ligt gelijk met de bovenrand van de zijde.'], [42, 24], [-52, 26]);
  const terug = P.gr && P.wb && P.model === 'ladekast' ? VINGER + t : 0; if (terug) stappen[st() - 1].tekst.push(`Vooraan ligt hij ${terug} mm terug. Daar komt straks de bovenste regel, en plaats voor je vingers.`);
  tussenplaat('Bovenkant', y1 + t / 2, d - terug, zc - terug / 2, [1, .4, 0]);

  if (nv > 1) {
    stap('Plaats het tussenschot', [`Teken het midden af op de bodem en de bovenkant: ${mm(iw / 2)} mm vanaf de binnenkant van de zijde.`, `${M.lijm ? 'Lijm beide kopse kanten en schuif' : 'Schuif'} het tussenschot tussen de bodem en de bovenkant. Vijs het vast van onder door de bodem en van boven door de bovenkant.`], [35, 20], [38, 30]);
    deel('Tussenschot', [t, y1 - y0, d], [0, (y0 + y1) / 2, zc], { van: [0, 0, 1] });
    [[y0, p, 1], [y1, H, -1]].forEach(([y, k, q]) => { plak([0, y, zc], [t * .5, 1, d - 30], t * d, {}); (q < 0 ? rijZ(d - terug, zc - terug / 2) : rijZ(d, zc)).forEach(z => vijs(HOOFD, [0, k, z], [0, q, 0])); });
  }
  if (latten.length) {
    const z = -D / 2 + tb + t / 2, veel = latten.length * nv > 1;
    stap(veel ? 'Bevestig de achterlatten' : 'Bevestig de achterlat', [`${veel ? 'De latten zitten' : 'De lat zit'} achteraan, met het midden op ${latten.map(mm).join(' en ')} mm vanaf de onderkant. Daarop komen straks de stukken van de rug samen.`, `${veel ? 'Ze liggen' : 'Ze ligt'} gelijk met de achterkant van de zijde.`, ...(nv > 1 ? ['Zet de latten aan het tussenschot vast met kleine hoekijzertjes bovenop de lat.'] : [])], [42, 14], [-52, 10]);
    latten.forEach(lat => cx.forEach((c, v) => {
      deel('Achterlat', [bw1, 70, t], [c, lat, z], { van: nv > 1 ? [0, 0, -1] : [1, 0, 0] });
      const kop = (s, q) => { plak([s * iw / 2, lat, z], [1, 56, t * .5], t * 70, q); [-18, 18].forEach(a => vijs(HOOFD, [s * B / 2, lat + a, z], [-s, 0, 0], q)); };
      if (v === 0) kop(-1, {}); if (v === nv - 1) rechts.push(q => kop(1, q));
    }));
    if (nv > 1) { hw('Hoekijzertje 20 x 20 mm', latten.length * 2); hw(`Korte vijs voor het hoekijzertje, max. ${t / 2 + 3} mm`, latten.length * 8); }
  }
  /* greeploos: achter elke groef sluit een teruggezette regel het zicht in de lade af; de ladebak blijft er 3 mm onder */
  const boven = P.gr && !P.wb ? t : 0, spleet = P.gr ? GROEF : 3, hfront = P.lades ? (H - boven - p) / P.lades - spleet : 0;
  const schuin = t - VLAK, laag = P.gr ? schuin + 6 : 15; /* laag = hoeveel de ladebak onder de bovenrand van het front blijft */
  if (P.gr && P.lades && hfront > 60) {
    const rg = Array.from({ length: P.lades }, (_, i) => { const top = p + 1.5 + (i + 1) * (hfront + spleet) - spleet; return [top - laag + 3, i === P.lades - 1 ? (P.wb ? H : y1) : top + spleet + 12]; }), z = zf - VINGER - t / 2;
    stap(rg.length * nv > 1 ? 'Plaats de regels achter de groeven' : 'Plaats de regel achter de groef', [`Onderkant van de regels op ${rg.map(r => mm(r[0])).join(', ')} mm vanaf de onderkant van de kast. De bovenste regel is ${mm(rg[rg.length - 1][1] - rg[rg.length - 1][0])} mm hoog${rg.length > 1 ? `, de andere ${mm(rg[0][1] - rg[0][0])} mm` : ''}.`, `De regels liggen ${VINGER} mm terug, zodat je vingers achter het front passen. Ze sluiten de groef af, zodat je niet in de lades kijkt.`, ...(nv > 1 ? ['Zet de regels aan het tussenschot vast met kleine hoekijzertjes aan de achterkant.'] : [])], [35, 16], [-52, 12]);
    rg.forEach(([a, b]) => cx.forEach((c, v) => {
      const y = (a + b) / 2, h = b - a; deel('Regel', [bw1, h, t], [c, y, z], { van: [0, 0, 1] });
      const kop = (s, q) => { plak([s * iw / 2, y, z], [1, h - 10, t * .5], t * h, q); [-.25, .25].forEach(f => vijs(HOOFD, [s * B / 2, y + f * h, z], [-s, 0, 0], q)); };
      if (v === 0) kop(-1, {}); if (v === nv - 1) rechts.push(q => kop(1, q));
    }));
    if (nv > 1) { hw('Hoekijzertje 20 x 20 mm', rg.length * 2); hw(`Korte vijs voor het hoekijzertje, max. ${t / 2 + 3} mm`, rg.length * 8); }
  }
  stap('Zet de rechterzijde erop', [M.lijm ? 'Lijm alle kopse kanten en zet de zijde in een keer op haar plaats. Werk vlot door, want houtlijm begint na enkele minuten te drogen.' : 'Zet de zijde tegen alle kopse kanten.', 'Draai eerst elke vijs half vast. Controleer of alles gelijk ligt en draai ze dan pas helemaal aan.'], [48, 18]);
  deel('Zijde rechts', [t, H, d], [B / 2 - t / 2, H / 2, zc], { van: [1, 0, 0] });
  rechts.forEach(f => f({}));

  stap('Zet de kast haaks en plaats de rug', [
    ...(nv > 1 ? ['Elk vak krijgt zijn eigen rug. De naad ligt op het midden van het tussenschot.'] : []),
    ...(naden.length ? [`De rug past niet in een stuk op een plaat van ${P.pl} x ${P.pb} mm. Hij bestaat ${nv > 1 ? 'in elk vak ' : ''}uit ${naden.length + 1} stukken boven elkaar, met de naad op ${naden.map(mm).join(' en ')} mm: het midden van ${!latten.length ? 'een vaste plank' : latten.length === naden.length ? 'een achterlat' : 'een vaste plank of achterlat'}.`] : []),
    `Meet de twee diagonalen van de rug. Ze moeten gelijk zijn: ${mm(Math.hypot(B, H - p))} mm, van de bovenhoek tot de onderkant van de bodem. Duw de kast recht tot dat klopt.`,
    `Vijs de rug vast, ongeveer om de 150 mm. Hij houdt de kast haaks.`, ...(M.lijm ? ['Veeg natte lijm meteen weg met een vochtige doek en laat de kast drogen volgens de verpakking.'] : [])], [145, 18]);
  [p, ...naden].forEach((a, k) => { const b = naden[k] || H; for (let i = 0; i < nv; i++) deel('Rug', [B / nv, b - a, tb], [-B / 2 + B / nv * (i + .5), (a + b) / 2, -D / 2 + tb / 2], { van: [0, 0, -1], soort: 'rug' }); });
  stappen[st() - 1].diag = [B, p, H, -D / 2 - 4];
  const rug = (x, y) => vijs(RUGV, [x, y, -D / 2], [0, 0, 1]), opzij = y => { const q = naden.find(v => Math.abs(v - y) < 30); return q === undefined ? y : q + 32; }; /* geen vijs in een naad */
  tussen(p + 40, H - 40, 150).forEach(y => [-1, 1].forEach(s => rug(s * (B / 2 - t / 2), opzij(y))));
  if (nv > 1) tussen(p + 40, H - 40, 150).forEach((y, i, a) => [-1, 1].forEach(s => rug(s * t / 4, i === 0 ? y0 + 30 : i === a.length - 1 ? y1 - 30 : opzij(y))));
  [y0 - t / 2, y1 + t / 2, ...vast].forEach(y => cx.forEach(c => tussen(c - bw1 / 2 + 60, c + bw1 / 2 - 60, 150).forEach(x => naden.includes(y) ? [-1, 1].forEach(s => rug(x, y + s * t / 4)) : rug(x, y))));

  latten.forEach(lat => cx.forEach(c => tussen(c - bw1 / 2 + 60, c + bw1 / 2 - 60, 150).forEach(x => [-17, 17].forEach(a => vijs(tb + t < RUGV.len + 1 ? { naam: 'Vijs 3 x 20', d: 3, len: 20 } : RUGV, [x, lat + a, -D / 2], [0, 0, 1])))));

  /* ---- verstelbare planken ---- */
  if (los.length) {
    const nl = los.length * nv;
    stap(nl > 1 ? `Leg de ${nl} verstelbare planken` : 'Leg de verstelbare plank', [`Boor gaten van 5 mm in de zijden${nv > 1 ? ' en het tussenschot' : ''}, 10 mm diep. Zet een stukje tape op je boor, zodat je niet door de plaat boort.`, ...(nv > 1 ? ['Zet de gaten links en rechts in het tussenschot 22 mm uit elkaar, zodat ze elkaar niet raken.'] : []), `Onderkant van de planken op ${los.map(y => mm(y - t / 2)).join(', ')} mm. Maak extra gaten om de 32 mm als je ze later wilt verzetten.`], [20, 20]);
    los.forEach(y => {
      cx.forEach((c, v) => {
        deel('Verstelbare plank', [bw1 - 2, t, dpl - 2], [c, y, zpl], { van: [0, .15, 1.2] });
        [-1, 1].forEach(s => [-1, 1].forEach(q => vijs({ naam: 'Plankdrager 5 mm', d: 5, len: 10, pen: true, eerst: true }, [c + s * bw1 / 2, y - t / 2 - 2.5, zpl + q * (dpl / 2 - (v ? 62 : 40))], [s, 0, 0])));
      });
    });
  }

  /* ---- deuren ---- */
  fase = 'front'; const blok = [...planken];
  if (P.model === 'deurkast') {
    const nd = nv > 1 ? 4 : B <= 600 ? 1 : 2, vak = B / nd, dh = H - p - 3, dw = vak - 3, yd = p + 1.5 + dh / 2, zd = zf + 2 + t / 2;
    const ns = dh < 900 ? 2 : dh < 1600 ? 3 : dh < 2000 ? 4 : 5, hy = Array.from({ length: ns }, (_, i) => yd - dh / 2 + 100 + (dh - 200) * i / (ns - 1));
    /* scharnier niet op de hoogte van een plank */
    const vrij = y => { const q = planken.find(v => Math.abs(v - y) < 45); return q ? q + (y >= q ? 48 : -48) : y; }, hs = hy.map(vrij);
    /* deur 3 hangt aan hetzelfde tussenschot als deur 2: scharnieren op een andere hoogte, zodat de vijzen elkaar niet raken */
    const hs3 = hy.map(y => vrij(y + (y < yd ? 64 : -64))), maten = h => h.map(y => mm(y - yd + dh / 2)).join(', ');
    stap(nd > 1 ? 'Hang de deuren' : 'Hang de deur', [`Boor potgaten van 35 mm voor ${ns} scharnieren per deur, op ${maten(hs)} mm vanaf de onderkant van de deur. Boor niet dieper dan de fabrikant aangeeft.`, ...(nv > 1 ? [`Bij de derde deur van links is dat ${maten(hs3)} mm. Zo raken de vijzen in het tussenschot elkaar niet.`, 'Gebruik aan de zijden potscharnieren voor volledig opliggende deuren en aan het tussenschot voor half opliggende deuren.'] : ['Gebruik potscharnieren voor volledig opliggende deuren.']), `Laat overal 3 mm speling. Stel de deuren af met de stelvijzen in het scharnier.`], [25, 15]);
    for (let i = 0; i < nd; i++) {
      const s = i % 2 ? 1 : -1, x = -B / 2 + vak * (i + .5), rand = x + s * vak / 2, binnen = nd > 2 && (i === 1 || i === 2), sch = { s, x: rand, z: zf + 2 };
      deel('Deur', [dw, dh, t], [x, yd, zd], { van: [0, 0, 1], scharnier: sch });
      const dr = parts[parts.length - 1].id;
      (i === 2 ? hs3 : hs).forEach(y => deel('Potscharnier', [34, 44, 12], [rand - s * ((binnen ? t / 2 : t) + 20), y, zf - 5], { van: [0, 0, 1], mee: dr, soort: 'metaal', scharnier: sch }));
      if (!P.gr) deel('Greep', [12, Math.min(160, dh / 3), 24], [x - s * (vak / 2 - 45), Math.min(H - 200, yd + dh / 6) > yd ? Math.min(H - 200, yd + dh / 6) : yd, zd + t / 2 + 12], { van: [0, 0, 1.3], soort: 'metaal', scharnier: sch });
    }
    hw('Potscharnier 35 mm, opliggend', ns * Math.min(nd, 2)); if (nd > 2) hw('Potscharnier 35 mm, half opliggend', ns * 2); hw(BESL.naam + ' (scharnieren)', ns * nd * 4); if (P.gr) { hw('Druksnapper (push-to-open)', nd); stappen[st() - 1].tekst.push('Zonder grepen: zet bovenaan achter elke deur een druksnapper en gebruik scharnieren zonder veer. Duw op de deur om ze te openen.'); } else { hw('Greep', nd); hw(`Greepvijs M4 x ${Math.ceil((t + 7) / 5) * 5}`, nd * 2); }
  }

  /* ---- lades ---- */
  if (P.model === 'ladekast') {
    const nl = P.lades, na = nl * nv, hf = hfront, tk = +P.lt || t,  achter = latten.length ? t + 5 : P.wb ? 9 : 5 /* plaats achter de lade voor de achterlat of de hoekijzers */, L = [600, 550, 500, 450, 400, 350, 300, 250].find(l => l <= d - achter), bl = P.ll ? d - achter : L /* lengte van de ladebak */, bw = bw1 - 26, cl = i => cx[Math.floor(i / nl)];
    const lo = [], hi = []; for (let i = 0; i < na; i++) { const a = p + 1.5 + (i % nl) * (hf + spleet); lo.push(Math.max(a + 15, y0 + 10)); hi.push(Math.min(a + hf - laag, y1 - 10)); }
    /* automatisch: een dunnere bodem als de lade anders te laag wordt */
    const vrij = Math.floor(Math.min(...hi.map((h, i) => h - lo[i]))), auto = bodemDikte(bw), tl = +P.lb || [auto, 10, 8, 6].find(v => v <= auto && vrij - v >= 55) || 6, bh = Math.min(220, vrij - tl);
    if (bh < 55) return { P, fout: `${nl} lades passen niet in een kast van ${H} mm hoog. Kies minder lades${+P.lb > 6 ? ', een dunnere ladebodem' : ''} of een hogere kast.` };
    if (tl < auto) let_op.push(`De ladebodem is ${tl} mm. Voor lades van ${mm(bw)} mm breed is ${auto} mm beter, anders kan hij doorzakken.${+P.lb ? '' : ' Kies minder lades of een hogere kast om daar plaats voor te maken.'}`);
    tip = { nu: bl - 2 * tk }; if (!P.ll && d - achter - L >= 5) tip.door = d - achter - 2 * tk;
    if (!P.ll && L < 600 && L + 50 + achter + tb <= MODELLEN.ladekast.lim.D[1] && past(P, H, L + 50 + achter)) tip = { ...tip, D: L + 50 + achter + tb, dan: L + 50 - 2 * tk, reden: latten.length ? 'Achter de lades zit een lat voor de rug.' : P.wb ? 'Achter de lades zitten de hoekijzers, want boven ligt het werkblad.' : '' };
    const yk = i => lo[i] + tl + bh / 2; lo.slice(0, nl).forEach((_, i) => blok.push(yk(i)));
    const uit = bl + 160, half = Math.round(L * .55);
    stap('Vijs de ladegeleiders in de kast', [`Gebruik kogelgeleiders van ${L} mm. Midden van de geleider op ${lo.slice(0, nl).map((_, i) => mm(yk(i))).join(', ')} mm vanaf de onderkant.`, ...(nv > 1 ? ['Gebruik links en rechts van het tussenschot andere gaatjes van de geleider, zodat de vijzen elkaar niet raken.'] : []), 'Zet de voorkant gelijk met de voorrand van de kast en controleer met een waterpas.'], [28, 22]);
    for (let i = 0; i < na; i++) [-1, 1].forEach(s => {
      deel('Ladegeleider', [12, 42, L], [cl(i) + s * (bw1 / 2 - 6.5), yk(i), zf - L / 2], { van: [0, 0, 1], soort: 'metaal' });
      (i < nl ? [.12, .5, .88] : [.2, .42, .8]).forEach(f => vijs(BESL, [cl(i) + s * (bw1 / 2 - 1), yk(i), zf - L * f], [s, 0, 0]));
    });
    const BAKV = tk === t ? HOOFD : { naam: 'Vijs 3,5 x 40', d: 3.5, len: 40 }, FRV = tk === t ? FRONT : { 15: { naam: 'Houtvijs 4 x 20', d: 4, len: 20 }, 18: { naam: 'Houtvijs 4 x 25', d: 4, len: 25 }, 22: { naam: 'Houtvijs 4 x 30', d: 4, len: 30 } }[t];
    const bak = i => {
      const o = { track: [], lade: i }, off = [0, 0, uit], z0 = zf - bl, r = [];
      [-1, 1].forEach(s => r.push(deel('Lade zijkant', [tk, bh, bl], [cl(i) + s * (bw / 2 - tk / 2), yk(i), zf - bl / 2], { ...o, van: [s, 0, 0] })));
      [[z0 + tk / 2, -1], [zf - tk / 2, 1]].forEach(([z, s]) => r.push(deel('Lade voor- en achterkant', [bw - 2 * tk, bh, tk], [cl(i), yk(i), z], { ...o, van: [0, .8, s * .3] })));
      const ys = bh > 140 ? [-.32, 0, .32] : [-.25, .25];
      [-1, 1].forEach(s => [z0 + tk / 2, zf - tk / 2].forEach(z => { plak([cl(i) + s * (bw / 2 - tk), yk(i), z], [1, bh - 12, tk * .5], bh * tk, { volg: r[0].id }); ys.forEach(f => vijs(BAKV, [cl(i) + s * bw / 2, yk(i) + f * bh, z], [-s, 0, 0], { volg: r[0].id })); }));
      r.forEach(x => x.track = [{ s: st(), off }]); return r;
    };
    const bodem = (i, r) => {
      const x = deel('Ladebodem', [bw, tl, bl], [cl(i), lo[i] + tl / 2, zf - bl / 2], { van: [0, -.5, .4], lade: i, soort: 'rug' }); x.track = [{ s: st(), off: [0, 0, uit] }]; r.push(x);
      const V = tl === 6 ? { naam: 'Vijs 3 x 20', d: 3, len: 20 } : tl <= 10 ? { naam: 'Vijs 3 x 25', d: 3, len: 25 } : tl === 12 ? { naam: 'Vijs 3,5 x 30', d: 3.5, len: 30 } : { naam: `Vijs 3,5 x ${tl + 20}`, d: 3.5, len: tl + 20 }, y = lo[i];
      tussen(zf - bl + 40, zf - 40, 150).forEach(z => [-1, 1].forEach(s => vijs(V, [cl(i) + s * (bw / 2 - tk / 2), y, z], [0, 1, 0], { volg: x.id })));
      tussen(-bw / 2 + 60, bw / 2 - 60, 150).forEach(a => [zf - bl + tk / 2, zf - tk / 2].forEach(z => vijs(V, [cl(i) + a, y, z], [0, 1, 0], { volg: x.id })));
    };
    const bakken = [];
    stap('Maak de eerste ladebak', [`De bak is ${mm(bw)} mm breed: 13 mm speling aan elke kant voor de geleiders. Controleer die maat in de handleiding van jouw geleiders voor je zaagt.`, `De voor- en achterkant zitten tussen de zijkanten. Vijs door de zijkanten.`, ...(bl > L ? [`De bak is ${mm(bl)} mm lang, ${mm(bl - L)} mm langer dan de geleider. Zet de geleider gelijk met de voorkant van de bak.`] : [])], [35, 32]);
    bakken.push(bak(0));
    stap('Bevestig de ladebodem', [`Leg de bak ondersteboven, zet hem haaks en vijs de bodem vast. Plaatdikte: ${tl} mm.`], [35, -22]);
    bodem(0, bakken[0]);
    if (na > 1) { stap(na > 2 ? `Maak de andere ${na - 1} ladebakken` : 'Maak de tweede ladebak', ['Alle bakken zijn even groot. Zaag en boor ze dus samen.'], [35, 25]); for (let i = 1; i < na; i++) { bakken.push(bak(i)); bodem(i, bakken[i]); } }
    stap('Schuif de lades in de kast', ['Vijs het smalle deel van de geleider op het midden van de ladezijkant. Klik de lade daarna in de kast.', 'Controleer of elke lade vlot loopt voor je de fronten plaatst.'], [30, 18]);
    const s1 = st(); bakken.flat().forEach(x => x.track.push({ s: s1, off: [0, 0, half] }));
    stap('Vijs de fronten vast', [...(P.gr ? [`Zaag eerst de bovenrand van elk front schuin: 45 graden aan de achterkant, met vooraan een vlak randje van ${VLAK} mm. Dat is je handgreep. Schuur de rand glad${P.mat === 'melamine' ? ' en werk hem af met verf, want daar zie je de spaanplaat' : ''}.`] : []), P.gr ? `Begin onderaan en houd ${GROEF} mm tussen de fronten. Zaag een paar blokjes van ${GROEF} mm als afstandhouder. Door die groef trek je de lades open.` : `Begin onderaan en houd 3 mm tussen de fronten. Kartonnetjes van 3 mm zijn handig.`, `Vijs van binnenuit door de ladebak. Gebruik hier vijzen van ${FRV.len} mm, langere komen door het front.`], [32, 14]);
    const s2 = st();
    for (let i = 0; i < na; i++) {
      const y = p + 1.5 + (i % nl) * (hf + spleet) + hf / 2, xf = -B / 2 + B / nv * (Math.floor(i / nl) + .5), f = deel('Ladefront', [B / nv - 3, hf, t], [xf, y, zf + t / 2], { van: [0, 0, 1], lade: i, schuin: P.gr ? schuin : 0, track: [{ s: s2, off: [0, 0, half] }] });
      const g = P.gr ? null : deel('Greep', [Math.min(160, B / nv / 3), 12, 24], [xf, y, zf + t + 12], { van: [0, 0, 1.3], lade: i, soort: 'metaal', track: [{ s: s2, off: [0, 0, half] }] });
      [-1, 1].forEach(a => [-1, 1].forEach(b => vijs(FRV, [cl(i) + a * (bw / 2 - tk - 50), yk(i) + b * bh * .28, zf - tk], [0, 0, 1], { volg: f.id })));
      bakken[i].push(f); if (g) bakken[i].push(g);
    }
    stappen.push({ titel: 'Schuif alles dicht en stel af', tekst: ['Controleer of de spleten overal gelijk zijn. Draai een front even los als je het moet verschuiven.'], kijk: [28, 16], fase });
    bakken.flat().forEach(x => x.track.push({ s: st(), off: [0, 0, 0] }));
    parts.filter(x => x.lade !== undefined).forEach(x => { x.schuif = Math.round(L * .85); if (x.naam === 'Ladebodem') x.binnen = `${mm(bw - 2 * tk)} x ${mm(bl - 2 * tk)} x ${mm(bh)}`; });
    hw(`Kogelgeleider ${L} mm (paar)`, na); hw(BESL.naam + ' (geleiders)', na * 12); if (!P.gr) { hw('Greep', na); hw(`Greepvijs M4 x ${Math.ceil((t + tk + 7) / 5) * 5}`, na * 2); }
    vijzen.filter(v => v.naam === BESL.naam).forEach(v => v.teltniet = true);
  }

  fase = 'muur';
  stap('Zet de kast vast aan de muur', ['Gebruik twee hoekijzers, zodat de kast niet kan kantelen. Dat is zeker nodig als er kinderen in huis zijn of als de kast lades heeft.', 'Kies pluggen en vijzen die bij jouw muur passen.', ...(P.wb ? [`Zet de hoekijzers binnenin, onder de bovenkant, want boven komt het werkblad. Vijs door de rug in de muur.${P.model === 'ladekast' ? ' Haal de bovenste lade er even uit.' : ''}`] : [])], P.wb ? [30, 14] : [150, 35]);
  if (P.wb) {
    stappen[st() - 1].doorkijk = true; const h = Math.max(10, Math.min(30, (planken.length ? y1 - planken[planken.length - 1] - t / 2 : 99) - 3)), za = -D / 2 + tb;
    [-1, 1].forEach(s => { deel('Hoekijzer', [30, 3, 30], [s * B * .28, y1 - 1.5, za + 15], { van: [0, 0, 1], soort: 'metaal' }); deel('Hoekijzer', [30, h - 3, 3], [s * B * .28, y1 - 3 - (h - 3) / 2, za + 1.5], { van: [0, 0, 1], soort: 'metaal', dubbel: true }); });
  } else [-1, 1].forEach(s => { deel('Hoekijzer', [40, 3, 40], [s * B * .28, H + 1.5, -D / 2 + 20], { van: [0, 1, 0], soort: 'metaal' }); deel('Hoekijzer', [40, 40, 3], [s * B * .28, H + 23, -D / 2 + 1.5], { van: [0, 1, 0], soort: 'metaal', dubbel: true }); });
  hw(P.wb ? 'Hoekijzer 30 x 30 mm' : 'Hoekijzer 40 x 40 mm', 2); hw('Vijs en plug voor jouw muur', 2); hw('Korte vijs voor het hoekijzer, max. ' + (t - 3) + ' mm', 4);

  /* past elk onderdeel op de gekozen platen? */
  const groot = parts.find(x => x.maat && !past(P, x.L, x.W));
  if (groot) return { P, fout: `${groot.naam} van ${mm(groot.L)} x ${mm(groot.W)} mm past niet op een plaat van ${P.pl} x ${P.pb} mm. ${groot.naam === 'Deur' ? (nv === 1 ? 'Kies een tussenschot of meer delen: dan worden de deuren smaller.' : 'Kies meer delen: dan worden de deuren smaller.') : groot.naam === 'Ladefront' ? 'Kies meer lades of een lagere kast.' : 'Kies grotere platen of een kleinere kast.'}` };

  /* ---- lijsten ---- */
  const zaag = {};
  parts.filter(x => x.maat).forEach(x => { const k = x.naam.replace(/ (links|rechts)$/, '') + '|' + x.maat; (zaag[k] = zaag[k] || { naam: k.split('|')[0], maat: x.maat, L: x.L, W: x.W, T: x.T, n: 0 }).n++; });
  const tel = {}; vijzen.filter(v => !v.teltniet).forEach(v => tel[v.naam] = (tel[v.naam] || 0) + 1);
  const m2 = lijm.reduce((a, l) => a + l.vlak, 0) / 1e6, kg = parts.filter(x => x.maat).reduce((a, x) => a + x.L * x.W * x.T, 0) / 1e9 * M.rho;

  if (latten.length && naden.length === 1 && H - p - rugH <= 150) let_op.push(`De rug is net te hoog voor een plaat van ${P.pl} x ${P.pb} mm. Maak je de kast maximaal ${p + rugH} mm hoog, dan is de rug een stuk en heb je geen achterlat nodig.`);
  /* doorbuiging bij 25 kg per meter plank, gelijk verdeeld */
  if (n) { const b = 5 * .245 * bw1 ** 4 / (384 * M.E * (dpl * t ** 3 / 12)); if (b > bw1 / 200) let_op.push(`De planken zijn ${mm(bw1)} mm lang en zakken met zware boeken naar schatting ${mm(b)} mm door. Kies een dikkere plaat, meer delen${B > MODELLEN[P.model].enkel ? ' of een tussenschot' : ''}.`); }
  if (n && (vakH - n * t) / (n + 1) < 150) let_op.push(`Er is maar ${mm((vakH - n * t) / (n + 1))} mm tussen de planken.`);
  if (nv === 1 && P.model === 'ladekast' && bw1 > 1000) let_op.push(`De lades zijn ${mm(bw1 - 26)} mm breed. Gebruik geleiders voor zware, brede lades (minstens 40 kg) en leg geen al te zware spullen in het midden.`);
  if (nv === 1 && P.model === 'deurkast' && B / 2 > 650) let_op.push(`De deuren zijn ${mm(B / 2 - 3)} mm breed en dus zwaar. Met een tussenschot krijg je vier smallere deuren.`);
  if (B > 1200) let_op.push(`Zet zo'n breed deel in elkaar in de kamer waar het komt: het is zwaar en past misschien niet door de deur.`);
  if (H / D > 5) let_op.push('De kast is hoog en ondiep. Zet ze zeker vast aan de muur.');
  if (!M.lijm) let_op.push('Gewone houtlijm hecht niet op de melaminelaag. Deze kast wordt daarom enkel met vijzen gemaakt.');
  return { P, tip, blok, y0, y1, cx, bw1, m2, koppelvijs: FRONT, boor: HOOFD.boor, parts, vijzen, lijm, stappen, let_op, beslag, zaag: Object.values(zaag).sort((a, b) => b.T - a.T || b.L * b.W - a.L * a.W), tel, gram: Math.ceil(m2 * 180 * 1.2 / 10) * 10, kg, vak: n ? (vakH - n * t) / (n + 1) : null };
}

/* ---- zaagplan ----
   Probeert veel indelingen en houdt de beste: de minste vierkante meter plaat, en daarna de minste platen.
   Elke snede loopt van rand tot rand, zodat je ze met een gewone cirkelzaag of in de winkel kunt zagen. */
const draaibaar = P => P.mat === 'mdf' || P.kl > 0; /* zonder houtnerf mag een stuk ook dwars op de plaat */
function zaagplan(zaag, P, beurten = 2000) {
  const { pl, pb } = P, uit = [], draai = draaibaar(P);
  let z = 7; const kans = () => (z = z * 16807 % 2147483647) / 2147483647; /* vaste reeks: hetzelfde ontwerp geeft altijd hetzelfde plan */
  zaag = zaag.filter(q => !q.blad); /* een werkblad koop je apart */
  /* legt stukken in platen; breed() geeft de breedte van een nieuwe plaat, max = hoogstens zoveel platen */
  const leg = (st, breed, splits, keus, dwars, max = 1e9) => {
    const platen = [];
    for (const s of st) {
      const l = s.L + SNEDE, w = s.W + SNEDE, standen = dwars && s.L !== s.W ? [[l, w], [w, l]] : [[l, w]]; let best = null;
      const kijk = (q, i) => { const r = q.vrij[i]; for (const [a, b] of standen) if (a <= r.l && b <= r.w) { const score = keus === 0 ? Math.min(r.l - a, r.w - b) + (r.l * r.w - a * b) / 1e5 : keus === 1 ? r.l * r.w - a * b : keus === 2 ? r.w - b + (r.l - a) / 1e4 : platen.indexOf(q) * 1e4 + r.y; if (!best || score < best.score) best = { q, i, a, b, score }; } };
      platen.forEach(q => q.vrij.forEach((_, i) => kijk(q, i)));
      if (!best) { if (platen.length >= max) return null; const h = breed(s), q = { pl, pb: h, st: [], vrij: [{ x: 0, y: 0, l: pl + SNEDE, w: h + SNEDE }] }; platen.push(q); kijk(q, 0); if (!best) return null; }
      const { q, i, a, b } = best, r = q.vrij.splice(i, 1)[0], dl = r.l - a, dw = r.w - b;
      q.st.push({ naam: s.naam, L: s.L, W: s.W, x: r.x, y: r.y, l: a - SNEDE, w: b - SNEDE });
      const langs = splits === 0 ? dl * b < dw * a : splits === 1 ? dl > dw : splits === 2;
      if (langs) q.vrij.push({ x: r.x + a, y: r.y, l: dl, w: b }, { x: r.x, y: r.y + b, l: r.l, w: dw }); else q.vrij.push({ x: r.x + a, y: r.y, l: dl, w: r.w }, { x: r.x, y: r.y + b, l: a, w: dw });
      q.vrij = q.vrij.filter(v => v.l > 30 && v.w > 30);
    }
    return platen;
  };
  /* een plaat van l x h zo goed mogelijk vullen; geeft ook terug wat er niet meer bij kon */
  const vul = (st, l, h, splits, keus, dwars) => {
    const q = { pl: l, pb: h, st: [], vrij: [{ x: 0, y: 0, l: l + SNEDE, w: h + SNEDE }], op: 0 }, rest = [];
    for (const s of st) { if (q.vrij.length && plaats(q, s, splits, keus, dwars)) q.op += s.L * s.W; else rest.push(s); }
    q.rest = rest; return q;
  };
  const plaats = (q, s, splits, keus, dwars) => {
    const l = s.L + SNEDE, w = s.W + SNEDE; let best = null;
    for (let i = 0; i < q.vrij.length; i++) { const r = q.vrij[i]; for (let k = dwars && l !== w ? 2 : 1; k--;) { const a = k ? w : l, b = k ? l : w; if (a <= r.l && b <= r.w) { const score = keus ? r.l * r.w - a * b : Math.min(r.l - a, r.w - b); if (!best || score < best.score) best = { i, a, b, score }; } } }
    if (!best) return false;
    const { i, a, b } = best, r = q.vrij.splice(i, 1)[0], dl = r.l - a, dw = r.w - b;
    q.st.push({ naam: s.naam, L: s.L, W: s.W, x: r.x, y: r.y, l: a - SNEDE, w: b - SNEDE });
    const langs = splits === 0 ? dl * b < dw * a : splits === 1 ? dl > dw : splits === 2, v = langs ? [{ x: r.x + a, y: r.y, l: dl, w: b }, { x: r.x, y: r.y + b, l: r.l, w: dw }] : [{ x: r.x + a, y: r.y, l: dl, w: r.w }, { x: r.x, y: r.y + b, l: a, w: dw }];
    v.forEach(u => { if (u.l > 30 && u.w > 30) q.vrij.push(u); }); return true;
  };
  /* mix van maten: haal telkens een paar platen weg en verdeel die stukken opnieuw over de maten die het best gevuld raken */
  const kost = p => p.reduce((a, q) => a + q.pl * q.pb + KLEIN, 0); /* elke plaat telt een beetje mee, anders krijg je te veel kleine */
  function verfijn(p, beurten) {
    const vulling = q => q.st.reduce((a, s) => a + s.L * s.W, 0) / q.pl / q.pb;
    for (let i = 0; i < beurten; i++) {
      const kies = p.map(q => [vulling(q) + kans() * .6, q]).sort((a, b) => a[0] - b[0]).slice(0, 1 + Math.floor(kans() * 4)).map(v => v[1]), was = kost(kies), nieuw = [];
      let st = kies.flatMap(q => q.st), som = 0;
      while (st.length && som < was) {
        let b = null;
        for (let k = 0; k < 14; k++) {
          const f = maten[Math.floor(kans() * 4)], ruis = kans() * .5, [l, h] = PANEEL[Math.floor(kans() * PANEEL.length)];
          const q = vul(st.map(s => [f(s) * (1 + ruis * kans()), s]).sort((a, b) => b[0] - a[0]).map(v => v[1]), l, h, Math.floor(kans() * 4), k % 2, draai && kans() < .6);
          q.punt = q.op / (l * h + KLEIN) * (.95 + .1 * kans()); if (q.st.length && (!b || q.punt > b.punt)) b = q;
        }
        if (!b) continue; nieuw.push(b); st = b.rest; som = kost(nieuw);
      }
      if (!st.length && som <= was) p = p.filter(q => !kies.includes(q)).concat(nieuw);
    }
    return p;
  }
  const maten = [s => s.W * 1e4 + s.L, s => s.L * s.W, s => s.L * 1e4 + s.W, s => s.L + s.W];
  const volgorde = (st, i) => { const f = maten[i % 4]; return [...st].sort((a, b) => f(b) - f(a)); };
  [...new Set(zaag.map(q => q.T))].forEach(T => {
    const st = zaag.filter(q => q.T === T).flatMap(q => Array.from({ length: q.n }, () => q)), som = st.reduce((a, s) => a + s.L * s.W, 0), mix = P.pm && T === PANEELDIKTE ? PANELEN[2500] : [pb];
    let best = null, prijs = Infinity, nu = null, nuPrijs = Infinity;
    const vol = q => q.st.reduce((a, s) => a + s.l * s.w, 0) / pl / q.pb;
    for (let i = 0; i < beurten; i++) {
      /* eerst 128 vaste manieren, daarna telkens de beste volgorde een beetje veranderen */
      let w = { rij: 0, splits: (i >> 2) % 4, keus: (i >> 4) % 4, dwars: draai && i >= 64, h: {} };
      if (i < 128) w.rij = volgorde(st, i % 4);
      else {
        w = { ...nu, rij: nu.rij.slice(), h: { ...nu.h } };
        for (let k = 1 + Math.floor(kans() * 3); k--;) { const a = Math.floor(kans() * st.length), [q] = w.rij.splice(a, 1); w.rij.splice(Math.floor(kans() * st.length), 0, q); }
        if (kans() < .15) w.splits = Math.floor(kans() * 4); if (kans() < .15) w.keus = Math.floor(kans() * 4); if (draai && kans() < .1) w.dwars = !w.dwars;
        if (mix.length > 1 && kans() < .4) w.h[Math.floor(kans() * 12)] = mix[Math.floor(kans() * mix.length)];
      }
      let nr = 0, p = leg(w.rij, s => { const h = w.h[nr++] || pb; return h >= s.W ? h : pb; }, w.splits, w.keus, w.dwars);
      if (!p) continue;
      /* een plaat die niet vol is, kan misschien smaller */
      if (mix.length > 1) p = p.map(q => { const op = vol(q) * pl * q.pb; for (const h of mix.filter(h => h < q.pb && h * pl >= op)) for (let k = 0; k < 6; k++) { const r = leg(volgorde(q.st, k), () => h, k >> 1, k % 3, draai && k % 2, 1); if (r) return r[0]; } return q; });
      /* bij evenveel plaat is het beter als de ene plaat vol is en de andere bijna leeg */
      const echt = p.reduce((a, q) => a + q.pb, 0) + p.length, c = echt - p.reduce((a, q) => a + vol(q) ** 2, 0) / p.length * (mix.length > 1 ? 60 : 300);
      if (echt < prijs || echt === prijs && c < best.c) { prijs = echt; best = p; best.c = c; }
      if (c <= nuPrijs || i >= 128 && kans() < .02 && c < nuPrijs + 20) { nuPrijs = c; nu = w; }
      if (mix.length < 2 && best.length <= Math.ceil(som / pl / pb)) break;
    }
    if (mix.length > 1) best = verfijn(best, beurten);
    uit.push(...best.sort((a, b) => b.pl * b.pb - a.pl * a.pb || b.st.reduce((t, s) => t + s.l * s.w, 0) - a.st.reduce((t, s) => t + s.l * s.w, 0)).map(q => ({ T, pl: q.pl, pb: q.pb, st: q.st })));
  });
  return uit;
}

/* ---- geheel: een of meer losse kasten naast elkaar ----
   G = { B (totaal), H, D, p, t, tb, mat, pl, pb, delen: [{ model, planken, verstel, lades }] } */
const MAXDELEN = 6, KIER = 380;
const deelStd = m => { const d = MODELLEN[m].def, r = { model: m }; ['planken', 'verstel', 'lades'].forEach(k => { if (d[k] !== undefined) r[k] = d[k]; }); return r; };
const geheelStd = m => { const s = standaard(m); return { B: s.B, H: s.H, D: s.D, p: s.p, t: s.t, tb: s.tb, mat: s.mat, pl: s.pl, pb: s.pb, pm: 1, wb: 0, wv: 20, wz: 20, lb: 0, gr: 0, lt: 0, ll: 0, kl: 0, delen: [deelStd(m)] }; };
function grenzen(delen) {
  const r = {}; ['B', 'H', 'D'].forEach(k => r[k] = [Math.max(...delen.map(d => MODELLEN[d.model].lim[k][0])), Math.min(...delen.map(d => MODELLEN[d.model].lim[k][1]))]); return r;
}
/* kant-en-klaar ontwerp: lage ladekast zonder grepen, met een houten blad; 480 mm diep met front */
const greeploos = () => ({ ...geheelStd('ladekast'), B: 1536, H: 673, D: 462, p: 60, mat: 'melamine', wb: 28, wv: 0, wz: 0, gr: 1, ll: 1, kl: 2, delen: [{ model: 'ladekast', lades: 3, schot: true }] });
/* voorstel voor het aantal delen: zo weinig mogelijk zonder tussenschot */
const voorstel = (B, delen) => Math.min(MAXDELEN, Math.max(1, Math.ceil(B / Math.min(...delen.map(d => MODELLEN[d.model].enkel)))));
function schoonGeheel(Q, aantal) {
  if (!Array.isArray(Q.delen)) { const s = schoon(Q); Q = { ...s, delen: [{ model: s.model, planken: s.planken, verstel: s.verstel, lades: s.lades }] }; } /* ontwerp uit een oudere versie */
  let delen = Q.delen.slice(0, MAXDELEN).filter(d => d && MODELLEN[d.model]).map(d => ({ ...deelStd(d.model), ...JSON.parse(JSON.stringify(d)) })), info = '';
  if (!delen.length) delen = [deelStd('boekenkast')];
  const zet = n => { while (delen.length < n) delen.push({ ...delen[delen.length - 1] }); delen.length = n; };
  if (aantal) zet(Math.min(MAXDELEN, Math.max(1, Math.round(aantal) || 1)));
  const [lo, hi] = grenzen(delen).B; let B = Math.round(+Q.B) || geheelStd(delen[0].model).B; B = Math.min(hi * MAXDELEN, Math.max(lo, B));
  const n0 = delen.length, n = Math.min(Math.max(n0, Math.ceil(B / hi)), Math.floor(B / lo));
  if (n !== n0) { zet(n); info = n > n0 ? `Een deel kan maximaal ${hi} mm breed zijn. Daarom zijn er ${n} delen.` : `Een deel is minstens ${lo} mm breed. Daarom ${n === 1 ? 'is er 1 deel' : `zijn er ${n} delen`}.`; }
  const g = grenzen(delen), w = Math.floor(B / n), klem = (v, [a, b]) => Math.min(b, Math.max(a, Math.round(+v) || a));
  const s = delen.map(d => schoon({ ...Q, ...d, B: w, H: klem(Q.H, g.H), D: klem(Q.D, g.D) }));
  const over = v => v === undefined || v === '' ? 20 : klem(v, OVERSTEEK);
  const P = { B: w * n, H: s[0].H, D: s[0].D, p: s[0].p, t: s[0].t, tb: s[0].tb, mat: s[0].mat, pl: s[0].pl, pb: s[0].pb, pm: s[0].pm, wb: BLAD.includes(+Q.wb) ? +Q.wb : 0, wv: over(Q.wv), wz: over(Q.wz), lb: BODEM.includes(+Q.lb) ? +Q.lb : 0, ...Object.fromEntries(Object.entries(KEUZE).map(([k, l]) => [k, l.includes(+Q[k]) ? +Q[k] : 0])), delen: s.map(x => { const r = { model: x.model }; ['planken', 'verstel', 'lades'].forEach(k => { if (x[k] !== undefined) r[k] = x[k]; }); if (x.schot) r.schot = true; return r; }) };
  return { P, info };
}

function bouwGeheel(Q) {
  const { P } = schoonGeheel(Q), n = P.delen.length, w = P.B / n, { delen, ...rest } = P;
  const maak = lb => delen.map(d => bouw({ ...rest, ...d, B: w, lb })); let Ks = maak(P.lb);
  /* automatisch: overal dezelfde ladebodem als dat past, dan heb je maar een soort plaat nodig */
  const dik = [...new Set(Ks.flatMap(k => (k.parts || []).filter(p => p.naam === 'Ladebodem').map(p => p.T)))];
  if (!P.lb && dik.length > 1) { const r = maak(Math.max(...dik)); if (!r.some(k => k.fout)) Ks = r; }
  const f = Ks.findIndex(k => k.fout);
  if (f >= 0) return { P, fout: (n > 1 ? `Kast ${f + 1}: ` : '') + Ks[f].fout };
  if (n === 1) return werkblad({ ...Ks[0], P, w }, Ks, [0]);
  const sleutel = delen.map(d => JSON.stringify(d)), eerste = sleutel.map(s => sleutel.indexOf(s)), stappen = [], kaart = delen.map(() => ({}));
  const zin = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' en ' + a[a.length - 1] : String(a[0]);
  const doe = (fase, titel, tekst) => {
    const bereik = {};
    Ks.forEach((K, i) => {
      const oud = K.stappen.map((s, j) => [s, j + 1]).filter(([s]) => s.fase === fase); if (!oud.length) return;
      if (eerste[i] === i) { bereik[i] = [stappen.length + 1, stappen.length + oud.length]; oud.forEach(([s, j]) => { stappen.push({ ...s, titel: `Kast ${i + 1}: ${s.titel[0].toLowerCase()}${s.titel.slice(1)}`, kast: i }); kaart[i][j] = stappen.length; }); }
      else { const [a, b] = bereik[eerste[i]]; stappen.push({ titel: titel(i, eerste[i]), tekst: [`Herhaal ${a === b ? `stap ${a}` : `stap ${a} tot ${b}`}. ${tekst}`], kijk: [30, 18], kast: i, samen: true }); oud.forEach(([, j]) => kaart[i][j] = stappen.length); }
    });
  };
  doe('romp', (i, j) => `Bouw kast ${i + 1} zoals kast ${j + 1}`, 'Alle maten zijn dezelfde, dus je kunt de platen samen aftekenen en boren.');

  /* kasten verbinden: vijzen door de zijde, niet op de hoogte van een plank of geleider */
  const koppel = [], { t } = P, zf = P.D / 2, VK = Ks[0].koppelvijs;
  for (let i = 0; i < n - 1; i++) {
    const { y0, y1 } = Ks[i], naad = (i + 1 - n / 2) * w, eigen = k => delen[k].model === 'ladekast' ? 28 : 20;
    /* vrije hoogtes zoeken vanuit kast a; ba en bb zijn de speling tot de planken en geleiders in kast a en in de kast ernaast */
    const zoek = (a, b, ba, bb) => {
      const ys = [];
      for (const doel of [y0 + 60, y1 - 60, (y0 + y1) / 2]) {
        let beste = null;
        for (let q = y0 + 26; q < y1 - 25; q += 2) if (Ks[a].blok.every(v => Math.abs(v - q) > ba) && Ks[b].blok.every(v => Math.abs(v - q) > bb) && ys.every(y => Math.abs(y - q) > 60) && (beste === null || Math.abs(q - doel) < Math.abs(beste - doel))) beste = q;
        if (beste !== null) ys.push(beste);
      }
      return ys;
    };
    /* eerst ruim, en alleen als alles dicht op elkaar staat krapper of vanuit de andere kast */
    let ys = [], van = i;
    for (const [a, b, ba, bb] of [[i, i + 1, 34, 34], [i, i + 1, 28, 28], [i, i + 1, eigen(i), 10], [i + 1, i, eigen(i + 1), 10]]) { const r = zoek(a, b, ba, bb); if (r.length > ys.length) { ys = r; van = a; } if (ys.length > 1) break; }
    if (!ys.length) return { P, fout: `Kast ${i + 1} en kast ${i + 2} kunnen niet aan elkaar: er is geen plaats voor vijzen tussen de planken en lades. Kies minder planken of lades, of maak de kast hoger.` };
    const s = van === i ? 1 : -1, voor = zf - 80, achter = -P.D / 2 + P.tb + 50, zs = ys.length > 1 ? [voor, achter] : [0, 1, 2, 3].map(k => voor + (achter - voor) * k / 3);
    ys.forEach(y => zs.forEach(z => koppel.push({ ...VK, pos: [naad - s * t, y, z], dir: [s, 0, 0] })));
  }
  stappen.push({ titel: `Zet de ${n} kasten tegen elkaar`, tekst: ['Zet de kasten eerst op hun definitieve plaats. Samen zijn ze te zwaar om nog te verplaatsen.', 'Zet ze waterpas en trek ze tegen elkaar met lijmklemmen. De voorkanten en bovenkanten moeten gelijk liggen.', `Vijs ze van binnenuit aan elkaar. Gebruik vijzen van ${VK.len} mm: twee zijden zijn samen ${2 * t} mm dik. Gebruik geen lijm, zo kun je de kasten later nog verhuizen.`], kijk: [24, 18], kijk2: [-38 * koppel[0].dir[0], 10] });
  const join = stappen.length; koppel.forEach(v => v.stap = join);

  const wat = i => delen[i].model === 'ladekast' ? 'lades' : 'deuren';
  doe('front', (i, j) => `Monteer de ${wat(i)} van kast ${i + 1} zoals bij kast ${j + 1}`, 'Stel daarna alles af, zodat de spleten overal gelijk zijn.');
  const muur = Ks[0].stappen.find(s => s.fase === 'muur'); stappen.push({ ...muur, titel: 'Zet alle kasten vast aan de muur', tekst: ['Gebruik twee hoekijzers per kast, zodat geen enkele kast kan kantelen. Dat is zeker nodig als er kinderen in huis zijn of als er lades zijn.', ...muur.tekst.slice(1)] });
  Ks.forEach((K, i) => K.stappen.forEach((s, j) => { if (s.fase === 'muur') kaart[i][j + 1] = stappen.length; }));

  const parts = [], vijzen = [], lijm = [], zaag = {}, tel = {}, beslag = {}, ox = delen.map((_, i) => (i - (n - 1) / 2) * w), tel1 = (o, k, c) => o[k] = (o[k] || 0) + c;
  Ks.forEach((K, i) => {
    const pos = p => [p[0] + ox[i], p[1], p[2]], id = v => v && i + '_' + v, kopie = eerste[i] !== i;
    K.parts.forEach(p => parts.push({ ...p, id: id(p.id), mee: id(p.mee), pos: pos(p.pos), kast: i, stap: kaart[i][p.stap], track: kopie ? [] : p.track.map(q => ({ ...q, s: kaart[i][q.s] })), ...(p.scharnier ? { scharnier: { ...p.scharnier, x: p.scharnier.x + ox[i] } } : {}) }));
    K.vijzen.forEach(v => vijzen.push({ ...v, pos: pos(v.pos), volg: id(v.volg), kast: i, stap: kaart[i][v.stap] }));
    K.lijm.forEach(l => lijm.push({ ...l, pos: pos(l.pos), volg: id(l.volg), kast: i, stap: kaart[i][l.stap] }));
    K.zaag.forEach(z => { const k = z.naam + z.maat; if (zaag[k]) zaag[k].n += z.n; else zaag[k] = { ...z }; });
    Object.entries(K.tel).forEach(([k, c]) => tel1(tel, k, c)); Object.entries(K.beslag).forEach(([k, c]) => tel1(beslag, k, c));
  });
  koppel.forEach(v => { vijzen.push(v); tel1(tel, v.naam, 1); });
  return werkblad({ P, tip: (Ks.find(k => k.tip) || {}).tip, w, n, ox, join, kier: ox.map((_, i) => (i - (n - 1) / 2) * KIER), boor: Ks[0].boor, parts, vijzen, lijm, stappen, tel, beslag, kg: Ks.reduce((a, k) => a + k.kg, 0), gram: Math.ceil(Ks.reduce((a, k) => a + k.m2, 0) * 216 / 10) * 10, let_op: [...new Set(Ks.flatMap(k => k.let_op))], zaag: Object.values(zaag).sort((a, b) => b.T - a.T || b.L * b.W - a.L * a.W) }, Ks, ox);
}

/* ---- werkblad: ligt over alle kasten, naden komen boven de zijden van twee kasten ---- */
function werkblad(K, Ks, ox) {
  const { P, w } = K, { B, H, D, t, wb, wv, wz } = P, n = ox.length; if (!wb) return K;
  const voor = Math.max(...P.delen.map(d => ({ boekenkast: 0, ladekast: t, deurkast: t + 2 }[d.model]))), diep = D + voor + wv, stukken = [];
  for (let i = 0, a = -B / 2 - wz; i < n;) {
    let j = i, b; const eind = k => k === n - 1 ? B / 2 + wz : (k + 1) * w - B / 2;
    while (j + 1 < n && eind(j + 1) - a <= BLADLENGTE) j++;
    b = eind(j); stukken.push([a, b]); a = b; i = j + 1;
  }
  const len = [25, 30, 35, 40, 45, 50, 60].filter(l => l <= t + wb - 5).pop(), V = { naam: `Houtvijs 4 x ${len}`, d: 4, len }, stap = K.stappen.length + 1, ns = stukken.length;
  const parts = stukken.map(([a, b], i) => { const s = [b - a, diep].sort((p, q) => q - p); return { id: 'blad' + i, naam: 'Werkblad', size: [b - a, wb, diep], pos: [(a + b) / 2, H + wb / 2, -D / 2 + diep / 2], stap, van: [0, 1, 0], soort: 'blad', track: [], maat: `${mm(s[0])} x ${mm(s[1])} x ${wb}`, L: s[0], W: s[1], T: wb }; });
  const vijzen = Ks.flatMap((k, i) => k.cx.flatMap(c => tussen(c - k.bw1 / 2 + 50, c + k.bw1 / 2 - 50, 500).flatMap(x => [D / 2 - (P.gr ? 80 : 60), -D / 2 + P.tb + 60].map(z => ({ ...V, pos: [ox[i] + x, k.y1, z], dir: [0, 1, 0], stap })))));
  const zaag = {}; parts.forEach(p => (zaag[p.maat] = zaag[p.maat] || { naam: 'Werkblad', maat: p.maat, L: p.L, W: p.W, T: p.T, n: 0, blad: true }).n++);
  const dicht = P.delen.some(d => d.model === 'ladekast');
  return { ...K, parts: [...K.parts, ...parts], vijzen: [...K.vijzen, ...vijzen], zaag: [...Object.values(zaag), ...K.zaag],
    tel: { ...K.tel, [V.naam]: (K.tel[V.naam] || 0) + vijzen.length }, beslag: ns > 1 ? { ...K.beslag, Werkbladverbinder: (ns - 1) * 2 } : K.beslag,
    kg: K.kg + parts.reduce((a, p) => a + p.L * p.W * p.T, 0) / 1e9 * 700,
    let_op: [...K.let_op, `Met het werkblad is de kast ${H + wb} mm hoog.${H + wb > 1100 ? ' Dat is hoog om aan te werken: een keukenblad ligt meestal rond 900 mm.' : ''}`],
    stappen: [...K.stappen, { titel: 'Leg het werkblad erop', doorkijk: true, kijk: [28, 26], kijk2: [28, 8], tekst: [
      `Leg het werkblad gelijk met de achterkant. Het steekt vooraan ${wv} mm uit voorbij ${voor ? 'de fronten' : 'de zijden'}${wz ? ` en links en rechts ${wz} mm` : ''}.`,
      ...(ns > 1 ? [`Het blad bestaat uit ${ns} stukken. Elke naad ligt boven de plek waar twee kasten samenkomen. Trek de stukken tegen elkaar met twee werkbladverbinders per naad en dicht de naad af.`] : []),
      `Vijs het van onder vast, door de bovenkant van de kast. Boor de bovenkant voor met 4,5 mm. Gebruik vijzen van ${len} mm: langere komen door het blad.${dicht ? ' Haal de bovenste lades er even uit.' : ''}`,
      'Gebruik geen lijm, zo kun je het blad later vervangen.'] }] };
}
