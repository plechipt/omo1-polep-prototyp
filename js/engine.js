// Procesní jádro prototypu – TO-BE „Zpracování a realizace zakázky na custom polep“.
// Čistá logika bez UI: běží v prohlížeči i v Node (testy). Každá funkce odpovídá prvku TO-BE modelu (ID v komentáři).

export const STAVY = [
  'NOVA', 'CEKA_NA_DOPLNENI', 'K_TRIAZI', 'ODMITNUTA', 'V_NAVRHU', 'NAHLED_K_ODESLANI',
  'CEKA_NA_ZPETNOU_VAZBU', 'V_REVIZI', 'K_NABIDCE_PLACENE_REVIZE', 'CEKA_NA_ROZHODNUTI_O_REVIZI',
  'CEKA_NA_DOPLATEK', 'CEKA_NA_PLATBU', 'PO_UPOMINCE', 'K_EXPORTU', 'K_ODESLANI', 'DOKONCENA', 'ZRUSENA',
];
export const KONCOVE = ['ODMITNUTA', 'DOKONCENA', 'ZRUSENA'];

// Povolené přechody (Ú5 kap. 7.3). Cokoli jiného je chyba – hlídá to prechod().
const PRECHODY = {
  NOVA: ['K_TRIAZI', 'CEKA_NA_DOPLNENI'],
  CEKA_NA_DOPLNENI: ['NOVA'],
  K_TRIAZI: ['V_NAVRHU', 'ODMITNUTA'],
  V_NAVRHU: ['NAHLED_K_ODESLANI'],
  NAHLED_K_ODESLANI: ['CEKA_NA_ZPETNOU_VAZBU', 'V_NAVRHU', 'V_REVIZI'],
  CEKA_NA_ZPETNOU_VAZBU: ['CEKA_NA_PLATBU', 'V_REVIZI', 'K_NABIDCE_PLACENE_REVIZE'],
  V_REVIZI: ['NAHLED_K_ODESLANI'],
  K_NABIDCE_PLACENE_REVIZE: ['CEKA_NA_ROZHODNUTI_O_REVIZI'],
  CEKA_NA_ROZHODNUTI_O_REVIZI: ['CEKA_NA_DOPLATEK', 'ZRUSENA'],
  CEKA_NA_DOPLATEK: ['V_REVIZI', 'ZRUSENA'],
  CEKA_NA_PLATBU: ['K_EXPORTU', 'PO_UPOMINCE'],
  PO_UPOMINCE: ['K_EXPORTU', 'ZRUSENA'],
  K_EXPORTU: ['K_ODESLANI'],
  K_ODESLANI: ['DOKONCENA', 'K_EXPORTU'],
};

export const POVOLENE_FORMATY = ['SVG', 'AI', 'EPS', 'PDF', 'PNG', 'JPG'];
const VEKTOROVE = ['SVG', 'AI', 'EPS', 'PDF'];
const MB = 1024 * 1024;
const DEN = 24 * 3600 * 1000;

export class AppError extends Error {
  constructor(kod, zprava, pole) { super(zprava); this.kod = kod; this.pole = pole; }
}

// ---------- stav aplikace ----------
export function novyStav(now = Date.now()) {
  return {
    now,
    nastaveni: { LIMIT_REVIZI: 2, SPLATNOST_DNI: 7, LHUTA_PO_UPOMINCE_DNI: 3, LHUTA_DOPLATEK_DNI: 7 },
    citace: { zakazka: 0, faktura: 0, id: 0 },
    zakaznici: [], zakazky: [], prilohy: [], chyby: [], kola: [], nabidky: [],
    faktury: [], platby: [], zpravy: [], udalosti: [], upozorneni: [],
    uzivatele: [
      { id: 'u-manazer', jmeno: 'Marek Bulíček', email: 'manazer@teriyaki.test', role: 'MANAZER' },
      { id: 'u-designer', jmeno: 'Jakub Plecháč', email: 'designer@teriyaki.test', role: 'DESIGNER' },
      { id: 'u-majitel', jmeno: 'Majitel', email: 'majitel@teriyaki.test', role: 'MAJITEL' },
      { id: 'u-spravce', jmeno: 'Správce systému', email: 'spravce@teriyaki.test', role: 'SPRAVCE' },
    ],
  };
}

