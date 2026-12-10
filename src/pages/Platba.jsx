// Platební stránka z odkazu ve faktuře (simulace IF-02).
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Flash } from '../ui.jsx';

export default function Platba({ vs }) {
  const { st, run } = useStore();
  const f = st.faktury.find((x) => x.cislo === vs);
  if (!f) return <><h1>404</h1><div className="msg error">Faktura nenalezena</div></>;
  const zaplatit = () => run((s) => E.prijmoutPlatbu(s, { externiId: 'tx-' + crypto.randomUUID(), vs, castka: f.castka }),
    'Platba proběhla, brána poslala notifikaci a faktura je spárovaná.');
  return (
    <>
      <h1>Platební brána (simulace)</h1><Flash />
      <div className="card">Faktura <b>{f.cislo}</b> · {E.formatKc(f.castka)} · stav {f.stav}<br /><br />
        {['VYSTAVENA', 'PO_SPLATNOSTI'].includes(f.stav)
          ? <button className="primary" onClick={zaplatit}>Zaplatit kartou</button>
          : <span className="muted">Tuto fakturu už nelze uhradit.</span>}
      </div>
    </>
  );
}
