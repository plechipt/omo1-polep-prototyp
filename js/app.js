// UI prototypu: hash router nad procesním jádrem engine.js. Stav se ukládá do localStorage.
import * as E from './engine.js';

const KEY = 'omo1-polep-stav-v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const datum = (ms) => new Date(ms).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const den = (ms) => new Date(ms).toLocaleDateString('cs-CZ');

let st = load();
let flash = null;

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.zakazky) return s; } catch {}
  return E.novyStav();
}
function save() { localStorage.setItem(KEY, JSON.stringify(st)); }

// ---------- přihlášení (FR-26). Prototyp: demo účty, heslo „demo“, porovnává se SHA-256 hash. ----------
const DEMO_HASH = '2a97516c354b68848cdbd8f54a226a0a55b21ed138e207ad6c5cbb9c00aa5aea'; // sha256("demo")
async function sha256(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const user = () => st.uzivatele.find((u) => u.id === sessionStorage.getItem('omo1-user')) || null;

// ---------- pomocné ----------
const STAV_POPIS = {
  NOVA: 'Nová – probíhá kontrola', CEKA_NA_DOPLNENI: 'Čeká na doplnění', K_TRIAZI: 'K triáži', ODMITNUTA: 'Odmítnuta',
  V_NAVRHU: 'V návrhu', NAHLED_K_ODESLANI: 'Náhled k odeslání', CEKA_NA_ZPETNOU_VAZBU: 'Čeká na zpětnou vazbu',
  V_REVIZI: 'V revizi', K_NABIDCE_PLACENE_REVIZE: 'K nabídce placené revize', CEKA_NA_ROZHODNUTI_O_REVIZI: 'Čeká na rozhodnutí o revizi',
  CEKA_NA_DOPLATEK: 'Čeká na doplatek', CEKA_NA_PLATBU: 'Čeká na platbu', PO_UPOMINCE: 'Po upomínce',
  K_EXPORTU: 'K exportu', K_ODESLANI: 'K odeslání', DOKONCENA: 'Dokončena', ZRUSENA: 'Zrušena',
};
function badge(s) {
  const cls = s === 'DOKONCENA' ? 'end-ok' : ['ODMITNUTA', 'ZRUSENA'].includes(s) ? 'end-bad' : s.startsWith('CEKA') || s === 'PO_UPOMINCE' ? 'wait' : '';
  return `<span class="badge ${cls}">${STAV_POPIS[s] || s}</span>`;
}
function zprava() {
  if (!flash) return '';
  const h = `<div class="msg ${flash.typ}">${esc(flash.text)}</div>`;
  flash = null;
  return h;
}
function akce(fn, ok) {
  let snapshot = null;
  try { fn(); save(); if (ok) flash = { typ: 'ok', text: ok }; }
  catch (e) {
    flash = { typ: 'error', text: e.message };
    if (!(e instanceof E.AppError)) console.error(e);
    // při chybě zachovat, co uživatel vyplnil (soubory prohlížeč obnovit nedovolí)
    snapshot = [...document.querySelectorAll('main form [name]')].filter((el) => el.type !== 'file')
      .map((el) => [el.form.id, el.name, el.value, el.type === 'checkbox' || el.type === 'radio' ? el.checked : null]);
  }
  render();
  if (snapshot) {
    const els = [...document.querySelectorAll('main form [name]')].filter((el) => el.type !== 'file');
    snapshot.forEach(([form, name, value, checked], i) => {
      const el = els[i];
      if (!el || el.form.id !== form || el.name !== name) return;
      if (checked === null) el.value = value; else el.checked = checked;
    });
  }
}
const kdo = (p) => st.uzivatele.find((u) => u.id === p)?.jmeno || (p === 'SYSTEM' ? 'Systém' : p === 'ZAKAZNIK' ? 'Zákazník' : p);
async function souboryZInputu(input, sDaty = false) {
  const out = [];
  for (const f of input?.files || []) {
    const o = { name: f.name, size: f.size };
    if (sDaty && /^image\//.test(f.type) && f.size <= 800 * 1024) o.data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    out.push(o);
  }
  return out;
}
const pole = (label, html, req) => `<div class="field"><label>${label}${req ? ' <span class="req">*</span>' : ''}</label>${html}</div>`;

// ---------- navigace ----------
function renderNav() {
  const u = user();
  const h = location.hash || '#/';
  const L = [['#/', 'Úvod'], ['#/poptavka', 'Poptávka (zákazník)'], ['#/schranka', 'Schránka e-mailů'], ['#/platby', 'Platební brána']];
  if (u) {
    L.push(['#/zakazky', 'Zakázky']);
    if (['MANAZER', 'MAJITEL'].includes(u.role)) L.push(['#/metriky', 'Metriky']);
    if (['SPRAVCE', 'MAJITEL'].includes(u.role)) L.push(['#/nastaveni', 'Nastavení']);
  }
  $('#nav').innerHTML = L.map(([href, t]) => `<a href="${href}" class="${h === href || (href !== '#/' && h.startsWith(href)) ? 'on' : ''}">${t}</a>`).join('')
    + (u ? `<span class="muted small">👤 ${esc(u.jmeno)} (${u.role}) <button class="link" id="logout">odhlásit</button></span>` : `<a href="#/login">Přihlášení</a>`);
  $('#now').textContent = datum(st.now);
  $('#logout')?.addEventListener('click', () => { sessionStorage.removeItem('omo1-user'); location.hash = '#/'; });
}

// ---------- stránky ----------
function pageUvod() {
  return `<h1>Zakázky na custom polep pro sim racing</h1>
  <div class="card"><p>Prototyp aplikace k TO-BE procesu týmu <b>Teriyaki Boyz</b> podle analytického zadání Ú5.
  Pokrývá celý tok od <i>„Poptávka přijata z online formuláře“</i> po <i>„Finální soubory odeslány“</i> i neúspěšné konce.</p>
  <ol class="small">
    <li><b>Zákazník</b> vyplní <a href="#/poptavka">online poptávku</a>. Další kroky dělá přes odkazy z e-mailů – ty najdete ve <a href="#/schranka">schránce</a>.</li>
    <li><b>Manažer</b>, <b>Grafický designer</b>, <b>Majitel</b> a <b>Správce</b> se <a href="#/login">přihlásí</a> (heslo všech demo účtů: <code>demo</code>).</li>
    <li>Platby se simulují v <a href="#/platby">platební bráně</a>. Lhůty (splatnost 7 dní, dodatečná lhůta 3 dny) ověříte tlačítky <b>+1 den / +7 dní</b> nahoře.</li>
  </ol></div>
  <div class="card small"><b>Demo scénáře</b><br>
  Happy path: poptávka → triáž (manažer) → náhled (designer) → odeslání náhledu (manažer) → „Schvaluji návrh“ (zákazník) → zaplacení faktury → export (designer) → odeslání (manažer).<br>
  Výjimka: poptávka s chybnou HEX barvou → výzva k doplnění; nebo 3× „Mám připomínky“ → nabídka placené revize; nebo nezaplacená faktura → +7 dní → upomínka → +3 dny → zrušení.</div>`;
}

function formPoptavky(z, zak) {
  const v = (x) => esc(x ?? '');
  return `<form id="fPoptavka" class="card" novalidate>
    <div class="grid">
      ${pole('Jméno / název týmu', `<input name="jmeno" value="${v(zak?.jmenoNazev)}">`, 1)}
      ${pole('E-mail', `<input name="email" type="email" value="${v(zak?.email)}">`, 1)}
      ${pole('Fakturační adresa', `<input name="adresa" value="${v(zak?.adresa)}">`, 1)}
      ${pole('IČO (nepovinné)', `<input name="ico" inputmode="numeric" value="${v(zak?.ico)}">`)}
      ${pole('Typ vozu', `<input name="typVozu" placeholder="např. Porsche 911 GT3 R (iRacing)" value="${v(z?.typVozu)}">`, 1)}
      ${pole('HEX barvy (1–10, oddělené čárkou)', `<input name="hexBarvy" placeholder="#101010, #E10600" value="${v(z?.hexBarvy?.join(', '))}">`, 1)}
      ${pole('Požadovaný termín', `<input name="termin" type="date" value="${v(z?.pozadovanyTermin)}">`, 1)}
    </div>
    ${pole('Popis stylu', `<textarea name="popisStylu" placeholder="Jaký styl chcete? Čím víc detailů, tím líp.">${v(z?.popisStylu)}</textarea>`, 1)}
    <div class="grid">
      ${pole('Loga (preferovaně vektor: SVG, AI, EPS, PDF)', '<input name="loga" type="file" multiple accept=".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg">', !z)}
      ${pole('Vizuální reference (obrázky, fotky aut)', '<input name="reference" type="file" multiple accept=".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg">', !z)}
    </div>
    <p class="small muted">Formáty SVG, AI, EPS, PDF, PNG, JPG · max. 25 MB na soubor, 100 MB celkem.</p>
    <button class="primary">${z ? 'Odeslat doplněné údaje' : 'Odeslat poptávku'}</button>
  </form>`;
}
async function dataFormulare(form) {
  const d = Object.fromEntries(new FormData(form));
  return {
    jmeno: d.jmeno, jmenoNazev: d.jmeno, email: d.email.trim(), adresa: d.adresa, ico: d.ico.trim(), typVozu: d.typVozu,
    hexBarvy: d.hexBarvy.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean), popisStylu: d.popisStylu, termin: d.termin,
    loga: await souboryZInputu(form.loga), reference: await souboryZInputu(form.reference),
  };
}

function pagePoptavka() {
  return `<h1>Online poptávka polepu</h1>${zprava()}${formPoptavky()}`;
}
function bindPoptavka() {
  $('#fPoptavka')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = await dataFormulare(ev.target);
    akce(() => {
      const z = E.podatPoptavku(st, f);
      flash = z.stav === 'K_TRIAZI'
        ? { typ: 'ok', text: `Poptávka ${z.cislo} přijata. Potvrzení jsme poslali e-mailem.` }
        : { typ: 'warn', text: `Poptávka ${z.cislo} přijata, ale je neúplná – poslali jsme vám e-mail se seznamem chyb a odkazem na doplnění.` };
    });
  });
}

