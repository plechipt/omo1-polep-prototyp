// Testovací scénáře podle akceptačních kritérií Ú5 (kap. 9). Spuštění: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
if (!globalThis.crypto) globalThis.crypto = webcrypto;
import * as E from '../src/engine.js';

const NOW = Date.parse('2026-12-10T09:00:00Z');
const soubor = (name, size = 200_000) => ({ name, size });
const st0 = () => E.novyStav(NOW);
const u = (st, r) => st.uzivatele.find((x) => x.role === r);
const uplnaPoptavka = (o = {}) => ({
  jmeno: 'Sim Racing Team Brno', email: 'tym@example.com', adresa: 'Brno 1', ico: '',
  typVozu: 'Porsche 911 GT3 R', hexBarvy: ['#101010', '#E10600'], popisStylu: 'Agresivní tmavý styl',
  termin: '2026-12-31', loga: [soubor('logo.svg')], reference: [soubor('ref.jpg')], ...o,
});
const typy = (st, z, typ) => st.zpravy.filter((m) => m.zakazkaId === z.id && m.typ === typ);

function doNahledu(st, z) {
  E.triaz(st, u(st, 'MANAZER'), z.id, { rozsah: 'Celý vůz', potvrzenyTermin: '2026-12-30', cena: 2500, designerId: 'u-designer' });
  E.nahratNahled(st, u(st, 'DESIGNER'), z.id, [soubor('render.png')]);
  E.odeslatNahled(st, u(st, 'MANAZER'), z.id);
}

test('HAPPY PATH: poptávka → triáž → návrh → schválení → platba → export → odeslání (AC-01, 10, 15, 16, 19, 30, 31, 40, 41, 43)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka());
  assert.match(z.cislo, /^ZK-2026-\d{4}$/); // AC-01
  assert.equal(z.stav, 'K_TRIAZI');
  assert.equal(typy(st, z, 'POTVRZENI_PRIJETI').length, 1); // AC-08
  doNahledu(st, z);
  assert.equal(z.stav, 'CEKA_NA_ZPETNOU_VAZBU');
  assert.equal(E.aktualniKolo(st, z).poradi, 1); // AC-16
  E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' });
  assert.equal(z.stav, 'CEKA_NA_PLATBU'); // AC-19
  const f = st.faktury[0];
  assert.equal(f.castka, 2500); // AC-30
  assert.equal(f.splatnost - f.vystaveno, 7 * 86400000);
  E.prijmoutPlatbu(st, { externiId: 'tx1', vs: f.cislo, castka: 2500 });
  assert.equal(f.stav, 'UHRAZENA'); assert.equal(z.stav, 'K_EXPORTU'); // AC-31
  assert.throws(() => E.nahratFinalni(st, u(st, 'DESIGNER'), z.id, [soubor('final.pdf')], false), /zkontrolovány/); // AC-40
  E.nahratFinalni(st, u(st, 'DESIGNER'), z.id, [soubor('final.pdf')], true);
  E.odeslatFinalni(st, u(st, 'MANAZER'), z.id);
  assert.equal(z.stav, 'DOKONCENA'); // AC-41
  assert.equal(typy(st, z, 'FINALNI_SOUBORY').length, 1);
  const ev = st.udalosti.filter((e) => e.zakazkaId === z.id);
  assert.deepEqual(ev.map((e) => e.doStavu), ['NOVA', 'K_TRIAZI', 'V_NAVRHU', 'NAHLED_K_ODESLANI', 'CEKA_NA_ZPETNOU_VAZBU', 'CEKA_NA_PLATBU', 'K_EXPORTU', 'K_ODESLANI', 'DOKONCENA']); // AC-43
});

