'use client';
import {useEffect, useState} from 'react';
import {accountRequest, useAccount} from '../account-client';
export function AccountForm({onSuccess, initialMode = 'signup'}) {
  const {setAccount} = useAccount();
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signup = mode === 'signup';

  useEffect(() => {setMode(initialMode);}, [initialMode]);

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const details = {email: data.get('email'), password: data.get('password')};
      if (signup) details.name = data.get('name');
      const response = await accountRequest('auth/' + mode, details);
      setAccount(response.account);
      onSuccess(response.account);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="account-form">
    <div className="switcher" aria-label="Account mode">
      <button type="button" aria-pressed={signup} onClick={() => {setMode('signup');setError('');}}>Sign up</button>
      <button type="button" aria-pressed={!signup} onClick={() => {setMode('login');setError('');}}>Sign in</button>
    </div>
    <form onSubmit={submit}>
      {signup && <label>Full name<input name="name" autoComplete="name" maxLength={120} required/></label>}
      <label>Email address<input type="email" name="email" autoComplete="username" maxLength={254} required/></label>
      <label>Password<input type="password" name="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 10 : undefined} maxLength={128} required/></label>
      {signup && <p className="account-hint">Use at least 10 characters.</p>}
      <button type="submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in with email'}</button>
    </form>
    {error && <p className="fail" role="alert">{error}</p>}
  </div>;
}

