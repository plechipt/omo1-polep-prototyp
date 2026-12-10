// Simulátor platební brány / banky (IF-02): notifikace o platbách, faktury, nespárované platby.
import { useState } from 'react';
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Field, Flash, datum, den } from '../ui.jsx';

function Prirazeni({ platba }) {
  const { run, user } = useStore();
  const [cislo, setCislo] = useState('');
  if (!user || !['MANAZER', 'MAJITEL'].includes(user.role)) return <span className="muted small">přiřadí manažer</span>;
  return <>
    <input placeholder="č. faktury" value={cislo} onChange={(e) => setCislo(e.target.value)} style={{ width: '9rem' }} />{' '}
    <button onClick={() => run((s) => E.priraditPlatbu(s, user, platba.id, cislo.trim()), 'Platba ručně přiřazena.')}>Přiřadit ručně</button>
  </>;
}

export default function Platby() {
  const { st, run } = useStore();
  const [vs, setVs] = useState('');
  const [castka, setCastka] = useState('');
  const nesparovane = st.platby.filter((p) => p.stav === 'NESPAROVANA');

  const notifikace = (e) => {
    e.preventDefault();
    const ok = run((s) => {
      const p = E.prijmoutPlatbu(s, { externiId: 'tx-' + crypto.randomUUID(), vs: vs.trim(), castka, zdroj: 'BANKA' });
      return p.stav === 'NESPAROVANA'
        ? { typ: 'warn', text: 'Platbu nelze spárovat (neznámý VS nebo nižší částka) – manažer dostal upozornění.' }
        : { typ: 'ok', text: 'Platba spárována s fakturou.' };
    });
    if (ok) { setVs(''); setCastka(''); }
  };

  return (
    <>
      <h1>Platební brána / banka (simulátor IF-02)</h1><Flash />
      <form className="card" onSubmit={notifikace}>
        <b>Poslat notifikaci o platbě</b> (jako by přišla z banky)
        <div className="grid">
          <Field label="Variabilní symbol (číslo faktury)"><input value={vs} onChange={(e) => setVs(e.target.value)} /></Field>
          <Field label="Částka v Kč"><input type="number" step="0.01" value={castka} onChange={(e) => setCastka(e.target.value)} /></Field>
        </div>
        <button>Odeslat notifikaci</button>
      </form>
      <h2>Faktury</h2>
      <table><thead><tr><th>Číslo / VS</th><th>Zakázka</th><th>Typ</th><th>Částka</th><th>Splatnost</th><th>Stav</th></tr></thead>
        <tbody>{st.faktury.map((f) => <tr key={f.id}>
          <td><a href={f.platebniOdkaz}>{f.cislo}</a></td><td>{st.zakazky.find((z) => z.id === f.zakazkaId).cislo}</td>
          <td>{f.typ}</td><td>{E.formatKc(f.castka)}</td><td>{den(f.splatnost)}</td><td>{f.stav}</td></tr>)}</tbody></table>
      <h2>Nespárované platby</h2>
      {nesparovane.length ? <table><thead><tr><th>Přijato</th><th>VS</th><th>Částka</th><th></th></tr></thead>
        <tbody>{nesparovane.map((p) => <tr key={p.id}><td>{datum(p.prijato)}</td><td>{p.vs}</td><td>{E.formatKc(p.castka)}</td><td><Prirazeni platba={p} /></td></tr>)}</tbody>
      </table> : <p className="muted">Žádné.</p>}
    </>
  );
}
