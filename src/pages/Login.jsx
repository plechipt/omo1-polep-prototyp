// Přihlášení interních uživatelů (FR-26). Prototyp: demo účty, heslo „demo“, porovnává se SHA-256 hash.
import { useState } from 'react';
import { useStore } from '../store.jsx';
import { Field, Flash, go } from '../ui.jsx';

const DEMO_HASH = '2a97516c354b68848cdbd8f54a226a0a55b21ed138e207ad6c5cbb9c00aa5aea'; // sha256("demo")

async function sha256(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export default function Login() {
  const { st, setUserId, setFlash } = useStore();
  const [email, setEmail] = useState(st.uzivatele[0].email);
  const [heslo, setHeslo] = useState('');
  const prihlasit = async (e) => {
    e.preventDefault();
    if ((await sha256(heslo)) !== DEMO_HASH) return setFlash({ typ: 'error', text: 'Nesprávné heslo' });
    setUserId(st.uzivatele.find((u) => u.email === email).id);
    go('#/zakazky');
  };
  return (
    <>
      <h1>Přihlášení interních uživatelů</h1><Flash />
      <form className="card" style={{ maxWidth: 420 }} onSubmit={prihlasit}>
        <Field label="E-mail">
          <select value={email} onChange={(e) => setEmail(e.target.value)}>
            {st.uzivatele.map((u) => <option key={u.id} value={u.email}>{u.email} – {u.role}</option>)}
          </select>
        </Field>
        <Field label="Heslo"><input type="password" placeholder="demo" value={heslo} onChange={(e) => setHeslo(e.target.value)} /></Field>
        <button className="primary">Přihlásit</button>
      </form>
    </>
  );
}
