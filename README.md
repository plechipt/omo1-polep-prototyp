# Teriyaki Boyz – zakázky na custom polep (prototyp, OMO1 Ú6)

Tým: **Marek Bulíček, Jakub Plecháč** · předmět KIT/OMO1 Objektové modelování I (UHK, 2026/27)

Jednoduchá spustitelná webová aplikace podle analytického zadání **Ú5** k TO-BE procesu
„Zpracování a realizace zakázky na custom polep – TO-BE“. Pokrývá celý tok od „Poptávka přijata z online
formuláře“ po „Finální soubory odeslány“ i neúspěšné konce (odmítnutí, zrušení).

## Spuštění
- **Online:** GitHub Pages tohoto repozitáře (Settings → Pages → Deploy from branch `main`, složka `/ (root)`).
- **Lokálně:** v této složce `python -m http.server 8000` a otevřít http://localhost:8000
  (soubor `index.html` nejde otevřít dvojklikem – prohlížeč z `file://` nenačte JS moduly).
- Interní role: Manažer, Grafický designer, Majitel, Správce systému – demo účty, heslo `demo`.
- Patička → **Nahrát ukázková data** vytvoří 5 zakázek v různých fázích procesu.

## Co je simulované (Ú5, předpoklad P-01)
| Rozhraní | V prototypu |
|---|---|
| IF-01 e-mailová služba | stránka **Schránka e-mailů** – všechny e-maily zákazníkovi, odkazy v nich otevírají zákaznické stránky |
| IF-02 platební brána / banka | stránka **Platební brána** – zaplacení faktury, ruční notifikace (VS + částka), nespárované platby |
| IF-04 plánovač lhůt | tlačítka **+1 den / +3 dny / +7 dní** posunou simulovaný čas a vyhodnotí lhůty P7D a P3D |
| Databáze | `localStorage` prohlížeče (data jsou jen u vás) |

## Testy
Automatické scénáře podle akceptačních kritérií Ú5 (Node 18+): `npm test` (= `node --test tests/`).

## Struktura
- `js/engine.js` – procesní jádro: stavy zakázky (Ú5 kap. 7.3), povolené přechody, automatické kroky AUT-01 až AUT-07
- `js/app.js` – uživatelské rozhraní (hash router)
- `tests/scenare.test.mjs` – happy path a výjimky mapované na AC-xx
- `protokol/` – protokol ověření (PDF)

Vytvořeno s podporou AI (Claude Code); za obsah a ověření odpovídá tým.
