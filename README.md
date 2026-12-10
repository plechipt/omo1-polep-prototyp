# Teriyaki Boyz – zakázky na custom polep (prototyp v2 – React, OMO1 Ú6)

Tým: **Marek Bulíček, Jakub Plecháč** · předmět KIT/OMO1 Objektové modelování I (UHK, 2026/27)

Druhá verze prototypu k TO-BE procesu „Zpracování a realizace zakázky na custom polep – TO-BE“ podle
analytického zadání **Ú5**, přepsaná do **Reactu** (Vite). Odevzdaná verze 1 (čisté HTML + JavaScript) je ve větvi `main`.

## Co se oproti v1 změnilo
- Uživatelské rozhraní jsou React komponenty (`src/pages/`), formuláře jsou řízené (controlled) – při chybě
  se nic nesmaže a formulář pro doplnění poptávky je předvyplněný.
- Každá akce běží nad kopií stavu (`structuredClone`) – když skončí chybou, stav se vůbec nezmění (atomická akce).
- **Procesní jádro `src/engine.js` je beze změny** – stejná logika procesu, stejné testy. Tím je oddělená
  procesní logika (stavy, přechody, AUT-01 až AUT-07) od uživatelského rozhraní.

## Spuštění
Potřeba Node.js 20+.
```
npm install
npm run dev       # vývojový server
npm run build     # produkční build do dist/
npm test          # 9 testovacích scénářů podle akceptačních kritérií Ú5
```
Interní role: Manažer, Grafický designer, Majitel, Správce systému – demo účty, heslo `demo`.
Patička → **Nahrát ukázková data** vytvoří 5 zakázek v různých fázích procesu.

## Co je simulované (Ú5, předpoklad P-01)
| Rozhraní | V prototypu |
|---|---|
| IF-01 e-mailová služba | stránka **Schránka e-mailů**, odkazy v e-mailech otevírají zákaznické stránky |
| IF-02 platební brána / banka | stránka **Platební brána** – zaplacení, ruční notifikace (VS + částka), nespárované platby |
| IF-04 plánovač lhůt | tlačítka **+1 den / +3 dny / +7 dní** posunou simulovaný čas |
| Databáze | `localStorage` prohlížeče |

## Struktura
- `src/engine.js` – procesní jádro (stavy zakázky dle Ú5 kap. 7.3, povolené přechody, automatické kroky)
- `src/store.jsx` – React kontext nad jádrem (stav, akce, přihlášený uživatel)
- `src/pages/` – stránky: poptávka, zákaznický portál, schránka, platby, přihlášení, zakázky, detail, metriky, nastavení
- `tests/scenare.test.mjs` – happy path a výjimky mapované na AC-xx
- `protokol/` – protokol ověření odevzdané verze 1

Vytvořeno s podporou AI (Claude Code); za obsah a ověření odpovídá tým.