const nid = (st, p) => `${p}-${++st.citace.id}`;

function token() {
  const b = new Uint8Array(32); // 256 bitů entropie (NFR-07 vyžaduje ≥ 128)
  globalThis.crypto.getRandomValues(b);
  let s = ''; for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function zakazka(st, id) {
  const z = st.zakazky.find((x) => x.id === id || x.cislo === id);
  if (!z) throw new AppError(404, 'Zakázka nenalezena');
  return z;
}

export function zakazkaPodleTokenu(st, tok) {
  const z = st.zakazky.find((x) => x.token === tok && x.tokenPlatny);
  if (!z) throw new AppError(404, 'Odkaz je neplatný nebo vypršel'); // AC-53
  return z;
}

function role(user, ...povolene) {
  if (!user || !povolene.includes(user.role)) throw new AppError(403, 'Na tuto akci nemáte oprávnění'); // FR-26, AC-45
}

function ocekavanyStav(z, ...stavy) {
  if (!stavy.includes(z.stav)) throw new AppError(409, `Akce není ve stavu ${z.stav} dostupná`);
}

// Každá změna stavu se zapíše do Události (FR-24, NFR-10).
function prechod(st, z, do_, puvodce, poznamka = '') {
  const ze = z.stav;
  if (ze && KONCOVE.includes(ze)) throw new AppError(409, 'Zakázka je uzavřená, stav nelze změnit'); // AC-38
  if (ze && !(PRECHODY[ze] || []).includes(do_)) throw new AppError(409, `Nepovolený přechod ${ze} → ${do_}`);
  z.stav = do_;
  z.zmenaStavu = st.now;
  if (KONCOVE.includes(do_)) z.ukonceno = st.now;
  st.udalosti.push({ id: nid(st, 'ev'), zakazkaId: z.id, zeStavu: ze || null, doStavu: do_, cas: st.now, puvodce, poznamka });
}

// IF-01 – e-mailová služba (v prototypu simulovaná schránka, P-01).
function poslatEmail(st, z, typ, predmet, telo, odkaz) {
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  const m = { id: nid(st, 'msg'), zakazkaId: z.id, cislo: z.cislo, typ, prijemce: zak.email, predmet, telo, odkaz: odkaz || null, vytvoreno: st.now, odeslano: st.now, pokusy: 1, stav: 'ODESLANO' };
  st.zpravy.push(m);
  return m;
}

const kc = (n) => n.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/ /g, ' ') + ' Kč'; // NFR-13
export const formatKc = kc;

// ---------- UC-01: online poptávka ----------
function prilohaZeSouboru(st, zakazkaId, typ, f, nahral) {
  const fmt = (f.name.split('.').pop() || '').toUpperCase().replace('JPEG', 'JPG');
  return { id: nid(st, 'f'), zakazkaId, typ, nazev: f.name, format: fmt, velikost: f.size, jeVektor: VEKTOROVE.includes(fmt), nahral, nahrano: st.now, data: f.data || null };
}

// NFR-11 – kontrola souboru už při nahrávání (UC-01 E1, AC-58).
export function kontrolaSouboru(f) {
  const fmt = (f.name.split('.').pop() || '').toUpperCase().replace('JPEG', 'JPG');
  if (!POVOLENE_FORMATY.includes(fmt)) return `Soubor ${f.name}: nepovolený formát (povoleno ${POVOLENE_FORMATY.join(', ')})`;
  if (f.size > 25 * MB) return `Soubor ${f.name}: větší než 25 MB`;
  return null;
}

function kontrolaPriloh(soubory) {
  const chyby = soubory.map(kontrolaSouboru).filter(Boolean);
  const celkem = soubory.reduce((s, f) => s + f.size, 0);
  if (celkem > 100 * MB) chyby.push('Přílohy poptávky dohromady přesahují 100 MB');
  if (chyby.length) throw new AppError(422, chyby.join('; '), 'prilohy');
}

