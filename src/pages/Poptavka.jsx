import * as E from '../engine.js';
import { useStore } from '../store.jsx';
import { Flash } from '../ui.jsx';
import PoptavkaForm from './PoptavkaForm.jsx';

export default function Poptavka() {
  const { run } = useStore();
  const odeslat = (data) => run((s) => {
    const z = E.podatPoptavku(s, data);
    return z.stav === 'K_TRIAZI'
      ? { typ: 'ok', text: `Poptávka ${z.cislo} přijata. Potvrzení jsme poslali e-mailem.` }
      : { typ: 'warn', text: `Poptávka ${z.cislo} přijata, ale je neúplná – poslali jsme vám e-mail se seznamem chyb a odkazem na doplnění.` };
  });
  return <><h1>Online poptávka polepu</h1><Flash /><PoptavkaForm onSubmit={odeslat} /></>;
}
