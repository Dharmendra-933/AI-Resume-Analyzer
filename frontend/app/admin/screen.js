'use client';

import {useEffect, useState} from 'react';
import {Footer, Header} from '../product';
import {accountLink, accountRequest, useAccount} from '../account-client';
import {templateById} from '../resume-preview';
import MemberSignups from './members';

const templateName = id => templateById.get(id)?.name || id;

function Breakdown({title, entries, name}) {
  return <section className="panel admin-box"><h2>{title}</h2>
    {entries.length ? <ul>{entries.map(([key, count]) => <li key={key}><span>{name(key)}</span><strong>{count}</strong></li>)}</ul> :
      <p>No activity yet.</p>}
  </section>;
}

export default function AdminScreen() {
  const {account, loading, local_setup: localSetup, setAccount, error: sessionError} = useAccount();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!account?.admin) return;
    let active = true;
    accountRequest('admin/overview').then(result => {
      if (active) setData(result);
    }).catch(failure => {
      if (active) setError(failure.message);
    });
    return () => {active = false;};
  }, [account, refresh]);

  async function setup(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError('');
    try {
      const result = await accountRequest('auth/setup-admin', Object.fromEntries(fields));
      setAccount(result.account);
    } catch (failure) {
      setError(failure.message);
    }
  }

  return <><Header/><main className="frame admin-page">
    <div className="dashboard-top"><div><h1>Admin Dashboard</h1><p>Track account signups and resume template downloads.</p></div>
      {account?.admin && <button type="button" className="secondary" onClick={() => {setError('');setRefresh(refresh + 1);}}>Refresh dashboard</button>}
    </div>
    {loading && <p role="status">Checking administrator access…</p>}
    {sessionError && <p className="fail" role="alert">{sessionError}</p>}
    {!loading && !account && <div className="actions"><a className="button" href={accountLink('/admin/', false)}>Sign in as administrator</a></div>}
    {!loading && !account && localSetup && <section className="panel admin-box admin-setup">
      <h2>First-time local setup</h2>
      <p>Copy the one-time code from <code>backend/instance/local-admin-setup</code> on this computer, then choose your administrator email and password.</p>
      <form onSubmit={setup}>
        <label>Local setup code<input name="code" type="password" autoComplete="off" required maxLength={100}/></label>
        <label>Administrator email<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
        <label>Administrator password<input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required/></label>
        <button type="submit">Create administrator</button>
      </form>
    </section>}
    {account && !account.admin && <p role="alert">Administrator access is required.</p>}
    {error && <p className="fail" role="alert">{error}</p>}
    {account?.admin && !data && !error && <p role="status">Loading dashboard…</p>}
    {account?.admin && data && <div className="admin-stats">{[['Total signups', data.signups], ['Template downloads', data.downloads],
      ['Signups in last 7 days', data.recent_signups], ['Downloads in last 7 days', data.recent_downloads]].map(([label, value]) =>
      <div className="panel admin-box" key={label}><span>{label}</span><strong>{value.toLocaleString()}</strong></div>)}</div>}
    {account?.admin && <MemberSignups refresh={refresh}/>}
    {account?.admin && data && <>
      <div className="split admin-breakdown">
        <Breakdown title="Downloads by format" entries={data.by_format.map(item => [item.format, item.count])} name={format => format.toUpperCase()}/>
        <Breakdown title="Downloads by template and color" entries={data.by_template.map(item => [item.template, item.count])} name={templateName}/>
      </div>
      <section className="panel admin-box"><h2>Recent downloads</h2>
        {data.activity.length ? <ul>{data.activity.map((item, index) => <li key={index}>
          <span>{templateName(item.template)} · {item.format.toUpperCase()}</span>
          <time dateTime={new Date(item.downloaded_at * 1000).toISOString()}>{new Date(item.downloaded_at * 1000).toLocaleString()}</time>
        </li>)}</ul> : <p>No downloads yet.</p>}
      </section>
    </>}
  </main><Footer/></>;
}