// Start_Form – „Poptávka přijata z online formuláře“ (FR-01, FR-05)
export function podatPoptavku(st, f) {
  const soubory = [...(f.loga || []), ...(f.reference || [])];
  kontrolaPriloh(soubory);
  const zak = { id: nid(st, 'c'), jmenoNazev: f.jmeno || '', email: f.email || '', adresa: f.adresa || '', ico: f.ico || '', vytvoreno: st.now, anonymizovano: false };
  st.zakaznici.push(zak);
  const rok = new Date(st.now).getFullYear();
  const z = {
    id: nid(st, 'z'), cislo: `ZK-${rok}-${String(++st.citace.zakazka).padStart(4, '0')}`, zakaznikId: zak.id, stav: null,
    typVozu: f.typVozu || '', hexBarvy: f.hexBarvy || [], popisStylu: f.popisStylu || '', pozadovanyTermin: f.termin || '',
    rozsah: '', potvrzenyTermin: '', kapacitaPoznamka: '', cena: null, designerId: null,
    pocetBezplatnychRevizi: 0, pocetValidaci: 0, duvodUkonceni: null, zduvodneniOdmitnuti: '',
    token: token(), tokenPlatny: true, prijato: st.now, ukonceno: null, zmenaStavu: st.now,
  };
  st.zakazky.push(z);
  for (const s of f.loga || []) st.prilohy.push(prilohaZeSouboru(st, z.id, 'LOGO', s, 'ZAKAZNIK'));
  for (const s of f.reference || []) st.prilohy.push(prilohaZeSouboru(st, z.id, 'REFERENCE', s, 'ZAKAZNIK'));
  prechod(st, z, 'NOVA', 'ZAKAZNIK', 'Poptávka přijata z online formuláře');
  poslatEmail(st, z, 'POTVRZENI_PRIJETI', `Potvrzení přijetí poptávky ${z.cislo}`, `Děkujeme, vaši poptávku jsme přijali pod číslem ${z.cislo}.`);
  validovat(st, z);
  return z;
}

