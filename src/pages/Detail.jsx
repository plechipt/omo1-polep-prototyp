// Detail zakázky: brief, přílohy, historie stavů a akce podle role a stavu (User Tasky TO-BE).
import { useState } from 'react';
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Badge, Field, FileInput, Flash, STAV_POPIS, datum, useKdo } from '../ui.jsx';

function Triaz({ z }) {
  const { st, run, user } = useStore();
  const [t, setT] = useState({ rozsah: '', potvrzenyTermin: z.pozadovanyTermin, cena: '', designerId: '', kapacita: '', duvod: '' });
  const pole = (k) => ({ value: t[k], onChange: (e) => setT({ ...t, [k]: e.target.value }) });
  return (
    <form onSubmit={(e) => { e.preventDefault(); run((s) => E.triaz(s, user, z.id, t), 'Zakázka přijata a předána designerovi.'); }}>
      <h2>Provést triáž zakázky (rozsah, termín, kapacita)</h2>
      <div className="grid">
        <Field label="Rozsah" req><input placeholder="např. celý vůz + 2 varianty čísel" {...pole('rozsah')} /></Field>
        <Field label="Potvrzený termín" req><input type="date" {...pole('potvrzenyTermin')} /></Field>
        <Field label="Cena zakázky (Kč)" req><input type="number" min="1" step="1" {...pole('cena')} /></Field>
        <Field label="Grafický designer" req>
          <select {...pole('designerId')}><option value="">— vyberte —</option>
            {st.uzivatele.filter((u) => u.role === 'DESIGNER').map((d) => <option key={d.id} value={d.id}>{d.jmeno}</option>)}</select>
        </Field>
        <Field label="Posouzení kapacity"><input {...pole('kapacita')} /></Field>
      </div>
      <button className="ok">Přijmout</button>
      <Field label="Zdůvodnění odmítnutí (min. 20 znaků)"><textarea {...pole('duvod')} /></Field>
      <button type="button" onClick={() => run((s) => E.odmitnout(s, user, z.id, t.duvod), 'Zakázka odmítnuta, zákazník dostal zdůvodnění e-mailem.')}>Odmítnout zakázku</button>
    </form>
  );
}

function Nahled({ z, kola }) {
  const { run, user } = useStore();
  const [soubory, setSoubory] = useState([]);
  const posledni = kola[kola.length - 1];
  return <>
    {z.stav === 'V_REVIZI' && posledni && <div className="msg warn"><b>Souhrn připomínek – kolo {posledni.poradi}</b>
      <ul>{posledni.pripominky.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
    <form onSubmit={(e) => { e.preventDefault(); run((s) => E.nahratNahled(s, user, z.id, soubory), 'Náhled je připraven k odeslání manažerem.'); }}>
      <h2>{z.stav === 'V_REVIZI' ? 'Zapracovat souhrn připomínek' : 'Vytvořit návrh a 3D náhled podle schváleného briefu'}</h2>
      <FileInput label="Render náhledu (PNG/JPG)" req accept=".png,.jpg,.jpeg" sDaty onChange={setSoubory} />
      <button className="primary">Připraveno k odeslání</button>
    </form>
  </>;
}

function OdeslatNahled({ z, prilohy }) {
  const { run, user } = useStore();
  const [pozn, setPozn] = useState('');
  return <>
    <h2>Odeslat náhled a strukturovaný formulář zpětné vazby</h2>
    {prilohy.filter((p) => p.typ === 'NAHLED' && !p.kolo).map((p) => <div key={p.id}>{p.data && <img className="thumb" src={p.data} alt="" />}<div className="small">📎 {p.nazev}</div></div>)}
    <div className="row">
      <button className="primary" onClick={() => run((s) => E.odeslatNahled(s, user, z.id), 'Náhled odeslán zákazníkovi.')}>Odeslat náhled zákazníkovi</button>
      <input placeholder="poznámka pro designera" value={pozn} onChange={(e) => setPozn(e.target.value)} style={{ width: '16rem' }} />
      <button onClick={() => run((s) => E.vratitNahled(s, user, z.id, pozn), 'Náhled vrácen designerovi.')}>Vrátit designerovi</button>
    </div>
  </>;
}

function NabidkaRevize({ z }) {
  const { run, user } = useStore();
  const [cena, setCena] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); run((s) => E.nabidnoutRevizi(s, user, z.id, cena), 'Nabídka odeslána zákazníkovi.'); }}>
      <h2>Nabídnout placenou revizi a sdělit cenu</h2>
      <Field label="Cena placené revize (Kč)" req><input type="number" min="1" value={cena} onChange={(e) => setCena(e.target.value)} /></Field>
      <button className="primary">Odeslat nabídku</button>
    </form>
  );
}

function Export({ z }) {
  const { run, user } = useStore();
  const [soubory, setSoubory] = useState([]);
  const [ok, setOk] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); run((s) => E.nahratFinalni(s, user, z.id, soubory, ok), 'Finální soubory připraveny k odeslání.'); }}>
      <h2>Exportovat a zkontrolovat finální soubory</h2>
      <FileInput label="Finální soubory" req accept=".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg" onChange={setSoubory} />
      <label><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} style={{ width: 'auto' }} /> Soubory zkontrolovány</label><br />
      <button className="primary">Dokončit export</button>
    </form>
  );
}

