// Sdílené UI prvky a pomocné funkce.
import { useEffect, useState } from 'react';
import { useStore } from './store.jsx';

export const STAV_POPIS = {
  NOVA: 'Nová – probíhá kontrola', CEKA_NA_DOPLNENI: 'Čeká na doplnění', K_TRIAZI: 'K triáži', ODMITNUTA: 'Odmítnuta',
  V_NAVRHU: 'V návrhu', NAHLED_K_ODESLANI: 'Náhled k odeslání', CEKA_NA_ZPETNOU_VAZBU: 'Čeká na zpětnou vazbu',
  V_REVIZI: 'V revizi', K_NABIDCE_PLACENE_REVIZE: 'K nabídce placené revize', CEKA_NA_ROZHODNUTI_O_REVIZI: 'Čeká na rozhodnutí o revizi',
  CEKA_NA_DOPLATEK: 'Čeká na doplatek', CEKA_NA_PLATBU: 'Čeká na platbu', PO_UPOMINCE: 'Po upomínce',
  K_EXPORTU: 'K exportu', K_ODESLANI: 'K odeslání', DOKONCENA: 'Dokončena', ZRUSENA: 'Zrušena',
};

export const datum = (ms) => new Date(ms).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const den = (ms) => new Date(ms).toLocaleDateString('cs-CZ');

// Hash router bez další knihovny: '#/zakazka/z-3' → ['zakazka', 'z-3']
export function useRoute() {
  const parse = () => (location.hash.slice(2) || '').split('/').map(decodeURIComponent);
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
export const go = (hash) => { location.hash = hash; };

export function Badge({ stav }) {
  const cls = stav === 'DOKONCENA' ? 'end-ok' : ['ODMITNUTA', 'ZRUSENA'].includes(stav) ? 'end-bad' : stav.startsWith('CEKA') || stav === 'PO_UPOMINCE' ? 'wait' : '';
  return <span className={`badge ${cls}`}>{STAV_POPIS[stav] || stav}</span>;
}

export function Flash() {
  const { flash } = useStore();
  return flash ? <div className={`msg ${flash.typ}`} role="status">{flash.text}</div> : null;
}

export function Field({ label, req, children }) {
  return <div className="field"><label>{label}{req && <span className="req"> *</span>}</label>{children}</div>;
}

// <input type=file> → [{ name, size, data? }] (data jen u obrázků do 800 kB, pro náhled)
export async function nactiSoubory(fileList, sDaty = false) {
  const out = [];
  for (const f of fileList || []) {
    const o = { name: f.name, size: f.size };
    if (sDaty && /^image\//.test(f.type) && f.size <= 800 * 1024) {
      o.data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
    }
    out.push(o);
  }
  return out;
}

export function FileInput({ label, req, accept, onChange, sDaty, resetKey }) {
  return (
    <Field label={label} req={req}>
      <input key={resetKey} type="file" multiple accept={accept} onChange={async (e) => onChange(await nactiSoubory(e.target.files, sDaty))} />
    </Field>
  );
}

export function useKdo() {
  const { st } = useStore();
  return (p) => st.uzivatele.find((u) => u.id === p)?.jmeno || (p === 'SYSTEM' ? 'Systém' : p === 'ZAKAZNIK' ? 'Zákazník' : p);
}

export function VyzadatLogin() {
  return <div className="msg warn">Tato část je jen pro přihlášené. <a href="#/login">Přihlásit se</a></div>;
}