// AUT-01 Validate_Form + GW_Valid (FR-02). Vyhodnotí všechna pravidla, nezastaví se na první chybě.
export function validovat(st, z) {
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  const pr = st.prilohy.filter((p) => p.zakazkaId === z.id);
  const ch = [];
  const add = (pole, popis, zavaznost = 'CHYBA') => ch.push({ pole, popis, zavaznost });
  if (!zak.jmenoNazev.trim()) add('Jméno / název týmu', 'Vyplňte jméno nebo název týmu.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(zak.email)) add('E-mail', 'Zadejte platný e-mail.');
  if (!zak.adresa.trim()) add('Fakturační adresa', 'Vyplňte fakturační adresu.');
  if (zak.ico && !/^\d{8}$/.test(zak.ico)) add('IČO', 'IČO musí mít 8 číslic.');
  if (!z.typVozu.trim()) add('Typ vozu', 'Vyplňte typ vozu.');
  if (!z.hexBarvy.length || z.hexBarvy.length > 10) add('HEX barvy', 'Zadejte 1 až 10 barev.');
  else if (z.hexBarvy.some((h) => !/^#[0-9A-Fa-f]{6}$/.test(h))) add('HEX barvy', 'Každá barva musí mít tvar #RRGGBB.');
  if (!z.popisStylu.trim()) add('Popis stylu', 'Popište požadovaný styl.');
  const dnes = new Date(st.now).toISOString().slice(0, 10);
  if (!z.pozadovanyTermin || z.pozadovanyTermin <= dnes) add('Požadovaný termín', 'Termín musí být pozdější než dnešní datum.');
  if (!pr.some((p) => p.typ === 'LOGO')) add('Loga', 'Přiložte alespoň 1 logo.');
  if (!pr.some((p) => p.typ === 'REFERENCE')) add('Vizuální reference', 'Přiložte alespoň 1 vizuální referenci.');
  if (pr.some((p) => p.typ === 'LOGO' && !p.jeVektor)) add('Loga', 'Logo není ve vektorovém formátu', 'UPOZORNENI'); // AC-05

  z.pocetValidaci += 1;
  st.chyby = st.chyby.filter((c) => c.zakazkaId !== z.id);
  ch.forEach((c) => st.chyby.push({ id: nid(st, 'ch'), zakazkaId: z.id, pruchod: z.pocetValidaci, ...c }));
  const chyby = ch.filter((c) => c.zavaznost === 'CHYBA');
  if (!chyby.length) {
    prechod(st, z, 'K_TRIAZI', 'SYSTEM', 'Formulář úplný a validní');
  } else {
    prechod(st, z, 'CEKA_NA_DOPLNENI', 'SYSTEM', `${chyby.length} chyb(y) ve formuláři`);
    // AUT-02 Request_Supplement (FR-03)
    poslatEmail(st, z, 'VYZVA_K_DOPLNENI', `Doplňte prosím poptávku ${z.cislo}`,
      'Ve vaší poptávce chybí nebo jsou chybné tyto položky:\n' + chyby.map((c) => `• ${c.pole}: ${c.popis}`).join('\n'),
      `#/z/${z.token}`);
  }
  return ch;
}

// Receive_Supplement (FR-04) – doplnění ke stejné zakázce a nová kontrola.
export function doplnit(st, tok, f) {
  const z = zakazkaPodleTokenu(st, tok);
  ocekavanyStav(z, 'CEKA_NA_DOPLNENI');
  kontrolaPriloh([...(f.loga || []), ...(f.reference || [])]);
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  for (const k of ['jmenoNazev', 'email', 'adresa', 'ico']) if (f[k] !== undefined) zak[k] = f[k];
  for (const k of ['typVozu', 'hexBarvy', 'popisStylu']) if (f[k] !== undefined) z[k] = f[k];
  if (f.termin !== undefined) z.pozadovanyTermin = f.termin;
  for (const s of f.loga || []) st.prilohy.push(prilohaZeSouboru(st, z.id, 'LOGO', s, 'ZAKAZNIK'));
  for (const s of f.reference || []) st.prilohy.push(prilohaZeSouboru(st, z.id, 'REFERENCE', s, 'ZAKAZNIK'));
  prechod(st, z, 'NOVA', 'ZAKAZNIK', 'Přijmout doplněné údaje');
  return validovat(st, z);
}

// ---------- UC-02: triáž ----------
export function triaz(st, user, id, t) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'K_TRIAZI');
  const chybi = [];
  if (!t.cena || Number(t.cena) <= 0) chybi.push('cena');
  if (!t.designerId) chybi.push('designer');
  if (!t.rozsah?.trim()) chybi.push('rozsah');
  if (!t.potvrzenyTermin) chybi.push('potvrzený termín');
  if (chybi.length) throw new AppError(422, `Pro přijetí chybí: ${chybi.join(', ')}`, chybi); // AC-09
  Object.assign(z, { rozsah: t.rozsah, potvrzenyTermin: t.potvrzenyTermin, kapacitaPoznamka: t.kapacita || '', cena: Number(t.cena), designerId: t.designerId });
  prechod(st, z, 'V_NAVRHU', user.id, 'Triáž: zakázka přijata');
}

export function odmitnout(st, user, id, duvod) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'K_TRIAZI');
  if (!duvod || duvod.trim().length < 20) throw new AppError(422, 'Zdůvodnění musí mít alespoň 20 znaků', 'duvod'); // AC-11
  z.zduvodneniOdmitnuti = duvod.trim();
  z.duvodUkonceni = 'ODMITNUTI';
  prechod(st, z, 'ODMITNUTA', user.id, 'Odeslat zdůvodněné odmítnutí zakázky');
  poslatEmail(st, z, 'ODMITNUTI', `Zakázka ${z.cislo} byla odmítnuta`, `Vaši zakázku bohužel nemůžeme přijmout. Důvod: ${z.zduvodneniOdmitnuti}`);
  z.tokenPlatny = false;
}

// ---------- UC-03 / UC-05: návrh, revize, náhled ----------
export function nahratNahled(st, user, id, soubory) {
  role(user, 'DESIGNER');
  const z = zakazka(st, id);
  if (z.designerId !== user.id) throw new AppError(403, 'Zakázka vám není přidělena');
  ocekavanyStav(z, 'V_NAVRHU', 'V_REVIZI');
  const obr = (soubory || []).filter((s) => /\.(png|jpe?g)$/i.test(s.name));
  if (!obr.length) throw new AppError(422, 'Nahrajte alespoň 1 obrázek náhledu (PNG/JPG)', 'nahled'); // AC-14
  kontrolaPriloh(obr);
  for (const s of obr) st.prilohy.push({ ...prilohaZeSouboru(st, z.id, 'NAHLED', s, user.id), kolo: null });
  prechod(st, z, 'NAHLED_K_ODESLANI', user.id, z.stav === 'V_REVIZI' ? 'Zapracovat souhrn připomínek' : 'Vytvořit návrh a 3D náhled');
}

