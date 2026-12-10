// Ukázková data: 5 zakázek v různých fázích procesu (vytvořené přes procesní jádro, ne ručně).
import * as E from './engine.js';

export function ukazkovaData() {
  const st = E.novyStav();
  const M = st.uzivatele[0], D = st.uzivatele[1];
  const f = (n) => ({ name: n, size: 150000 });
  const termin = new Date(st.now + 20 * 86400000).toISOString().slice(0, 10);
  const zaklad = (jmeno, vuz, o = {}) => ({
    jmeno, email: jmeno.toLowerCase().replace(/[^a-z]/g, '') + '@example.com', adresa: 'Hradec Králové', ico: '',
    typVozu: vuz, hexBarvy: ['#101010', '#E10600'], popisStylu: 'Tmavý agresivní styl se sponzory na bocích', termin,
    loga: [f('logo.svg')], reference: [f('ref.jpg')], ...o,
  });
  const tri = (z, cena = 2500) => E.triaz(st, M, z.id, { rozsah: 'Celý vůz', potvrzenyTermin: z.pozadovanyTermin, cena, designerId: D.id });
  const nah = (z) => { E.nahratNahled(st, D, z.id, [f('render.png')]); E.odeslatNahled(st, M, z.id); };

  const a = E.podatPoptavku(st, zaklad('Apex Hunters', 'Porsche 911 GT3 R')); tri(a); nah(a);
  E.zpetnaVazba(st, a.token, { rozhodnuti: 'SCHVALENO' });
  E.prijmoutPlatbu(st, { externiId: 's1', vs: st.faktury[0].cislo, castka: 2500 });
  E.nahratFinalni(st, D, a.id, [f('final.pdf')], true); E.odeslatFinalni(st, M, a.id);
  E.podatPoptavku(st, zaklad('Late Brakers', 'BMW M4 GT3', { hexBarvy: ['#12GG00'], reference: [] }));
  E.podatPoptavku(st, zaklad('Pit Lane Pirates', 'Ferrari 296 GT3', { loga: [f('logo.png')] }));
  const d = E.podatPoptavku(st, zaklad('Slipstream CZ', 'Audi R8 LMS')); tri(d, 3200); nah(d);
  E.zpetnaVazba(st, d.token, { rozhodnuti: 'PRIPOMINKY', pripominky: ['Logo sponzora větší', 'Číslo vozu bílé'] });
  const e = E.podatPoptavku(st, zaklad('Kerb Crew', 'Mercedes-AMG GT3')); tri(e, 1800); nah(e);
  E.zpetnaVazba(st, e.token, { rozhodnuti: 'SCHVALENO' });
  return st;
}