// Zákaznický portál přes unikátní odkaz (P-05, NFR-07)
function pageZakaznik(tok) {
  let z;
  try { z = E.zakazkaPodleTokenu(st, tok); } catch (e) { return `<h1>404</h1><div class="msg error">${esc(e.message)}</div>`; }
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  let h = `<h1>Zakázka ${z.cislo}</h1>${zprava()}<p>${badge(z.stav)}</p>`;
  if (z.stav === 'CEKA_NA_DOPLNENI') {
    const ch = st.chyby.filter((c) => c.zakazkaId === z.id && c.zavaznost === 'CHYBA');
    h += `<div class="msg warn"><b>Doplňte prosím:</b><ul>${ch.map((c) => `<li>${esc(c.pole)}: ${esc(c.popis)}</li>`).join('')}</ul></div>${formPoptavky(z, zak)}`;
  } else if (z.stav === 'CEKA_NA_ZPETNOU_VAZBU') {
    const kolo = E.aktualniKolo(st, z);
    const nahledy = st.prilohy.filter((p) => p.kolo === kolo.id);
    h += `<div class="card"><h2>Náhled – kolo ${kolo.poradi}</h2>${nahledy.map((p) => (p.data ? `<img class="thumb" src="${p.data}" alt="">` : '') + `<div class="small">📎 ${esc(p.nazev)}</div>`).join('')}
      <p class="small muted">Bezplatné revize: využito ${z.pocetBezplatnychRevizi} z ${st.nastaveni.LIMIT_REVIZI}. Prosíme, uveďte <b>všechny připomínky najednou</b> – formulář lze za kolo odeslat jen jednou.</p>
      <form id="fFeedback">
        <label><input type="radio" name="r" value="SCHVALENO" style="width:auto"> Schvaluji návrh</label>
        <label><input type="radio" name="r" value="PRIPOMINKY" style="width:auto"> Mám připomínky</label>
        <div id="body">${[1, 2, 3].map((i) => `<input name="p" placeholder="Připomínka ${i}" style="margin:.2rem 0">`).join('')}</div>
        <button type="button" id="plusP" class="link small">+ další bod</button><br><br>
        <button class="primary">Odeslat zpětnou vazbu</button></form></div>`;
  } else if (z.stav === 'CEKA_NA_ROZHODNUTI_O_REVIZI') {
    const n = st.nabidky.filter((x) => x.zakazkaId === z.id).pop();
    h += `<div class="card"><p>Bezplatné revize jsou vyčerpány. Další revize stojí <b>${E.formatKc(n.cena)}</b>.</p>
      <div class="row"><button class="ok" id="souhlas">Souhlasím</button><button id="nesouhlas">Nesouhlasím (zakázka bude zrušena)</button></div></div>`;
  } else if (['CEKA_NA_PLATBU', 'PO_UPOMINCE', 'CEKA_NA_DOPLATEK'].includes(z.stav)) {
    const f = st.faktury.filter((x) => x.zakazkaId === z.id && x.stav !== 'UHRAZENA').pop();
    h += `<div class="card">Faktura <b>${f.cislo}</b> na <b>${E.formatKc(f.castka)}</b>, splatnost ${den(f.splatnost)}. <a href="${f.platebniOdkaz}">Zaplatit online</a></div>`;
  } else if (z.stav === 'DOKONCENA') {
    h += `<div class="card"><h2>Finální soubory ke stažení</h2>${st.prilohy.filter((p) => p.zakazkaId === z.id && p.typ === 'FINALNI_SOUBOR').map((p) => `<div>📦 ${esc(p.nazev)}</div>`).join('')}</div>`;
  } else {
    h += `<div class="card muted">Na zakázce teď pracujeme. Jakmile budeme potřebovat vaši reakci, pošleme vám e-mail.</div>`;
  }
  return h;
}
function bindZakaznik(tok) {
  $('#fPoptavka')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = await dataFormulare(ev.target);
    if (!f.loga.length) delete f.loga; if (!f.reference.length) delete f.reference;
    akce(() => { E.doplnit(st, tok, f); }, 'Údaje doplněny a znovu zkontrolovány.');
  });
  $('#plusP')?.addEventListener('click', () => $('#body').insertAdjacentHTML('beforeend', '<input name="p" placeholder="Další připomínka" style="margin:.2rem 0">'));
  $('#fFeedback')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const r = ev.target.r.value;
    const p = [...ev.target.querySelectorAll('[name=p]')].map((i) => i.value);
    akce(() => E.zpetnaVazba(st, tok, { rozhodnuti: r, pripominky: p }), r === 'SCHVALENO' ? 'Děkujeme, návrh je schválen. Fakturu jsme vám poslali e-mailem.' : 'Připomínky odeslány.');
  });
  $('#souhlas')?.addEventListener('click', () => akce(() => E.rozhodnoutORevizi(st, tok, true), 'Souhlas přijat – poslali jsme doplatkovou fakturu.'));
  $('#nesouhlas')?.addEventListener('click', () => akce(() => E.rozhodnoutORevizi(st, tok, false), 'Zakázka byla zrušena.'));
}