// UC-03 A1 – manažer vrátí náhled designerovi (interní krok).
export function vratitNahled(st, user, id, poznamka) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'NAHLED_K_ODESLANI');
  const zpet = st.kola.some((k) => k.zakazkaId === z.id) ? 'V_REVIZI' : 'V_NAVRHU';
  prechod(st, z, zpet, user.id, `Náhled vrácen: ${poznamka || ''}`);
}

// Send_Preview (FR-10)
export function odeslatNahled(st, user, id) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'NAHLED_K_ODESLANI');
  const kola = st.kola.filter((k) => k.zakazkaId === z.id);
  const kolo = { id: nid(st, 'k'), zakazkaId: z.id, poradi: kola.length + 1, odeslano: st.now, rozhodnuti: null, pripominky: [], odpovedPrijata: null, typRevize: null };
  st.kola.push(kolo);
  st.prilohy.filter((p) => p.zakazkaId === z.id && p.typ === 'NAHLED' && !p.kolo).forEach((p) => (p.kolo = kolo.id));
  prechod(st, z, 'CEKA_NA_ZPETNOU_VAZBU', user.id, `Odeslán náhled, kolo ${kolo.poradi}`);
  poslatEmail(st, z, 'NAHLED', `Náhled návrhu ${z.cislo} (kolo ${kolo.poradi})`, 'Posíláme náhled návrhu. Všechny připomínky prosím uveďte najednou ve formuláři.', `#/z/${z.token}`);
  return kolo;
}

export function aktualniKolo(st, z) {
  const kola = st.kola.filter((k) => k.zakazkaId === z.id).sort((a, b) => b.poradi - a.poradi);
  return kola[0] || null;
}

// ---------- UC-04: konsolidovaná zpětná vazba ----------
export function zpetnaVazba(st, tok, { rozhodnuti, pripominky = [] }) {
  const z = zakazkaPodleTokenu(st, tok);
  const kolo = aktualniKolo(st, z);
  if (kolo && kolo.rozhodnuti) throw new AppError(409, 'Zpětná vazba k tomuto kolu již byla odeslána'); // AC-18
  ocekavanyStav(z, 'CEKA_NA_ZPETNOU_VAZBU');
  const body = pripominky.map((p) => p.trim()).filter(Boolean);
  if (rozhodnuti === 'PRIPOMINKY' && !body.length) throw new AppError(422, 'Uveďte alespoň 1 připomínku', 'pripominky'); // AC-17
  if (!['SCHVALENO', 'PRIPOMINKY'].includes(rozhodnuti)) throw new AppError(422, 'Zvolte, zda návrh schvalujete', 'rozhodnuti');
  Object.assign(kolo, { rozhodnuti, pripominky: body, odpovedPrijata: st.now });

  if (rozhodnuti === 'SCHVALENO') { // GW_Approved = Ano → AUT-03
    vystavitFakturu(st, z, 'ZAKLADNI', z.cena, 'CEKA_NA_PLATBU', 'Návrh schválen → automaticky vystavena faktura');
    return;
  }
  // GW_Free_Revisions (FR-12)
  if (z.pocetBezplatnychRevizi < st.nastaveni.LIMIT_REVIZI) {
    z.pocetBezplatnychRevizi += 1;
    kolo.typRevize = 'BEZPLATNA';
    prechod(st, z, 'V_REVIZI', 'ZAKAZNIK', `Bezplatná revize ${z.pocetBezplatnychRevizi}/${st.nastaveni.LIMIT_REVIZI}`);
  } else {
    prechod(st, z, 'K_NABIDCE_PLACENE_REVIZE', 'ZAKAZNIK', 'Bezplatné revize vyčerpány');
  }
}

