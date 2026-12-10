import { Flash } from '../ui.jsx';

export default function Uvod() {
  return (
    <>
      <h1>Zakázky na custom polep pro sim racing</h1>
      <Flash />
      <div className="card">
        <p>Prototyp aplikace k TO-BE procesu týmu <b>Teriyaki Boyz</b> podle analytického zadání Ú5 – <b>verze 2 v Reactu</b>.
          Pokrývá celý tok od <i>„Poptávka přijata z online formuláře“</i> po <i>„Finální soubory odeslány“</i> i neúspěšné konce.</p>
        <ol className="small">
          <li><b>Zákazník</b> vyplní <a href="#/poptavka">online poptávku</a>. Další kroky dělá přes odkazy z e-mailů – ty najdete ve <a href="#/schranka">schránce</a>.</li>
          <li><b>Manažer</b>, <b>Grafický designer</b>, <b>Majitel</b> a <b>Správce</b> se <a href="#/login">přihlásí</a> (heslo všech demo účtů: <code>demo</code>).</li>
          <li>Platby se simulují v <a href="#/platby">platební bráně</a>. Lhůty (splatnost 7 dní, dodatečná lhůta 3 dny) ověříte tlačítky <b>+1 den / +7 dní</b> nahoře.</li>
        </ol>
      </div>
      <div className="card small">
        <b>Demo scénáře</b><br />
        Happy path: poptávka → triáž (manažer) → náhled (designer) → odeslání náhledu (manažer) → „Schvaluji návrh“ (zákazník) → zaplacení faktury → export (designer) → odeslání (manažer).<br />
        Výjimka: poptávka s chybnou HEX barvou → výzva k doplnění; nebo 3× „Mám připomínky“ → nabídka placené revize; nebo nezaplacená faktura → +7 dní → upomínka → +3 dny → zrušení.
      </div>
    </>
  );
}
