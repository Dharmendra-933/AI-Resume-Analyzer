'use client';

import {useEffect, useState} from 'react';
import {Header, Footer} from '../product';
import {accountRequest, safeNext, useAccount} from '../account-client';

import {AccountForm} from './form';

export default function AccountPage() {
  const [options, setOptions] = useState({next: '/resume-templates/', mode: 'signup'});
  const {account, loading, setAccount} = useAccount();
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setOptions({
      next: safeNext(params.get('next')),
      mode: params.get('mode') === 'login' ? 'login' : 'signup',
    });
  }, []);

  async function logout() {
    setError('');
    try {
      await accountRequest('auth/logout', {});
      setAccount(null);
    } catch (failure) {
      setError(failure.message);
    }
  }

  return <><Header/><main className="frame account-page">
    <section className="panel account-panel">
      <h1>{account ? 'Your account' : 'Continue to TalentFreelancer ATS'}</h1>
      {loading ? <p role="status">Checking your sign-in…</p> : account ? <>
        {account.name && <p>{account.name}</p>}
        <p>Signed in as {account.email}.</p>
        <div className="actions"><a className="button" href={options.next}>Continue</a>
          {account.admin && <a className="button secondary" href="/admin/">Admin Dashboard</a>}
          <button className="secondary" type="button" onClick={logout}>Sign out</button></div>
      </> : <>
        <p>Sign in to edit resume templates and download your files.</p>
        <AccountForm initialMode={options.mode} onSuccess={account => {
          window.location.assign(account.admin && options.next === '/resume-templates/' ? '/admin/' : options.next);
        }}/>
      </>}
      {error && <p className="fail" role="alert">{error}</p>}
    </section>
  </main><Footer/></>;
}