// Platební stránka (simulace IF-02)
function pagePlatba(vs) {
  const f = st.faktury.find((x) => x.cislo === vs);
  if (!f) return '<h1>404</h1><div class="msg error">Faktura nenalezena</div>';
  return `<h1>Platební brána (simulace)</h1>${zprava()}<div class="card">Faktura <b>${f.cislo}</b> · ${E.formatKc(f.castka)} · stav ${f.stav}<br><br>
    ${['VYSTAVENA', 'PO_SPLATNOSTI'].includes(f.stav) ? '<button class="primary" id="pay">Zaplatit kartou</button>' : '<span class="muted">Tuto fakturu už nelze uhradit.</span>'}</div>`;
}
function bindPlatba(vs) {
  $('#pay')?.addEventListener('click', () => {
    const f = st.faktury.find((x) => x.cislo === vs);
    akce(() => E.prijmoutPlatbu(st, { externiId: 'tx-' + crypto.randomUUID(), vs, castka: f.castka }), 'Platba proběhla, brána poslala notifikaci a faktura je spárovaná.');
  });
}

function pageSchranka() {
  const m = [...st.zpravy].reverse();
  return `<h1>Schránka odeslaných e-mailů (simulace IF-01)</h1>
  <p class="muted small">Sem „odchází“ všechny e-maily zákazníkům. Odkazy v nich otevírají zákaznické stránky.</p>
  ${m.length ? m.map((x) => `<div class="card small"><div class="row"><b>${esc(x.predmet)}</b><span class="badge">${x.typ}</span><span class="muted">${datum(x.odeslano)} → ${esc(x.prijemce)}</span></div>
    <pre class="mail">${esc(x.telo)}</pre>${x.odkaz ? `<a href="${x.odkaz}">Otevřít odkaz z e-mailu →</a>` : ''}</div>`).join('') : '<p class="muted">Zatím žádné e-maily.</p>'}`;
}

