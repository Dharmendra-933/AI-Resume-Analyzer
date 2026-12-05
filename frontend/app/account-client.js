'use client';

import {createContext, useContext, useEffect, useState} from 'react';

export const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export async function accountRequest(path, data) {
  const response = await fetch(apiBase + '/api/' + path, {
    credentials: 'include',
    signal: AbortSignal.timeout(15000),
    ...(data === undefined ? {} : {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(data),
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'The account service is unavailable.');
  return body;
}

export function safeNext(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') &&
    !/[\\\u0000-\u001f]/.test(path) ? path : '/resume-templates/';
}

export function accountLink(next, signup = true) {
  return '/account/?' + new URLSearchParams({next: safeNext(next), mode: signup ? 'signup' : 'login'});
}

const AccountContext = createContext(null);

export function AccountProvider({children}) {
  const [state, setState] = useState({loading: true, account: null, error: ''});
  useEffect(() => {
    let active = true;
    accountRequest('auth/session').then(data => {
      if (active) setState({...data, loading: false, error: ''});
    }).catch(() => {
      if (active) setState({account: null, loading: false, error: 'Could not connect to the account service.'});
    });
    return () => {active = false;};
  }, []);

  function setAccount(account) {
    setState(current => ({...current, account, error: '', loading: false}));
  }

  return <AccountContext.Provider value={{...state, setAccount}}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  return useContext(AccountContext);
}