// ---------- UC-06: placená revize ----------
export function nabidnoutRevizi(st, user, id, cena) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'K_NABIDCE_PLACENE_REVIZE');
  if (!cena || Number(cena) <= 0) throw new AppError(422, 'Zadejte cenu placené revize větší než 0', 'cena'); // AC-23
  const n = { id: nid(st, 'n'), zakazkaId: z.id, koloId: aktualniKolo(st, z).id, cena: Number(cena), odeslano: st.now, rozhodnuti: null, rozhodnuto: null };
  st.nabidky.push(n);
  prechod(st, z, 'CEKA_NA_ROZHODNUTI_O_REVIZI', user.id, `Nabídka placené revize ${kc(n.cena)}`);
  poslatEmail(st, z, 'NABIDKA_REVIZE', `Nabídka placené revize – ${z.cislo}`, `Bezplatné revize jsou vyčerpány. Další revize stojí ${kc(n.cena)}. Souhlasíte?`, `#/z/${z.token}`);
}

export function rozhodnoutORevizi(st, tok, souhlas) {
  const z = zakazkaPodleTokenu(st, tok);
  ocekavanyStav(z, 'CEKA_NA_ROZHODNUTI_O_REVIZI');
  const n = st.nabidky.filter((x) => x.zakazkaId === z.id).pop();
  n.rozhodnuti = souhlas ? 'SOUHLAS' : 'NESOUHLAS';
  n.rozhodnuto = st.now;
  if (souhlas) vystavitFakturu(st, z, 'DOPLATKOVA', n.cena, 'CEKA_NA_DOPLATEK', 'Placená revize přijata → doplatková faktura', n.id); // AUT-07
  else zrusit(st, z, 'NESOUHLAS_S_PLACENOU_REVIZI'); // AUT-06
}

// ---------- UC-07: faktury, platby, upomínky ----------
// AUT-03 Invoice / AUT-07 Invoice_Revision. Splatnost se počítá z nastavení v okamžiku vystavení (AC-46).
function vystavitFakturu(st, z, typ, castka, novyStav, poznamka, nabidkaId = null) {
  const cislo = String(new Date(st.now).getFullYear()) + String(++st.citace.faktura).padStart(4, '0');
  const dny = typ === 'DOPLATKOVA' ? st.nastaveni.LHUTA_DOPLATEK_DNI : st.nastaveni.SPLATNOST_DNI;
  const f = { id: nid(st, 'inv'), zakazkaId: z.id, nabidkaId, cislo, typ, castka, vystaveno: st.now, splatnost: st.now + dny * DEN, platebniOdkaz: `#/platba/${cislo}`, stav: 'VYSTAVENA', upominkaOdeslana: null, lhutaPoUpomince: null, uhrazeno: null };
  st.faktury.push(f);
  prechod(st, z, novyStav, 'SYSTEM', poznamka);
  poslatEmail(st, z, typ === 'DOPLATKOVA' ? 'DOPLATKOVA_FAKTURA' : 'FAKTURA', `Faktura ${cislo} – ${z.cislo}`,
    `Částka ${kc(castka)}, VS ${cislo}, splatnost ${new Date(f.splatnost).toLocaleDateString('cs-CZ')}.`, f.platebniOdkaz);
  return f;
}

// AUT-04 – notifikace z platební brány / banky (IF-02, simulátor). Idempotentní podle externího ID.
export function prijmoutPlatbu(st, { externiId, vs, castka, zdroj = 'BRANA' }) {
  if (st.platby.some((p) => p.externiId === externiId)) return { ignorovano: true };
  const p = { id: nid(st, 'pay'), fakturaId: null, externiId, vs, castka: Number(castka), mena: 'CZK', prijato: st.now, stav: 'NESPAROVANA', zdroj };
  st.platby.push(p);
  const f = st.faktury.find((x) => x.cislo === vs);
  if (!f || f.stav === 'ZRUSENA' || f.stav === 'UHRAZENA' || p.castka < f.castka) { // AC-32, AC-33
    st.upozorneni.push({ cas: st.now, text: `Nespárovaná platba ${kc(p.castka)} (VS ${vs || '—'})` });
    return p;
  }
  p.fakturaId = f.id; p.stav = zdroj === 'RUCNE' ? 'RUCNE_POTVRZENA' : 'SPAROVANA';
  f.stav = 'UHRAZENA'; f.uhrazeno = st.now;
  const z = st.zakazky.find((x) => x.id === f.zakazkaId);
  if (f.typ === 'DOPLATKOVA') {
    aktualniKolo(st, z).typRevize = 'PLACENA';
    prechod(st, z, 'V_REVIZI', 'SYSTEM', 'Potvrzení doplatku přijato → placená revize');
  } else {
    prechod(st, z, 'K_EXPORTU', 'SYSTEM', z.stav === 'PO_UPOMINCE' ? 'Platba přijata po upomínce' : 'Potvrzení platby přijato');
  }
  return p;
}

