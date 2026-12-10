// Přehled zakázek s filtrem stavu (FR-23); designer vidí jen přidělené.
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Badge, Flash, STAV_POPIS, VyzadatLogin, datum, go } from '../ui.jsx';

export default function Zakazky({ filtr }) {
  const { st, user } = useStore();
  if (!user) return <VyzadatLogin />;
  if (user.role === 'SPRAVCE') return <><h1>Zakázky</h1><div className="msg warn">Správce systému nemá přístup k zakázkám (matice oprávnění, Ú5 kap. 3).</div></>;
  const seznam = E.prehled(st, user, filtr || null).sort((a, b) => (a.pozadovanyTermin || '').localeCompare(b.pozadovanyTermin || ''));
  const upozorneni = user.role !== 'DESIGNER' ? st.upozorneni.slice(-3).reverse() : [];
  return (
    <>
      <h1>Zakázky {user.role === 'DESIGNER' && '– moje fronta'}</h1><Flash />
      {upozorneni.map((x, i) => <div key={i} className="msg warn small">⚠ {x.text} ({datum(x.cas)}) – <a href="#/platby">vyřešit</a></div>)}
      <div className="row">
        <label htmlFor="filtr" style={{ margin: 0 }}>Filtr stavu</label>
        <select id="filtr" style={{ width: 'auto' }} value={filtr} onChange={(e) => go('#/zakazky/' + e.target.value)}>
          <option value="">Všechny</option>
          {E.STAVY.map((s) => <option key={s} value={s}>{STAV_POPIS[s]}</option>)}
        </select>
      </div><br />
      <table>
        <thead><tr><th>Číslo</th><th>Zákazník</th><th>Vůz</th><th>Stav</th><th>Dní ve stavu</th><th>Termín</th></tr></thead>
        <tbody>
          {seznam.map((z) => <tr key={z.id}>
            <td><a href={`#/zakazka/${z.id}`}>{z.cislo}</a></td><td>{z.zakaznik.jmenoNazev}</td><td>{z.typVozu}</td>
            <td><Badge stav={z.stav} /></td><td>{z.dniVeStavu}</td><td>{z.potvrzenyTermin || z.pozadovanyTermin}</td></tr>)}
          {!seznam.length && <tr><td colSpan="6" className="muted">Žádné zakázky.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