function pagePlatby() {
  const u = user();
  const nesp = st.platby.filter((p) => p.stav === 'NESPAROVANA');
  return `<h1>Platební brána / banka (simulátor IF-02)</h1>${zprava()}
  <form id="fNotif" class="card"><b>Poslat notifikaci o platbě</b> (jako by přišla z banky)
    <div class="grid">${pole('Variabilní symbol (číslo faktury)', '<input name="vs">')}${pole('Částka v Kč', '<input name="castka" type="number" step="0.01">')}</div>
    <button>Odeslat notifikaci</button></form>
  <h2>Faktury</h2><table><tr><th>Číslo / VS</th><th>Zakázka</th><th>Typ</th><th>Částka</th><th>Splatnost</th><th>Stav</th></tr>
  ${st.faktury.map((f) => `<tr><td><a href="${f.platebniOdkaz}">${f.cislo}</a></td><td>${st.zakazky.find((z) => z.id === f.zakazkaId).cislo}</td><td>${f.typ}</td><td>${E.formatKc(f.castka)}</td><td>${den(f.splatnost)}</td><td>${f.stav}</td></tr>`).join('')}</table>
  <h2>Nespárované platby</h2>${nesp.length ? `<table><tr><th>Přijato</th><th>VS</th><th>Částka</th><th></th></tr>${nesp.map((p) => `<tr><td>${datum(p.prijato)}</td><td>${esc(p.vs)}</td><td>${E.formatKc(p.castka)}</td>
    <td>${u && ['MANAZER', 'MAJITEL'].includes(u.role) ? `<input placeholder="č. faktury" data-assign="${p.id}" style="width:9rem"> <button data-assignbtn="${p.id}">Přiřadit ručně</button>` : '<span class="muted small">přiřadí manažer</span>'}</td></tr>`).join('')}</table>` : '<p class="muted">Žádné.</p>'}`;
}
function bindPlatby() {
  $('#fNotif')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    akce(() => {
      const p = E.prijmoutPlatbu(st, { externiId: 'tx-' + crypto.randomUUID(), vs: d.vs.trim(), castka: d.castka, zdroj: 'BANKA' });
      flash = p.stav === 'NESPAROVANA' ? { typ: 'warn', text: 'Platbu nelze spárovat (neznámý VS nebo nižší částka) – manažer dostal upozornění.' } : { typ: 'ok', text: 'Platba spárována s fakturou.' };
    });
  });
  document.querySelectorAll('[data-assignbtn]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.assignbtn;
    akce(() => E.priraditPlatbu(st, user(), id, $(`[data-assign="${id}"]`).value.trim()), 'Platba ručně přiřazena.');
  }));
}

