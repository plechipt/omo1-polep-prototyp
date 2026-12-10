// Nastavení pravidel procesu (FR-27, NFR-14): mění Správce systému, Majitel jen čte.
import { useState } from 'react';
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Field, Flash, VyzadatLogin } from '../ui.jsx';

const NAZVY = {
  LIMIT_REVIZI: 'Limit bezplatných revizí', SPLATNOST_DNI: 'Splatnost faktury (dny)',
  LHUTA_PO_UPOMINCE_DNI: 'Dodatečná lhůta po upomínce (dny)', LHUTA_DOPLATEK_DNI: 'Lhůta pro doplatek (dny)',
};

export default function Nastaveni() {
  const { st, run, user } = useStore();
  const [v, setV] = useState(() => ({ ...st.nastaveni }));
  if (!user) return <VyzadatLogin />;
  const lze = user.role === 'SPRAVCE';
  const ulozit = (e) => { e.preventDefault(); run((s) => Object.entries(v).forEach(([k, x]) => E.zmenitNastaveni(s, user, k, x)), 'Nastavení uloženo.'); };
  return (
    <>
      <h1>Nastavení pravidel procesu</h1><Flash />
      <form className="card" style={{ maxWidth: 520 }} onSubmit={ulozit}>
        {Object.entries(NAZVY).map(([k, t]) => <Field key={k} label={t}>
          <input type="number" min="1" value={v[k]} disabled={!lze} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}
        {lze
          ? <><button className="primary">Uložit</button><p className="small muted">Změna platí pro nově spuštěné lhůty.</p></>
          : <p className="small muted">Majitel má jen čtení, měnit může Správce systému.</p>}
      </form>
    </>
  );
}