// UC-07 E2 – ruční přiřazení nespárované platby (Manažer / Majitel).
export function priraditPlatbu(st, user, platbaId, fakturaCislo) {
  role(user, 'MANAZER', 'MAJITEL');
  const p = st.platby.find((x) => x.id === platbaId);
  if (!p || p.stav !== 'NESPAROVANA') throw new AppError(409, 'Platbu nelze přiřadit');
  st.platby = st.platby.filter((x) => x !== p);
  return prijmoutPlatbu(st, { externiId: p.externiId, vs: fakturaCislo, castka: p.castka, zdroj: 'RUCNE' });
}

// IF-04 – plánovač: vyhodnotí časovače P7D / P3D (AUT-05, AUT-06).
export function tick(st) {
  for (const f of st.faktury) {
    const z = st.zakazky.find((x) => x.id === f.zakazkaId);
    if (f.stav === 'VYSTAVENA' && st.now >= f.splatnost) {
      if (f.typ === 'DOPLATKOVA') { zrusit(st, z, 'NEUHRAZEN_DOPLATEK'); continue; } // Revision_Payment_Due
      f.stav = 'PO_SPLATNOSTI'; f.upominkaOdeslana = st.now;
      f.lhutaPoUpomince = st.now + st.nastaveni.LHUTA_PO_UPOMINCE_DNI * DEN;
      prechod(st, z, 'PO_UPOMINCE', 'SYSTEM', 'Splatnost faktury uplynula → upomínka');
      poslatEmail(st, z, 'UPOMINKA', `Upomínka – faktura ${f.cislo}`, `Faktura ${f.cislo} na ${kc(f.castka)} je po splatnosti. Uhraďte ji prosím do 3 dnů, jinak bude zakázka zrušena.`, f.platebniOdkaz);
    } else if (f.stav === 'PO_SPLATNOSTI' && st.now >= f.lhutaPoUpomince && z.stav === 'PO_UPOMINCE') {
      zrusit(st, z, 'NEUHRAZENO_PO_UPOMINCE'); // Reminder_Deadline
    }
  }
}

export function posunoutCas(st, dny) {
  st.now += dny * DEN;
  tick(st);
}

// Cancel_Notice + End_Cancel (FR-20)
function zrusit(st, z, duvod) {
  z.duvodUkonceni = duvod;
  st.faktury.filter((f) => f.zakazkaId === z.id && f.stav !== 'UHRAZENA').forEach((f) => (f.stav = 'ZRUSENA'));
  prechod(st, z, 'ZRUSENA', 'SYSTEM', `Zakázka zrušena: ${duvod}`);
  const texty = { NESOUHLAS_S_PLACENOU_REVIZI: 'nesouhlasili jste s placenou revizí', NEUHRAZEN_DOPLATEK: 'doplatek nebyl uhrazen v termínu', NEUHRAZENO_PO_UPOMINCE: 'faktura nebyla uhrazena ani po upomínce' };
  poslatEmail(st, z, 'OZNAMENI_O_ZRUSENI', `Zakázka ${z.cislo} byla zrušena`, `Zakázku jsme zrušili, protože ${texty[duvod]}.`);
  z.tokenPlatny = false;
}

