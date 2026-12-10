// Simulovaná e-mailová služba (IF-01): všechny e-maily odeslané zákazníkům.
import { useStore } from '../store.jsx';
import { datum } from '../ui.jsx';

export default function Schranka() {
  const { st } = useStore();
  const zpravy = [...st.zpravy].reverse();
  return (
    <>
      <h1>Schránka odeslaných e-mailů (simulace IF-01)</h1>
      <p className="muted small">Sem „odchází“ všechny e-maily zákazníkům. Odkazy v nich otevírají zákaznické stránky.</p>
      {zpravy.length ? zpravy.map((m) => (
        <div className="card small" key={m.id}>
          <div className="row"><b>{m.predmet}</b><span className="badge">{m.typ}</span><span className="muted">{datum(m.odeslano)} → {m.prijemce}</span></div>
          <pre className="mail">{m.telo}</pre>
          {m.odkaz && <a href={m.odkaz}>Otevřít odkaz z e-mailu →</a>}
        </div>
      )) : <p className="muted">Zatím žádné e-maily.</p>}
    </>
  );
}