function pageLogin() {
  return `<h1>Přihlášení interních uživatelů</h1>${zprava()}<form id="fLogin" class="card" style="max-width:420px">
    ${pole('E-mail', `<select name="email">${st.uzivatele.map((u) => `<option value="${u.email}">${u.email} – ${u.role}</option>`).join('')}</select>`)}
    ${pole('Heslo', '<input name="heslo" type="password" placeholder="demo">')}
    <button class="primary">Přihlásit</button></form>`;
}
function bindLogin() {
  $('#fLogin')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    if ((await sha256(d.heslo)) !== DEMO_HASH) { flash = { typ: 'error', text: 'Nesprávné heslo' }; return render(); }
    sessionStorage.setItem('omo1-user', st.uzivatele.find((u) => u.email === d.email).id);
    location.hash = '#/zakazky';
  });
}

function vyzadatLogin() { return `<div class="msg warn">Tato část je jen pro přihlášené. <a href="#/login">Přihlásit se</a></div>`; }

function pageZakazky(filtr) {
  const u = user(); if (!u) return vyzadatLogin();
  if (u.role === 'SPRAVCE') return '<h1>Zakázky</h1><div class="msg warn">Správce systému nemá přístup k zakázkám (matice oprávnění, Ú5 kap. 3).</div>';
  const seznam = E.prehled(st, u, filtr || null).sort((a, b) => (a.pozadovanyTermin || '').localeCompare(b.pozadovanyTermin || ''));
  const upoz = u.role !== 'DESIGNER' ? st.upozorneni.slice(-3).reverse() : [];
  return `<h1>Zakázky ${u.role === 'DESIGNER' ? '– moje fronta' : ''}</h1>${zprava()}
    ${upoz.map((x) => `<div class="msg warn small">⚠ ${esc(x.text)} (${datum(x.cas)}) – <a href="#/platby">vyřešit</a></div>`).join('')}
    <div class="row"><label for="filtr" style="margin:0">Filtr stavu</label><select id="filtr" style="width:auto"><option value="">Všechny</option>
    ${E.STAVY.map((s) => `<option value="${s}" ${s === filtr ? 'selected' : ''}>${STAV_POPIS[s]}</option>`).join('')}</select></div><br>
    <table><tr><th>Číslo</th><th>Zákazník</th><th>Vůz</th><th>Stav</th><th>Dní ve stavu</th><th>Termín</th></tr>
    ${seznam.map((z) => `<tr><td><a href="#/zakazka/${z.id}">${z.cislo}</a></td><td>${esc(z.zakaznik.jmenoNazev)}</td><td>${esc(z.typVozu)}</td><td>${badge(z.stav)}</td><td>${z.dniVeStavu}</td><td>${esc(z.potvrzenyTermin || z.pozadovanyTermin)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Žádné zakázky.</td></tr>'}</table>`;
}

function pageDetail(id) {
  const u = user(); if (!u) return vyzadatLogin();
  const z = st.zakazky.find((x) => x.id === id);
  if (!z || (u.role === 'DESIGNER' && z.designerId !== u.id) || u.role === 'SPRAVCE') return '<div class="msg error">Zakázka nenalezena nebo k ní nemáte přístup.</div>';
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  const pr = st.prilohy.filter((p) => p.zakazkaId === z.id);
  const kola = st.kola.filter((k) => k.zakazkaId === z.id);
  const ch = st.chyby.filter((c) => c.zakazkaId === z.id);
  const designeri = st.uzivatele.filter((x) => x.role === 'DESIGNER');
  let akceHtml = '';
  if (u.role === 'MANAZER' && z.stav === 'K_TRIAZI') akceHtml = `<form id="fTriaz"><h2>Provést triáž zakázky (rozsah, termín, kapacita)</h2><div class="grid">
      ${pole('Rozsah', '<input name="rozsah" placeholder="např. celý vůz + 2 varianty čísel">', 1)}${pole('Potvrzený termín', `<input name="potvrzenyTermin" type="date" value="${esc(z.pozadovanyTermin)}">`, 1)}
      ${pole('Cena zakázky (Kč)', '<input name="cena" type="number" min="1" step="1">', 1)}${pole('Grafický designer', `<select name="designerId"><option value="">— vyberte —</option>${designeri.map((d) => `<option value="${d.id}">${esc(d.jmeno)}</option>`).join('')}</select>`, 1)}
      ${pole('Posouzení kapacity', '<input name="kapacita">')}</div>
      <div class="row"><button class="ok" name="a" value="prijmout">Přijmout</button></div>
      ${pole('Zdůvodnění odmítnutí (min. 20 znaků)', '<textarea name="duvod"></textarea>')}<button name="a" value="odmitnout">Odmítnout zakázku</button></form>`;
  if (u.role === 'DESIGNER' && ['V_NAVRHU', 'V_REVIZI'].includes(z.stav)) {
    const posl = kola[kola.length - 1];
    akceHtml = `${z.stav === 'V_REVIZI' && posl ? `<div class="msg warn"><b>Souhrn připomínek – kolo ${posl.poradi}</b><ul>${posl.pripominky.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      <form id="fNahled"><h2>${z.stav === 'V_REVIZI' ? 'Zapracovat souhrn připomínek' : 'Vytvořit návrh a 3D náhled podle schváleného briefu'}</h2>
      ${pole('Render náhledu (PNG/JPG)', '<input name="nahled" type="file" multiple accept=".png,.jpg,.jpeg">', 1)}<button class="primary">Připraveno k odeslání</button></form>`;
  }
  if (u.role === 'MANAZER' && z.stav === 'NAHLED_K_ODESLANI') akceHtml = `<h2>Odeslat náhled a strukturovaný formulář zpětné vazby</h2>
      ${pr.filter((p) => p.typ === 'NAHLED' && !p.kolo).map((p) => (p.data ? `<img class="thumb" src="${p.data}">` : '') + `<div class="small">📎 ${esc(p.nazev)}</div>`).join('')}
      <div class="row"><button class="primary" id="odeslatNahled">Odeslat náhled zákazníkovi</button><input id="pozn" placeholder="poznámka pro designera" style="width:16rem"><button id="vratit">Vrátit designerovi</button></div>`;
  if (u.role === 'MANAZER' && z.stav === 'K_NABIDCE_PLACENE_REVIZE') akceHtml = `<form id="fNabidka"><h2>Nabídnout placenou revizi a sdělit cenu</h2>
      ${pole('Cena placené revize (Kč)', '<input name="cena" type="number" min="1">', 1)}<button class="primary">Odeslat nabídku</button></form>`;
  if (u.role === 'DESIGNER' && z.stav === 'K_EXPORTU') akceHtml = `<form id="fExport"><h2>Exportovat a zkontrolovat finální soubory</h2>
      ${pole('Finální soubory', '<input name="soubory" type="file" multiple accept=".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg">', 1)}
      <label><input type="checkbox" name="ok" style="width:auto"> Soubory zkontrolovány</label><br><button class="primary">Dokončit export</button></form>`;
  if (u.role === 'MANAZER' && z.stav === 'K_ODESLANI') akceHtml = `<h2>Odeslat finální soubory zákazníkovi</h2>
      ${pr.filter((p) => p.typ === 'FINALNI_SOUBOR').map((p) => `<div class="small">📦 ${esc(p.nazev)}</div>`).join('')}
      <div class="row"><button class="primary" id="odeslatFinal">Odeslat finální soubory</button><input id="pozn" placeholder="co je špatně" style="width:16rem"><button id="vratitExport">Vrátit k exportu</button></div>`;

  return `<p><a href="#/zakazky">← Zakázky</a></p><h1>${z.cislo} ${badge(z.stav)}</h1>${zprava()}
  ${akceHtml ? `<div class="card">${akceHtml}</div>` : ''}
  <div class="grid">
    <div class="card"><h2 style="margin-top:0">Brief</h2><div class="small">
      <b>${esc(zak.jmenoNazev)}</b> · ${esc(zak.email)}<br>${esc(zak.adresa)} ${zak.ico ? '· IČO ' + esc(zak.ico) : ''}<br><br>
      <b>Vůz:</b> ${esc(z.typVozu)}<br><b>Barvy:</b> ${z.hexBarvy.map((h) => `<span class="hex" style="background:${/^#[0-9a-f]{6}$/i.test(h) ? h : 'transparent'}"></span>${esc(h)}`).join(' ')}<br>
      <b>Styl:</b> ${esc(z.popisStylu)}<br><b>Požadovaný termín:</b> ${esc(z.pozadovanyTermin)}<br>
      ${z.cena ? `<b>Triáž:</b> ${esc(z.rozsah)} · termín ${esc(z.potvrzenyTermin)} · ${E.formatKc(z.cena)} · designer ${esc(st.uzivatele.find((x) => x.id === z.designerId)?.jmeno)}<br>` : ''}
      ${z.zduvodneniOdmitnuti ? `<b>Důvod odmítnutí:</b> ${esc(z.zduvodneniOdmitnuti)}<br>` : ''}${z.duvodUkonceni && z.stav === 'ZRUSENA' ? `<b>Důvod zrušení:</b> ${z.duvodUkonceni}<br>` : ''}
      <b>Bezplatné revize:</b> ${z.pocetBezplatnychRevizi}/${st.nastaveni.LIMIT_REVIZI}</div>
      ${ch.length ? `<h2>Výsledek kontroly</h2>${ch.map((c) => `<div class="small ${c.zavaznost === 'CHYBA' ? '' : 'muted'}">${c.zavaznost === 'CHYBA' ? '✖' : '⚠'} ${esc(c.pole)}: ${esc(c.popis)}</div>`).join('')}` : ''}
      <h2>Přílohy</h2>${pr.map((p) => `<div class="small">📎 ${p.typ} · ${esc(p.nazev)} (${(p.velikost / 1024).toFixed(0)} kB)${p.typ === 'LOGO' && !p.jeVektor ? ' · <span style="color:var(--warn)">rastrové logo</span>' : ''}</div>`).join('')}</div>
    <div class="card"><h2 style="margin-top:0">Historie stavů</h2><ul class="timeline">
      ${st.udalosti.filter((e) => e.zakazkaId === z.id).map((e) => `<li>${datum(e.cas)} · ${e.zeStavu ? STAV_POPIS[e.zeStavu] + ' → ' : ''}<b>${STAV_POPIS[e.doStavu]}</b><br><span class="muted">${esc(kdo(e.puvodce))}${e.poznamka ? ' · ' + esc(e.poznamka) : ''}</span></li>`).join('')}</ul>
      ${kola.length ? `<h2>Kola schvalování</h2>${kola.map((k) => `<div class="small">Kolo ${k.poradi}: ${k.rozhodnuti || 'čeká'}${k.typRevize ? ' · ' + k.typRevize : ''}${k.pripominky.length ? ' – ' + k.pripominky.map(esc).join('; ') : ''}</div>`).join('')}` : ''}</div>
  </div>`;
}
function bindDetail(id) {
  const u = user();
  $('#fTriaz')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    if (ev.submitter?.value === 'odmitnout') akce(() => E.odmitnout(st, u, id, d.duvod), 'Zakázka odmítnuta, zákazník dostal zdůvodnění e-mailem.');
    else akce(() => E.triaz(st, u, id, d), 'Zakázka přijata a předána designerovi.');
  });
  $('#fNahled')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const s = await souboryZInputu(ev.target.nahled, true);
    akce(() => E.nahratNahled(st, u, id, s), 'Náhled je připraven k odeslání manažerem.');
  });
  $('#odeslatNahled')?.addEventListener('click', () => akce(() => E.odeslatNahled(st, u, id), 'Náhled odeslán zákazníkovi.'));
  $('#vratit')?.addEventListener('click', () => akce(() => E.vratitNahled(st, u, id, $('#pozn').value), 'Náhled vrácen designerovi.'));
  $('#fNabidka')?.addEventListener('submit', (ev) => { ev.preventDefault(); akce(() => E.nabidnoutRevizi(st, u, id, ev.target.cena.value), 'Nabídka odeslána zákazníkovi.'); });
  $('#fExport')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const s = await souboryZInputu(ev.target.soubory);
    akce(() => E.nahratFinalni(st, u, id, s, ev.target.ok.checked), 'Finální soubory připraveny k odeslání.');
  });
  $('#odeslatFinal')?.addEventListener('click', () => akce(() => E.odeslatFinalni(st, u, id), 'Finální soubory odeslány, zakázka je dokončena.'));
  $('#vratitExport')?.addEventListener('click', () => akce(() => E.vratitExport(st, u, id, $('#pozn').value), 'Vráceno designerovi k exportu.'));
}

function pageMetriky() {
  const u = user(); if (!u) return vyzadatLogin();
  let m; try { m = E.metriky(st, u); } catch (e) { return `<div class="msg error">${esc(e.message)}</div>`; }
  const k = (t, v, cil) => `<div class="card"><div class="muted small">${t}</div><div class="metric">${v}</div><div class="small muted">cíl TO-BE: ${cil}</div></div>`;
  return `<h1>Report metrik TO-BE</h1><p class="muted small">Počítáno ze všech zakázek a z historie stavů (FR-25). Cíle z průvodní zprávy Ú4.</p><div class="grid">
    ${k('Poptávky kompletní při prvním podání', m.kompletniNapoprve, '≥ 90 %')}${k('Průměrný počet kol schvalování', m.prumerKol, '≤ 1,5 opakování')}
    ${k('Průměrná průběžná doba (dny)', m.pruchodnaDobaDni, 'cca 9 dní (AS-IS 14)')}${k('Platby opožděné o více než 3 dny', m.platbyPozde, '< 5 % (AS-IS 15 %)')}</div>`;
}

function pageNastaveni() {
  const u = user(); if (!u) return vyzadatLogin();
  const lze = u.role === 'SPRAVCE';
  const N = { LIMIT_REVIZI: 'Limit bezplatných revizí', SPLATNOST_DNI: 'Splatnost faktury (dny)', LHUTA_PO_UPOMINCE_DNI: 'Dodatečná lhůta po upomínce (dny)', LHUTA_DOPLATEK_DNI: 'Lhůta pro doplatek (dny)' };
  return `<h1>Nastavení pravidel procesu</h1>${zprava()}<form id="fNast" class="card" style="max-width:520px">
    ${Object.entries(N).map(([key, t]) => pole(t, `<input name="${key}" type="number" min="1" value="${st.nastaveni[key]}" ${lze ? '' : 'disabled'}>`)).join('')}
    ${lze ? '<button class="primary">Uložit</button><p class="small muted">Změna platí pro nově spuštěné lhůty.</p>' : '<p class="small muted">Majitel má jen čtení, měnit může Správce systému.</p>'}</form>`;
}
function bindNastaveni() {
  $('#fNast')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.target));
    akce(() => Object.entries(d).forEach(([k, v]) => E.zmenitNastaveni(st, user(), k, v)), 'Nastavení uloženo.');
  });
}

// ---------- ukázková data: 6 zakázek v různých fázích ----------
function seed() {
  st = E.novyStav();
  const M = st.uzivatele[0], D = st.uzivatele[1];
  const f = (n) => ({ name: n, size: 150000 });
  const zaklad = (jmeno, vuz, o = {}) => ({ jmeno, email: jmeno.toLowerCase().replace(/[^a-z]/g, '') + '@example.com', adresa: 'Hradec Králové', ico: '', typVozu: vuz, hexBarvy: ['#101010', '#E10600'], popisStylu: 'Tmavý agresivní styl se sponzory na bocích', termin: new Date(st.now + 20 * 86400000).toISOString().slice(0, 10), loga: [f('logo.svg')], reference: [f('ref.jpg')], ...o });
  const tri = (z, cena = 2500) => E.triaz(st, M, z.id, { rozsah: 'Celý vůz', potvrzenyTermin: z.pozadovanyTermin, cena, designerId: D.id });
  const nah = (z) => { E.nahratNahled(st, D, z.id, [f('render.png')]); E.odeslatNahled(st, M, z.id); };
  const a = E.podatPoptavku(st, zaklad('Apex Hunters', 'Porsche 911 GT3 R')); tri(a); nah(a); E.zpetnaVazba(st, a.token, { rozhodnuti: 'SCHVALENO' });
  E.prijmoutPlatbu(st, { externiId: 's1', vs: st.faktury[0].cislo, castka: 2500 }); E.nahratFinalni(st, D, a.id, [f('final.zip.pdf')], true); E.odeslatFinalni(st, M, a.id);
  E.podatPoptavku(st, zaklad('Late Brakers', 'BMW M4 GT3', { hexBarvy: ['#12GG00'], reference: [] }));
  E.podatPoptavku(st, zaklad('Pit Lane Pirates', 'Ferrari 296 GT3', { loga: [f('logo.png')] }));
  const d = E.podatPoptavku(st, zaklad('Slipstream CZ', 'Audi R8 LMS')); tri(d, 3200); nah(d);
  E.zpetnaVazba(st, d.token, { rozhodnuti: 'PRIPOMINKY', pripominky: ['Logo sponzora větší', 'Číslo vozu bílé'] });
  const e = E.podatPoptavku(st, zaklad('Kerb Crew', 'Mercedes-AMG GT3')); tri(e, 1800); nah(e); E.zpetnaVazba(st, e.token, { rozhodnuti: 'SCHVALENO' });
  save();
}

// ---------- router ----------
function render() {
  renderNav();
  const h = location.hash.slice(1) || '/';
  const [, a, b] = h.split('/');
  let html, bind = () => {};
  if (a === 'poptavka') { html = pagePoptavka(); bind = bindPoptavka; }
  else if (a === 'z') { html = pageZakaznik(b); bind = () => bindZakaznik(b); }
  else if (a === 'platba') { html = pagePlatba(b); bind = () => bindPlatba(b); }
  else if (a === 'schranka') html = pageSchranka();
  else if (a === 'platby') { html = pagePlatby(); bind = bindPlatby; }
  else if (a === 'login') { html = pageLogin(); bind = bindLogin; }
  else if (a === 'zakazky') { html = pageZakazky(decodeURIComponent(b || '')); bind = () => $('#filtr')?.addEventListener('change', (ev) => (location.hash = '#/zakazky/' + ev.target.value)); }
  else if (a === 'zakazka') { html = pageDetail(b); bind = () => bindDetail(b); }
  else if (a === 'metriky') html = pageMetriky();
  else if (a === 'nastaveni') { html = pageNastaveni(); bind = bindNastaveni; }
  else html = pageUvod();
  $('#app').innerHTML = html;
  bind();
}

document.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => {
  akce(() => E.posunoutCas(st, Number(b.dataset.shift)), `Čas posunut o ${b.dataset.shift} d – plánovač vyhodnotil lhůty.`);
}));
$('#seed').addEventListener('click', () => { if (confirm('Nahradit data ukázkovými zakázkami?')) { seed(); flash = { typ: 'ok', text: 'Ukázková data nahrána.' }; location.hash = '#/'; render(); } });
$('#reset').addEventListener('click', () => { if (confirm('Smazat všechna data v prohlížeči?')) { st = E.novyStav(); save(); sessionStorage.clear(); location.hash = '#/'; render(); } });
window.addEventListener('hashchange', render);
render();