// ---------- UC-08: finální soubory ----------
export function nahratFinalni(st, user, id, soubory, zkontrolovano) {
  role(user, 'DESIGNER');
  const z = zakazka(st, id);
  if (z.designerId !== user.id) throw new AppError(403, 'Zakázka vám není přidělena');
  ocekavanyStav(z, 'K_EXPORTU'); // AC-39 – před platbou 409
  if (!soubory?.length) throw new AppError(422, 'Nahrajte alespoň 1 finální soubor', 'soubory');
  if (!zkontrolovano) throw new AppError(422, 'Potvrďte „Soubory zkontrolovány“', 'zkontrolovano'); // AC-40
  kontrolaPriloh(soubory);
  for (const s of soubory) st.prilohy.push(prilohaZeSouboru(st, z.id, 'FINALNI_SOUBOR', s, user.id));
  prechod(st, z, 'K_ODESLANI', user.id, 'Exportovat a zkontrolovat finální soubory');
}

export function vratitExport(st, user, id, poznamka) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'K_ODESLANI');
  prechod(st, z, 'K_EXPORTU', user.id, `Soubory vráceny: ${poznamka || ''}`);
}

export function odeslatFinalni(st, user, id) {
  role(user, 'MANAZER');
  const z = zakazka(st, id);
  ocekavanyStav(z, 'K_ODESLANI');
  poslatEmail(st, z, 'FINALNI_SOUBORY', `Finální soubory – ${z.cislo}`, 'Vaše finální soubory jsou připraveny ke stažení.', `#/z/${z.token}`);
  prechod(st, z, 'DOKONCENA', user.id, 'Finální soubory odeslány');
}

// ---------- UC-09: přehled, metriky, nastavení ----------
export function prehled(st, user, filtr) {
  role(user, 'MANAZER', 'MAJITEL', 'DESIGNER');
  return st.zakazky
    .filter((z) => user.role !== 'DESIGNER' || z.designerId === user.id)
    .filter((z) => !filtr || z.stav === filtr)
    .map((z) => ({ ...z, zakaznik: st.zakaznici.find((c) => c.id === z.zakaznikId), dniVeStavu: Math.floor((st.now - z.zmenaStavu) / DEN) }));
}

export function metriky(st, user, od = 0, do_ = Infinity) {
  role(user, 'MANAZER', 'MAJITEL');
  const vObdobi = st.zakazky.filter((z) => z.prijato >= od && z.prijato <= do_);
  const validovane = vObdobi.filter((z) => z.pocetValidaci > 0);
  const napoprve = validovane.filter((z) => st.udalosti.find((e) => e.zakazkaId === z.id && e.zeStavu === 'NOVA')?.doStavu === 'K_TRIAZI');
  const dokoncene = vObdobi.filter((z) => z.stav === 'DOKONCENA');
  const sKoly = vObdobi.filter((z) => st.kola.some((k) => k.zakazkaId === z.id));
  const faktury = st.faktury.filter((f) => f.typ === 'ZAKLADNI' && vObdobi.some((z) => z.id === f.zakazkaId) && (f.stav === 'UHRAZENA' || f.stav === 'ZRUSENA'));
  const pozde = faktury.filter((f) => f.stav === 'ZRUSENA' || f.uhrazeno > f.splatnost + 3 * DEN);
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : 'Nedostatek dat'); // UC-09 E1
  return {
    kompletniNapoprve: pct(napoprve.length, validovane.length),
    prumerKol: sKoly.length ? (sKoly.reduce((s, z) => s + st.kola.filter((k) => k.zakazkaId === z.id).length, 0) / sKoly.length).toFixed(1) : 'Nedostatek dat',
    pruchodnaDobaDni: dokoncene.length ? (dokoncene.reduce((s, z) => s + (z.ukonceno - z.prijato), 0) / dokoncene.length / DEN).toFixed(1) : 'Nedostatek dat',
    platbyPozde: pct(pozde.length, faktury.length),
  };
}

export function zmenitNastaveni(st, user, klic, hodnota) {
  role(user, 'SPRAVCE');
  if (!(klic in st.nastaveni)) throw new AppError(422, 'Neznámé nastavení');
  const n = Number(hodnota);
  if (!Number.isInteger(n) || n < 1) throw new AppError(422, 'Hodnota musí být kladné celé číslo');
  st.nastaveni[klic] = n; // platí pro nově spuštěné lhůty (FR-27)
}
