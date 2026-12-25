import { useState } from 'react'
import { operating } from '../../business/bank.mjs'
import { clientName, statementAccounts } from '../../business/statementAccounts.mjs'
import { desktopHost, postFile } from '../desktopTransfer'
import { money, Icon } from './shared'
import './portfolio.css'

const link = (path:string) => '/bank/'+path+(desktopHost() ? '?embedded=1' : '')

export function BankNav() {
  const portfolio = location.pathname.startsWith('/bank/accounts')
  return <nav className="cb-container cb-nav" aria-label="Business banking">
    <a href={link('transactions')} aria-current={!portfolio && !location.pathname.includes('/stripe') ? 'page' : undefined}>Operating ••{operating.slice(-4)} Activity</a>
    <a href={link('transactions/stripe')} aria-current={location.pathname.includes('/stripe')?'page':undefined}>Clearbend Checking ••4418</a>
    <a href={link('accounts')} aria-current={portfolio ? 'page' : undefined}>Commercial Portfolio &amp; Monthly PDF Statements ({statementAccounts.length} Accounts)</a>
  </nav>
}

function StatementLinks({id}:{id:string}) {
  const name = id+'-2026-11.pdf'
  const href = '/api/bank-statements/'+name
  const host = desktopHost()
  const [error,setError] = useState(false)
  async function open(event:React.MouseEvent, preview:boolean) {
    if (!host) return
    event.preventDefault()
    setError(false)
    try {
      const response = await fetch(href)
      if (!response.ok) throw Error()
      postFile(host,name,await response.blob(),preview)
    } catch { setError(true) }
  }
  return <div className="cb-docs">
    <a href={href} target="_blank" rel="noopener" onClick={e=>open(e,true)}>Preview PDF</a>
    <a className="fin-btn" href={href} download={name} onClick={e=>open(e,false)}><Icon name="download"/>Download PDF Statement</a>
    {error && <span role="alert">Statement unavailable</span>}
  </div>
}

export function Portfolio() {
  const id = location.pathname.split('/')[3]
  const selected = statementAccounts.find(a=>a.id===id)
  const [query,setQuery] = useState('')
  if (id && !selected) return <p role="alert">Account not found. <a href={link('accounts')}>All accounts</a></p>
  const rows = selected ? [selected] : statementAccounts.filter(a=>
    [a.name,a.last4,a.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <main className="cb-container cb-portfolio">
    <section className="cb-account">
      <div className="fin-overline">{clientName}</div>
      <div className="cb-overview"><h1>{selected ? selected.name : 'Commercial portfolio'}</h1>
        <div className="cb-balances"><div>{selected ? 'Closing balance' : statementAccounts.length+' accounts · Total closing balance'}
          <strong>{money(selected?.closing ?? statementAccounts.reduce((sum,a)=>sum+a.closing,0))}</strong></div></div>
      </div>
      <div className="cb-caption">November 30, 2026 <span/> USD <span/> {selected ? '••'+selected.last4 : 'Clearbend Commercial'}</div>
    </section>
    <section className="cb-ledger">
      <div className="cb-heading"><h2>Monthly PDF statements</h2><span>Nov 1 – 30, 2026</span>
        {selected ? <a href={link('accounts')}>All accounts</a> :
          <input type="search" aria-label="Filter accounts" placeholder="Search name or last 4 digits" value={query} onChange={e=>setQuery(e.target.value)}/>}
      </div>
      <div className="fin-scroll"><table aria-label="Commercial bank accounts">
        <thead><tr><th>Account</th><th>Number</th><th className="fin-number">Closing balance</th><th>November statement</th></tr></thead>
        <tbody>{rows.map(a=><tr key={a.id}>
          <td><a href={link('accounts/'+a.id+'/statements')}>{a.name}</a><small>{a.id} · {a.disconnected ? 'Manual import required' : a.status}</small></td>
          <td>••{a.last4}</td><td className="fin-number">{money(a.closing)}</td>
          <td>{a.disconnected ? <StatementLinks id={a.id}/> : <span className="cb-status">Direct feed connected</span>}</td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <p className="fin-caption">No matching accounts.</p>}
    </section>
  </main>
}