function OdeslatFinalni({ z, prilohy }) {
  const { run, user } = useStore();
  const [pozn, setPozn] = useState('');
  return <>
    <h2>Odeslat finální soubory zákazníkovi</h2>
    {prilohy.filter((p) => p.typ === 'FINALNI_SOUBOR').map((p) => <div key={p.id} className="small">📦 {p.nazev}</div>)}
    <div className="row">
      <button className="primary" onClick={() => run((s) => E.odeslatFinalni(s, user, z.id), 'Finální soubory odeslány, zakázka je dokončena.')}>Odeslat finální soubory</button>
      <input placeholder="co je špatně" value={pozn} onChange={(e) => setPozn(e.target.value)} style={{ width: '16rem' }} />
      <button onClick={() => run((s) => E.vratitExport(s, user, z.id, pozn), 'Vráceno designerovi k exportu.')}>Vrátit k exportu</button>
    </div>
  </>;
}

// Která akce (User/Send Task) patří dané roli v daném stavu – null = žádná.
function akceProRoli(role, stav) {
  if (role === 'MANAZER') return { K_TRIAZI: Triaz, NAHLED_K_ODESLANI: OdeslatNahled, K_NABIDCE_PLACENE_REVIZE: NabidkaRevize, K_ODESLANI: OdeslatFinalni }[stav] || null;
  if (role === 'DESIGNER') return { V_NAVRHU: Nahled, V_REVIZI: Nahled, K_EXPORTU: Export }[stav] || null;
  return null;
}

export default function Detail({ id }) {
  const { st, user } = useStore();
  const kdo = useKdo();
  if (!user) return <div className="msg warn">Tato část je jen pro přihlášené. <a href="#/login">Přihlásit se</a></div>;
  const z = st.zakazky.find((x) => x.id === id);
  if (!z || (user.role === 'DESIGNER' && z.designerId !== user.id) || user.role === 'SPRAVCE') return <div className="msg error">Zakázka nenalezena nebo k ní nemáte přístup.</div>;
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  const prilohy = st.prilohy.filter((p) => p.zakazkaId === z.id);
  const kola = st.kola.filter((k) => k.zakazkaId === z.id);
  const chyby = st.chyby.filter((c) => c.zakazkaId === z.id);
  const Akce = akceProRoli(user.role, z.stav);

  return (
    <>
      <p><a href="#/zakazky">← Zakázky</a></p>
      <h1>{z.cislo} <Badge stav={z.stav} /></h1>
      <Flash />
      {Akce && <div className="card"><Akce z={z} prilohy={prilohy} kola={kola} key={z.stav} /></div>}
      <div className="grid">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Brief</h2>
          <div className="small">
            <b>{zak.jmenoNazev}</b> · {zak.email}<br />{zak.adresa} {zak.ico && `· IČO ${zak.ico}`}<br /><br />
            <b>Vůz:</b> {z.typVozu}<br />
            <b>Barvy:</b> {z.hexBarvy.map((h) => <span key={h}><span className="hex" style={{ background: /^#[0-9a-f]{6}$/i.test(h) ? h : 'transparent' }} />{h} </span>)}<br />
            <b>Styl:</b> {z.popisStylu}<br /><b>Požadovaný termín:</b> {z.pozadovanyTermin}<br />
            {z.cena && <><b>Triáž:</b> {z.rozsah} · termín {z.potvrzenyTermin} · {E.formatKc(z.cena)} · designer {kdo(z.designerId)}<br /></>}
            {z.zduvodneniOdmitnuti && <><b>Důvod odmítnutí:</b> {z.zduvodneniOdmitnuti}<br /></>}
            {z.stav === 'ZRUSENA' && <><b>Důvod zrušení:</b> {z.duvodUkonceni}<br /></>}
            <b>Bezplatné revize:</b> {z.pocetBezplatnychRevizi}/{st.nastaveni.LIMIT_REVIZI}
          </div>
          {chyby.length > 0 && <><h2>Výsledek kontroly</h2>
            {chyby.map((c) => <div key={c.id} className={`small ${c.zavaznost === 'CHYBA' ? '' : 'muted'}`}>{c.zavaznost === 'CHYBA' ? '✖' : '⚠'} {c.pole}: {c.popis}</div>)}</>}
          <h2>Přílohy</h2>
          {prilohy.map((p) => <div key={p.id} className="small">📎 {p.typ} · {p.nazev} ({(p.velikost / 1024).toFixed(0)} kB)
            {p.typ === 'LOGO' && !p.jeVektor && <> · <span style={{ color: 'var(--warn)' }}>rastrové logo</span></>}</div>)}
        </div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Historie stavů</h2>
          <ul className="timeline">
            {st.udalosti.filter((e) => e.zakazkaId === z.id).map((e) => <li key={e.id}>
              {datum(e.cas)} · {e.zeStavu && `${STAV_POPIS[e.zeStavu]} → `}<b>{STAV_POPIS[e.doStavu]}</b><br />
              <span className="muted">{kdo(e.puvodce)}{e.poznamka && ` · ${e.poznamka}`}</span></li>)}
          </ul>
          {kola.length > 0 && <><h2>Kola schvalování</h2>
            {kola.map((k) => <div key={k.id} className="small">Kolo {k.poradi}: {k.rozhodnuti || 'čeká'}{k.typRevize && ` · ${k.typRevize}`}{k.pripominky.length > 0 && ` – ${k.pripominky.join('; ')}`}</div>)}</>}
        </div>
      </div>
    </>
  );
}
