// Zákaznický portál přes unikátní odkaz z e-mailu (P-05, NFR-07). Obsah se řídí stavem zakázky.
import { useState } from 'react';
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Badge, Flash, den } from '../ui.jsx';
import PoptavkaForm from './PoptavkaForm.jsx';

function ZpetnaVazba({ st, z, token }) {
  const { run } = useStore();
  const kolo = E.aktualniKolo(st, z);
  const [rozhodnuti, setRozhodnuti] = useState('');
  const [body, setBody] = useState(['', '', '']);
  const nahledy = st.prilohy.filter((p) => p.kolo === kolo.id);
  const odeslat = (e) => {
    e.preventDefault();
    run((s) => E.zpetnaVazba(s, token, { rozhodnuti, pripominky: body }),
      rozhodnuti === 'SCHVALENO' ? 'Děkujeme, návrh je schválen. Fakturu jsme vám poslali e-mailem.' : 'Připomínky odeslány.');
  };
  return (
    <div className="card">
      <h2>Náhled – kolo {kolo.poradi}</h2>
      {nahledy.map((p) => <div key={p.id}>{p.data && <img className="thumb" src={p.data} alt="" />}<div className="small">📎 {p.nazev}</div></div>)}
      <p className="small muted">Bezplatné revize: využito {z.pocetBezplatnychRevizi} z {st.nastaveni.LIMIT_REVIZI}. Prosíme, uveďte <b>všechny připomínky najednou</b> – formulář lze za kolo odeslat jen jednou.</p>
      <form onSubmit={odeslat}>
        {[['SCHVALENO', 'Schvaluji návrh'], ['PRIPOMINKY', 'Mám připomínky']].map(([val, t]) => (
          <label key={val}><input type="radio" name="r" value={val} checked={rozhodnuti === val} onChange={() => setRozhodnuti(val)} style={{ width: 'auto' }} /> {t}</label>
        ))}
        {rozhodnuti === 'PRIPOMINKY' && <>
          {body.map((b, i) => <input key={i} value={b} placeholder={`Připomínka ${i + 1}`} style={{ margin: '.2rem 0' }}
            onChange={(e) => setBody(body.map((x, j) => (j === i ? e.target.value : x)))} />)}
          <button type="button" className="link small" onClick={() => setBody([...body, ''])}>+ další bod</button><br />
        </>}
        <br /><button className="primary">Odeslat zpětnou vazbu</button>
      </form>
    </div>
  );
}

export default function Zakaznik({ token }) {
  const { st, run } = useStore();
  let z;
  try { z = E.zakazkaPodleTokenu(st, token); } catch (e) { return <><h1>404</h1><Flash /><div className="msg error">{e.message}</div></>; }
  const zak = st.zakaznici.find((c) => c.id === z.zakaznikId);
  let obsah;

  if (z.stav === 'CEKA_NA_DOPLNENI') {
    const chyby = st.chyby.filter((c) => c.zakazkaId === z.id && c.zavaznost === 'CHYBA');
    const doplnit = (d) => {
      if (!d.loga.length) delete d.loga;
      if (!d.reference.length) delete d.reference;
      return run((s) => { E.doplnit(s, token, d); }, 'Údaje doplněny a znovu zkontrolovány.');
    };
    obsah = <>
      <div className="msg warn"><b>Doplňte prosím:</b><ul>{chyby.map((c) => <li key={c.id}>{c.pole}: {c.popis}</li>)}</ul></div>
      <PoptavkaForm zakazka={z} zakaznik={zak} onSubmit={doplnit} />
    </>;
  } else if (z.stav === 'CEKA_NA_ZPETNOU_VAZBU') {
    obsah = <ZpetnaVazba st={st} z={z} token={token} key={E.aktualniKolo(st, z).id} />;
  } else if (z.stav === 'CEKA_NA_ROZHODNUTI_O_REVIZI') {
    const n = st.nabidky.filter((x) => x.zakazkaId === z.id).pop();
    obsah = <div className="card"><p>Bezplatné revize jsou vyčerpány. Další revize stojí <b>{E.formatKc(n.cena)}</b>.</p>
      <div className="row">
        <button className="ok" onClick={() => run((s) => E.rozhodnoutORevizi(s, token, true), 'Souhlas přijat – poslali jsme doplatkovou fakturu.')}>Souhlasím</button>
        <button onClick={() => run((s) => E.rozhodnoutORevizi(s, token, false), 'Zakázka byla zrušena.')}>Nesouhlasím (zakázka bude zrušena)</button>
      </div></div>;
  } else if (['CEKA_NA_PLATBU', 'PO_UPOMINCE', 'CEKA_NA_DOPLATEK'].includes(z.stav)) {
    const f = st.faktury.filter((x) => x.zakazkaId === z.id && x.stav !== 'UHRAZENA').pop();
    obsah = <div className="card">Faktura <b>{f.cislo}</b> na <b>{E.formatKc(f.castka)}</b>, splatnost {den(f.splatnost)}. <a href={f.platebniOdkaz}>Zaplatit online</a></div>;
  } else if (z.stav === 'DOKONCENA') {
    obsah = <div className="card"><h2>Finální soubory ke stažení</h2>
      {st.prilohy.filter((p) => p.zakazkaId === z.id && p.typ === 'FINALNI_SOUBOR').map((p) => <div key={p.id}>📦 {p.nazev}</div>)}</div>;
  } else {
    obsah = <div className="card muted">Na zakázce teď pracujeme. Jakmile budeme potřebovat vaši reakci, pošleme vám e-mail.</div>;
  }
  return <><h1>Zakázka {z.cislo}</h1><Flash /><p><Badge stav={z.stav} /></p>{obsah}</>;
}
