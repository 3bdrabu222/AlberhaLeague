'use client';

import { FormEvent, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';

export default function Login() {
  const { tx } = useLanguage();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/scout/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      if (res.ok) {
        window.location.reload();
        return;
      }
      setError(res.status === 429
        ? tx('محاولات كثيرة. انتظر ربع ساعة ثم حاول.', 'Too many attempts. Wait 15 minutes and try again.')
        : tx('كلمة السر غير صحيحة.', 'Wrong password.'));
    } catch {
      setError(tx('تعذّر الاتصال. تأكد من الإنترنت.', 'Could not connect. Check your connection.'));
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="card max-w-sm mx-auto mt-8 space-y-4">
      <h1 className="title">{tx('صفحة خاصة', 'Private page')}</h1>
      {/* Lets password managers save the entry under a name */}
      <input type="text" name="username" autoComplete="username" value="scout" readOnly hidden />
      <label className="block text-sm text-mute">
        {tx('كلمة السر', 'Password')}
        <input type="password" name="password" autoComplete="current-password" required dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field mt-1 text-base" />
      </label>
      {error && <p role="alert" className="font-semibold text-down">{error}</p>}
      <button disabled={busy || !password} className="btn-lime w-full disabled:opacity-40">{busy ? tx('لحظة...', 'One moment...') : tx('دخول', 'Enter')}</button>
    </form>
  );
}
