// Report 4 metrik TO-BE (FR-25) pro Manažera a Majitele.
import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { VyzadatLogin } from '../ui.jsx';

function Karta({ nazev, hodnota, cil }) {
  return <div className="card"><div className="muted small">{nazev}</div><div className="metric">{hodnota}</div><div className="small muted">cíl TO-BE: {cil}</div></div>;
}

export default function Metriky() {
  const { st, user } = useStore();
  if (!user) return <VyzadatLogin />;
  let m;
  try { m = E.metriky(st, user); } catch (e) { return <div className="msg error">{e.message}</div>; }
  return (
    <>
      <h1>Report metrik TO-BE</h1>
      <p className="muted small">Počítáno ze všech zakázek a z historie stavů (FR-25). Cíle z průvodní zprávy Ú4.</p>
      <div className="grid">
        <Karta nazev="Poptávky kompletní při prvním podání" hodnota={m.kompletniNapoprve} cil="≥ 90 %" />
        <Karta nazev="Průměrný počet kol schvalování" hodnota={m.prumerKol} cil="≤ 1,5 opakování" />
        <Karta nazev="Průměrná průběžná doba (dny)" hodnota={m.pruchodnaDobaDni} cil="cca 9 dní (AS-IS 14)" />
        <Karta nazev="Platby opožděné o více než 3 dny" hodnota={m.platbyPozde} cil="< 5 % (AS-IS 15 %)" />
      </div>
    </>
  );
}