test('VÝJIMKA 1: neúplná poptávka → výzva k doplnění → doplnění (AC-03, 04, 05, 06, 07)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka({ hexBarvy: ['#12GG00'], reference: [] }));
  assert.equal(z.stav, 'CEKA_NA_DOPLNENI');
  const pole = st.chyby.filter((c) => c.zavaznost === 'CHYBA').map((c) => c.pole);
  assert.ok(pole.includes('HEX barvy')); // AC-03
  assert.ok(pole.includes('Vizuální reference')); // AC-04
  const vyzva = typy(st, z, 'VYZVA_K_DOPLNENI');
  assert.equal(vyzva.length, 1); // AC-06
  assert.match(vyzva[0].telo, /HEX barvy/); assert.match(vyzva[0].telo, /Vizuální reference/);
  E.doplnit(st, z.token, { hexBarvy: ['#12AA00'], reference: [soubor('ref2.png')] });
  assert.equal(z.stav, 'K_TRIAZI'); // AC-07
  assert.equal(z.pocetValidaci, 2);
  assert.equal(st.zakazky.length, 1);
  const z2 = E.podatPoptavku(st, uplnaPoptavka({ loga: [soubor('logo.png')] }));
  assert.equal(z2.stav, 'K_TRIAZI'); // AC-05
  assert.ok(st.chyby.some((c) => c.zakazkaId === z2.id && c.popis === 'Logo není ve vektorovém formátu'));
});

test('VÝJIMKA 2: limit 2 bezplatných revizí → placená revize → doplatek (AC-17, 18, 20, 21, 23, 24, 25, 27, 28)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka());
  doNahledu(st, z);
  assert.throws(() => E.zpetnaVazba(st, z.token, { rozhodnuti: 'PRIPOMINKY', pripominky: ['  '] }), /alespoň 1/); // AC-17
  for (const n of [1, 2]) {
    E.zpetnaVazba(st, z.token, { rozhodnuti: 'PRIPOMINKY', pripominky: [`Posunout logo ${n}`] });
    assert.equal(z.stav, 'V_REVIZI'); assert.equal(z.pocetBezplatnychRevizi, n); // AC-20
    assert.throws(() => E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' }), /již byla odeslána/); // AC-18
    E.nahratNahled(st, u(st, 'DESIGNER'), z.id, [soubor(`render${n}.png`)]);
    E.odeslatNahled(st, u(st, 'MANAZER'), z.id);
  }
  E.zpetnaVazba(st, z.token, { rozhodnuti: 'PRIPOMINKY', pripominky: ['Jiný odstín'] });
  assert.equal(z.stav, 'K_NABIDCE_PLACENE_REVIZE'); assert.equal(z.pocetBezplatnychRevizi, 2); // AC-21
  assert.throws(() => E.nabidnoutRevizi(st, u(st, 'MANAZER'), z.id, 0), /větší než 0/); // AC-23
  E.nabidnoutRevizi(st, u(st, 'MANAZER'), z.id, 500);
  assert.equal(z.stav, 'CEKA_NA_ROZHODNUTI_O_REVIZI'); // AC-24
  assert.match(typy(st, z, 'NABIDKA_REVIZE')[0].telo, /500,00 Kč/); // AC-60
  E.rozhodnoutORevizi(st, z.token, true);
  const d = st.faktury.find((f) => f.typ === 'DOPLATKOVA');
  assert.equal(z.stav, 'CEKA_NA_DOPLATEK'); assert.equal(d.castka, 500); // AC-25, AC-27
  E.prijmoutPlatbu(st, { externiId: 'tx-d', vs: d.cislo, castka: 500 });
  assert.equal(z.stav, 'V_REVIZI'); assert.equal(E.aktualniKolo(st, z).typRevize, 'PLACENA'); // AC-28
});

