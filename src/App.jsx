import { useEffect } from 'react';
import * as E from './engine.js';
import { useStore } from './store.jsx';
import { datum, go, useRoute } from './ui.jsx';
import { ukazkovaData } from './seed.js';
import Uvod from './pages/Uvod.jsx';
import Poptavka from './pages/Poptavka.jsx';
import Zakaznik from './pages/Zakaznik.jsx';
import Platba from './pages/Platba.jsx';
import Schranka from './pages/Schranka.jsx';
import Platby from './pages/Platby.jsx';
import Login from './pages/Login.jsx';
import Zakazky from './pages/Zakazky.jsx';
import Detail from './pages/Detail.jsx';
import Metriky from './pages/Metriky.jsx';
import Nastaveni from './pages/Nastaveni.jsx';

function Nav({ route }) {
  const { user, setUserId } = useStore();
  const links = [['', 'Úvod'], ['poptavka', 'Poptávka (zákazník)'], ['schranka', 'Schránka e-mailů'], ['platby', 'Platební brána']];
  if (user) {
    links.push(['zakazky', 'Zakázky']);
    if (['MANAZER', 'MAJITEL'].includes(user.role)) links.push(['metriky', 'Metriky']);
    if (['SPRAVCE', 'MAJITEL'].includes(user.role)) links.push(['nastaveni', 'Nastavení']);
  }
  const aktivni = (l) => (l === '' ? !route[0] : route[0] === l || (l === 'zakazky' && route[0] === 'zakazka'));
  return (
    <nav id="nav">
      {links.map(([l, t]) => <a key={l} href={`#/${l}`} className={aktivni(l) ? 'on' : ''}>{t}</a>)}
      {user
        ? <span className="muted small">👤 {user.jmeno} ({user.role}) <button className="link" onClick={() => { setUserId(null); go('#/'); }}>odhlásit</button></span>
        : <a href="#/login" className={route[0] === 'login' ? 'on' : ''}>Přihlášení</a>}
    </nav>
  );
}

function Stranka({ route }) {
  const [a, b] = route;
  switch (a) {
    case 'poptavka': return <Poptavka />;
    case 'z': return <Zakaznik token={b} />;
    case 'platba': return <Platba vs={b} />;
    case 'schranka': return <Schranka />;
    case 'platby': return <Platby />;
    case 'login': return <Login />;
    case 'zakazky': return <Zakazky filtr={b || ''} />;
    case 'zakazka': return <Detail id={b} key={b} />;
    case 'metriky': return <Metriky />;
    case 'nastaveni': return <Nastaveni />;
    default: return <Uvod />;
  }
}

export default function App() {
  const route = useRoute();
  const { st, setSt, run, setFlash, setUserId } = useStore();
  useEffect(() => { setFlash(null); }, [route.join('/')]); // hláška platí jen pro aktuální stránku

  const posun = (d) => run((s) => E.posunoutCas(s, d), `Čas posunut o ${d} d – plánovač vyhodnotil lhůty.`);
  const seed = () => { if (confirm('Nahradit data ukázkovými zakázkami?')) { setSt(ukazkovaData()); go('#/'); setFlash({ typ: 'ok', text: 'Ukázková data nahrána.' }); } };
  const reset = () => { if (confirm('Smazat všechna data v prohlížeči?')) { setSt(E.novyStav()); setUserId(null); go('#/'); } };

  return (
    <>
      <header className="top">
        <a className="brand" href="#/">Teriyaki Boyz <small>custom polepy · prototyp v2 (React)</small></a>
        <Nav route={route} />
        <div className="clock">
          <span title="Simulovaný čas pro ověření lhůt P7D / P3D">🕒 <b>{datum(st.now)}</b></span>
          {[1, 3, 7].map((d) => <button key={d} onClick={() => posun(d)}>+{d} {d === 1 ? 'den' : d === 3 ? 'dny' : 'dní'}</button>)}
        </div>
      </header>
      <main><Stranka route={route} /></main>
      <footer>
        OMO1 · Ú6 prototyp k TO-BE procesu „Zpracování a realizace zakázky na custom polep“ · e-mail a platební brána jsou simulované (Ú5, P-01) · data jsou jen ve vašem prohlížeči
        {' · '}<button className="link" onClick={seed}>Nahrát ukázková data</button>{' · '}<button className="link" onClick={reset}>Smazat data</button>
      </footer>
    </>
  );
}
