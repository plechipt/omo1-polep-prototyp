// Stav aplikace pro React: procesní jádro (engine.js) zůstává beze změny, store ho obaluje.
// Každá akce běží nad kopií stavu – při chybě se nic nezmění (atomická akce).
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as E from './engine.js';

const KEY = 'omo1-polep-stav-v2';
const Ctx = createContext(null);

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.zakazky) return s; } catch { /* poškozená data → nový stav */ }
  return E.novyStav();
}

export function StoreProvider({ children }) {
  const [st, setSt] = useState(load);
  const [flash, setFlash] = useState(null);
  const [userId, setUserId] = useState(() => sessionStorage.getItem('omo1-user'));

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(st)); }, [st]);
  useEffect(() => { userId ? sessionStorage.setItem('omo1-user', userId) : sessionStorage.removeItem('omo1-user'); }, [userId]);

  // fn(kopieStavu) → vrací volitelně flash { typ, text }; ok = text úspěchu
  const run = useCallback((fn, ok) => {
    const next = structuredClone(st);
    try {
      const vysledek = fn(next);
      setSt(next);
      setFlash(vysledek?.typ ? vysledek : ok ? { typ: 'ok', text: ok } : null);
      return true;
    } catch (e) {
      if (!(e instanceof E.AppError)) console.error(e);
      setFlash({ typ: 'error', text: e.message });
      return false;
    }
  }, [st]);

  const user = st.uzivatele.find((u) => u.id === userId) || null;
  const value = { st, setSt, run, flash, setFlash, user, setUserId };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