test('VÝJIMKA 3: neuhrazená faktura → upomínka → zrušení po 3 dnech (AC-34, 36, 37, 38)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka());
  doNahledu(st, z);
  E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' });
  E.posunoutCas(st, 6); assert.equal(z.stav, 'CEKA_NA_PLATBU');
  E.posunoutCas(st, 1);
  assert.equal(z.stav, 'PO_UPOMINCE'); assert.equal(typy(st, z, 'UPOMINKA').length, 1); // AC-34
  E.posunoutCas(st, 3);
  assert.equal(z.stav, 'ZRUSENA'); assert.equal(z.duvodUkonceni, 'NEUHRAZENO_PO_UPOMINCE'); // AC-36
  assert.equal(typy(st, z, 'OZNAMENI_O_ZRUSENI').length, 1); // AC-37
  assert.equal(st.faktury[0].stav, 'ZRUSENA');
  assert.throws(() => E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' }), (e) => e.kod === 404); // AC-38, AC-53
});

test('Platba po upomínce vrací zakázku do toku (AC-35)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka());
  doNahledu(st, z);
  E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' });
  E.posunoutCas(st, 7); E.posunoutCas(st, 2);
  E.prijmoutPlatbu(st, { externiId: 'tx', vs: st.faktury[0].cislo, castka: 2500 });
  assert.equal(z.stav, 'K_EXPORTU');
});

test('Nesouhlas s placenou revizí a neuhrazený doplatek ruší zakázku (AC-26, AC-29)', () => {
  for (const varianta of ['nesouhlas', 'neuhrazeno']) {
    const st = st0();
    st.nastaveni.LIMIT_REVIZI = 0;
    const z = E.podatPoptavku(st, uplnaPoptavka());
    doNahledu(st, z);
    E.zpetnaVazba(st, z.token, { rozhodnuti: 'PRIPOMINKY', pripominky: ['x'] });
    E.nabidnoutRevizi(st, u(st, 'MANAZER'), z.id, 300);
    if (varianta === 'nesouhlas') {
      E.rozhodnoutORevizi(st, z.token, false);
      assert.equal(z.duvodUkonceni, 'NESOUHLAS_S_PLACENOU_REVIZI');
    } else {
      E.rozhodnoutORevizi(st, z.token, true);
      E.posunoutCas(st, 7);
      assert.equal(z.duvodUkonceni, 'NEUHRAZEN_DOPLATEK');
    }
    assert.equal(z.stav, 'ZRUSENA');
  }
});

test('Párování plateb: neznámý VS, nižší částka, idempotence (AC-32, AC-33)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka());
  doNahledu(st, z);
  E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' });
  const f = st.faktury[0];
  assert.equal(E.prijmoutPlatbu(st, { externiId: 'a', vs: '9999', castka: 2500 }).stav, 'NESPAROVANA'); // AC-32
  assert.equal(E.prijmoutPlatbu(st, { externiId: 'b', vs: f.cislo, castka: 1000 }).stav, 'NESPAROVANA'); // AC-33
  assert.equal(f.stav, 'VYSTAVENA'); assert.equal(z.stav, 'CEKA_NA_PLATBU');
  assert.equal(st.upozorneni.length, 2);
  E.prijmoutPlatbu(st, { externiId: 'c', vs: f.cislo, castka: 2500 });
  assert.deepEqual(E.prijmoutPlatbu(st, { externiId: 'c', vs: f.cislo, castka: 2500 }), { ignorovano: true });
  assert.equal(z.stav, 'K_EXPORTU');
});

