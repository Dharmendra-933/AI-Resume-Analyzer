'use client';

import {useEffect, useState} from 'react';
import {accountRequest} from '../account-client';

export default function MemberSignups({refresh}) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({page: 1, query: ''});
  const [response, setResponse] = useState(null);
  const {page, query} = filters;
  const request = 'admin/members?' + new URLSearchParams({page, q: query});
  const requestKey = request + '#' + refresh;
  const current = response?.key === requestKey ? response : null;

  useEffect(() => {
    let active = true;
    accountRequest(request).then(result => {
      if (active) setResponse({key: requestKey, result});
    }).catch(failure => {
      if (active) setResponse({key: requestKey, error: failure.message});
    });
    return () => {active = false;};
  }, [request, requestKey]);

  const result = current?.result;
  const pageCount = result ? Math.max(1, Math.ceil(result.total / result.page_size)) : 1;

  return <section className="panel admin-box member-signups" aria-labelledby="member-signups-title">
    <div className="member-signups-heading">
      <div><h2 id="member-signups-title">Member signups</h2><p>See who created an account and when they signed up.</p></div>
      <form role="search" onSubmit={event => {
        event.preventDefault();
        setFilters({page: 1, query: search.trim()});
      }}>
        <label htmlFor="member-search">Search by name or email</label>
        <div className="member-search"><input id="member-search" type="search" value={search} maxLength={254}
          onChange={event => setSearch(event.target.value)}/><button className="secondary" type="submit">Search</button></div>
      </form>
    </div>
    {!current && <p role="status">Loading signups…</p>}
    {current?.error && <p className="fail" role="alert">{current.error}</p>}
    {result && <>
      {result.members.length ? <div className="member-table-wrap"><table className="member-table">
        <thead><tr><th scope="col">Name</th><th scope="col">Email address</th><th scope="col">Signed up</th></tr></thead>
        <tbody>{result.members.map(member => {
          const created = new Date(member.created_at * 1000);
          return <tr key={member.id}>
            <td>{member.name || 'Name not provided'}</td>
            <td>{member.email}</td>
            <td><time dateTime={created.toISOString()}>{created.toLocaleString()}</time></td>
          </tr>;
        })}</tbody>
      </table></div> : <p>{query ? 'No signups match your search.' : 'No signups yet.'}</p>}
      {pageCount > 1 && <nav aria-label="Signup pages" className="member-pagination">
        <button className="secondary" type="button" disabled={page <= 1}
          onClick={() => setFilters(current => ({...current, page: current.page - 1}))}>Previous</button>
        <span>Page {result.page} of {pageCount}</span>
        <button className="secondary" type="button" disabled={page >= pageCount}
          onClick={() => setFilters(current => ({...current, page: current.page + 1}))}>Next</button>
      </nav>}
    </>}
  </section>;
}
