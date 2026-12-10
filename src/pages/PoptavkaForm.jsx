// Formulář poptávky (FR-01) – použitý pro novou poptávku i pro doplnění (FR-04).
import { useState } from 'react';
import { Field, FileInput } from '../ui.jsx';

const prazdny = { jmeno: '', email: '', adresa: '', ico: '', typVozu: '', hexBarvy: '', termin: '', popisStylu: '' };

export default function PoptavkaForm({ zakazka, zakaznik, onSubmit }) {
  const [v, setV] = useState(() => zakazka ? {
    jmeno: zakaznik.jmenoNazev, email: zakaznik.email, adresa: zakaznik.adresa, ico: zakaznik.ico,
    typVozu: zakazka.typVozu, hexBarvy: zakazka.hexBarvy.join(', '), termin: zakazka.pozadovanyTermin, popisStylu: zakazka.popisStylu,
  } : prazdny);
  const [loga, setLoga] = useState([]);
  const [reference, setReference] = useState([]);
  const [resetKey, setResetKey] = useState(0);
  const pole = (k) => ({ value: v[k], onChange: (e) => setV({ ...v, [k]: e.target.value }) });

  const odeslat = (e) => {
    e.preventDefault();
    const data = {
      jmeno: v.jmeno, jmenoNazev: v.jmeno, email: v.email.trim(), adresa: v.adresa, ico: v.ico.trim(), typVozu: v.typVozu,
      hexBarvy: v.hexBarvy.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean), popisStylu: v.popisStylu, termin: v.termin,
      loga, reference,
    };
    if (onSubmit(data) && !zakazka) { setV(prazdny); setLoga([]); setReference([]); setResetKey((k) => k + 1); }
  };

  return (
    <form className="card" onSubmit={odeslat} noValidate>
      <div className="grid">
        <Field label="Jméno / název týmu" req><input {...pole('jmeno')} /></Field>
        <Field label="E-mail" req><input type="email" {...pole('email')} /></Field>
        <Field label="Fakturační adresa" req><input {...pole('adresa')} /></Field>
        <Field label="IČO (nepovinné)"><input inputMode="numeric" {...pole('ico')} /></Field>
        <Field label="Typ vozu" req><input placeholder="např. Porsche 911 GT3 R (iRacing)" {...pole('typVozu')} /></Field>
        <Field label="HEX barvy (1–10, oddělené čárkou)" req><input placeholder="#101010, #E10600" {...pole('hexBarvy')} /></Field>
        <Field label="Požadovaný termín" req><input type="date" {...pole('termin')} /></Field>
      </div>
      <Field label="Popis stylu" req><textarea placeholder="Jaký styl chcete? Čím víc detailů, tím líp." {...pole('popisStylu')} /></Field>
      <div className="grid">
        <FileInput label="Loga (preferovaně vektor: SVG, AI, EPS, PDF)" req={!zakazka} accept=".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg" onChange={setLoga} resetKey={`l${resetKey}`} />
        <FileInput label="Vizuální reference (obrázky, fotky aut)" req={!zakazka} accept=".svg,.ai,.eps,.pdf,.png,.jpg,.jpeg" onChange={setReference} resetKey={`r${resetKey}`} />
      </div>
      <p className="small muted">Formáty SVG, AI, EPS, PDF, PNG, JPG · max. 25 MB na soubor, 100 MB celkem.</p>
      <button className="primary">{zakazka ? 'Odeslat doplněné údaje' : 'Odeslat poptávku'}</button>
    </form>
  );
}