test('Triáž, odmítnutí a oprávnění rolí (AC-09, 11, 12, 39, 45)', () => {
  const st = st0();
  const z = E.podatPoptavku(st, uplnaPoptavka());
  assert.throws(() => E.triaz(st, u(st, 'DESIGNER'), z.id, {}), (e) => e.kod === 403); // AC-45
  assert.throws(() => E.triaz(st, u(st, 'MANAZER'), z.id, { rozsah: 'x', potvrzenyTermin: '2026-12-30' }), /cena, designer/); // AC-09
  assert.equal(z.stav, 'K_TRIAZI');
  assert.throws(() => E.odmitnout(st, u(st, 'MANAZER'), z.id, 'Krátké'), /20 znaků/); // AC-11
  E.odmitnout(st, u(st, 'MANAZER'), z.id, 'Termín nelze kapacitně stihnout.');
  assert.equal(z.stav, 'ODMITNUTA'); // AC-12
  assert.match(typy(st, z, 'ODMITNUTI')[0].telo, /kapacitně/);
  const z2 = E.podatPoptavku(st, uplnaPoptavka());
  doNahledu(st, z2);
  E.zpetnaVazba(st, z2.token, { rozhodnuti: 'SCHVALENO' });
  assert.throws(() => E.nahratFinalni(st, u(st, 'DESIGNER'), z2.id, [soubor('f.pdf')], true), (e) => e.kod === 409); // AC-39
});

test('Přílohy, nastavení a metriky (AC-14, 44, 46, 58, 61)', () => {
  const st = st0();
  assert.throws(() => E.podatPoptavku(st, uplnaPoptavka({ loga: [soubor('virus.exe')] })), /nepovolený formát/); // AC-58
  assert.throws(() => E.podatPoptavku(st, uplnaPoptavka({ loga: [soubor('big.svg', 30 * 1024 * 1024)] })), /25 MB/);
  assert.throws(() => E.zmenitNastaveni(st, u(st, 'MANAZER'), 'SPLATNOST_DNI', 10), (e) => e.kod === 403);
  const z = E.podatPoptavku(st, uplnaPoptavka());
  E.triaz(st, u(st, 'MANAZER'), z.id, { rozsah: 'x', potvrzenyTermin: '2026-12-30', cena: 1000, designerId: 'u-designer' });
  assert.throws(() => E.nahratNahled(st, u(st, 'DESIGNER'), z.id, [soubor('a.pdf')]), /obrázek/); // AC-14
  E.nahratNahled(st, u(st, 'DESIGNER'), z.id, [soubor('a.png')]);
  E.odeslatNahled(st, u(st, 'MANAZER'), z.id);
  E.zpetnaVazba(st, z.token, { rozhodnuti: 'SCHVALENO' });
  E.zmenitNastaveni(st, u(st, 'SPRAVCE'), 'SPLATNOST_DNI', 10);
  const z2 = E.podatPoptavku(st, uplnaPoptavka());
  doNahledu(st, z2);
  E.zpetnaVazba(st, z2.token, { rozhodnuti: 'SCHVALENO' });
  const [f1, f2] = st.faktury;
  assert.equal((f1.splatnost - f1.vystaveno) / 86400000, 7); // AC-46
  assert.equal((f2.splatnost - f2.vystaveno) / 86400000, 10);

  const s = st0(); // AC-44: 10 zakázek, 9 validních napoprvé
  for (let i = 0; i < 9; i++) E.podatPoptavku(s, uplnaPoptavka());
  E.podatPoptavku(s, uplnaPoptavka({ reference: [] }));
  assert.equal(E.metriky(s, u(s, 'MAJITEL')).kompletniNapoprve, '90 %');
  assert.equal(E.metriky(s, u(s, 'MAJITEL')).pruchodnaDobaDni, 'Nedostatek dat'); // UC-09 E1

  const r = st0(); r.nastaveni.LIMIT_REVIZI = 3; // AC-61
  const z3 = E.podatPoptavku(r, uplnaPoptavka());
  doNahledu(r, z3);
  for (let n = 1; n <= 3; n++) {
    E.zpetnaVazba(r, z3.token, { rozhodnuti: 'PRIPOMINKY', pripominky: ['x'] });
    assert.equal(z3.stav, 'V_REVIZI');
    E.nahratNahled(r, u(r, 'DESIGNER'), z3.id, [soubor('r.png')]);
    E.odeslatNahled(r, u(r, 'MANAZER'), z3.id);
  }
});
