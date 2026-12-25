import { useState } from 'react'
import { Empty, Icon, Sheet } from '../../finance/shared'
import { link, money } from '../common'
import type { AppProps, Account } from '../types'
import { AS_OF } from '../types'
import { CSV, day, months, monthName } from './Common'
import { DocumentButton } from './Documents'

const names = {checking:'Business Checking', card:'Business Credit Card'}
const accounts:Account[] = ['checking','card']

export default function Bank({client,books,section,id}:AppProps) {
  const [search,setSearch] = useState('')
  const [period,setPeriod] = useState('')
  const [sign,setSign] = useState('')
  const [ascending,setAscending] = useState(false)
  const selected = books.movements.find(m => m.id === id)
  const account:Account = selected?.account ?? (section === 'card' ? 'card' : 'checking')
  const card = account === 'card'
  const all = books.movements.filter(m => m.account === account)
    .sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const balance = {...books.opening}
  const running = new Map<string,number>()
  for (const row of all) {
    balance[account] += row.amount
    running.set(row.id,balance[account])
  }
  const projected = (amount:number) => card ? -amount : amount
  const query = search.trim().toLowerCase()
  const rows = all.filter(row => row.date.startsWith(period)
    && (!sign || (sign === 'credit' ? row.amount > 0 : row.amount < 0))
    && [row.ref,row.id,row.party,row.memo,row.date,money(projected(row.amount)),(projected(row.amount)/100).toFixed(2)].some(v => v.toLowerCase().includes(query)))
  if (!ascending) rows.reverse()
  const statements = books.files.filter(f => f.kind === 'statement' && f.account === account)
  const clear = () => {setSearch(''); setPeriod(''); setSign('')}
  const close = () => { location.hash = link(client.id,'bank',account) }
  const statement = statements.find(f => f.start && selected?.date && selected.date >= f.start && selected.date <= (f.end || f.date))
  const balanceLabel = card ? 'Balance owed' : 'Posted balance'
  return <div className="fin-site fin-bank oak-bank">
    <header className="cb-banner">
      <div className="cb-container">
        <div className="cb-brand"><svg viewBox="0 0 44 44" width="34" aria-hidden="true"><path d="M2 30 21 4h12L14 30z" fill="#7ae0ff"/><path d="m11 39 19-26h12L23 39z" fill="white"/></svg>Clearbend Bank</div>
        <span>Business Banking</span>
      </div>
    </header>
    <main className="cb-container">
      <nav aria-label="Accounts">
        {accounts.map(a => <a key={a} href={link(client.id,'bank',a)} aria-current={account === a ? 'page' : undefined} onClick={clear}>
          {names[a]} ···· {client[a]}
        </a>)}
      </nav>
      <section className="cb-account">
        <div className="cb-overview">
          <div>
            <div className="fin-overline">{client.name} · Oakridge Accounting</div>
            <h1>{names[account]} ···· {client[account]}</h1>
            <div className="cb-caption">USD <span/> As of {day(AS_OF)}</div>
          </div>
          <div className="cb-balances"><div>{balanceLabel}<strong>{money(projected(balance[account]))}</strong></div></div>
        </div>
        <div className="oak-statements">Statements
          {statements.slice().sort((a,b) => b.date.localeCompare(a.date)).map(file =>
            <DocumentButton key={file.id} client={client} books={books} file={file} label={monthName(file.start?.slice(0,7) ?? file.date.slice(0,7))} download/>)}
        </div>
      </section>
      <section className="cb-ledger">
        <div className="cb-heading">
          <h2>Transactions</h2><span>{rows.length} results</span>
          <CSV name={'Clearbend-' + client[account] + '-' + (period || 'activity')}
            headers={['Date','Transaction ID','Payee','Description','Reference','Amount (USD)',balanceLabel + ' (USD)']}
            rows={rows.map(r=>[r.date,r.id,r.party,r.memo,r.ref,projected(r.amount),projected(running.get(r.id)!)])}/>
        </div>
        <div className="fin-filters">
          <div className="fin-query"><label className="fin-search"><Icon name="search"/>
            <input aria-label="Search transactions" type="search" placeholder="Payee, description, reference or amount" value={search} onChange={e=>setSearch(e.target.value)}/>
          </label></div>
          <label>Month<select value={period} onChange={e=>setPeriod(e.target.value)}>
            <option value="">All months</option>{months.map(p=><option key={p} value={p}>{monthName(p)}</option>)}
          </select></label>
          <label>Type<select value={sign} onChange={e=>setSign(e.target.value)}>
            <option value="">All transactions</option><option value="credit">{card ? 'Payments & credits' : 'Deposits'}</option>
            <option value="debit">{card ? 'Charges' : 'Withdrawals'}</option>
          </select></label>
          <button className="fin-link" onClick={clear}>Clear filters</button>
        </div>
        <div className="fin-scroll">
          <table aria-label="Account transactions">
            <thead><tr>
              <th aria-sort={ascending?'ascending':'descending'}><button className="fin-sort" onClick={()=>setAscending(!ascending)}>Date {ascending?'↑':'↓'}</button></th>
              <th>Payee / Description</th><th>Reference</th><th className="fin-number">Amount</th><th className="fin-number">{balanceLabel}</th><th aria-label="Details"/>
            </tr></thead>
            <tbody>{rows.map(row => <tr key={row.id} onClick={() => { location.hash = link(client.id,'bank',account,row.id) }}>
              <td>{day(row.date)}</td>
              <td><button className="fin-link">{row.party}</button><div>{row.memo}</div></td>
              <td>{row.ref}</td>
              <td className={'fin-number'+(row.amount>0?' cb-credit':'')}>{money(projected(row.amount))}</td>
              <td className="fin-number cb-running">{money(projected(running.get(row.id)!))}</td><td><Icon name="arrow"/></td>
            </tr>)}</tbody>
          </table>
        </div>
        {!rows.length && <Empty noun="transactions" clear={clear}/>}
      </section>
    </main>
    {selected && <Sheet title="Transaction details" close={close}>
      <div className="fin-overline">{selected.party}</div>
      <div className="fin-sum">{money(projected(selected.amount))}</div>
      <p>{selected.memo}</p>
      <dl>
        <dt>Type</dt><dd>{card ? (selected.amount > 0 ? 'Payment or credit' : 'Charge') : (selected.amount > 0 ? 'Deposit' : 'Withdrawal')}</dd>
        <dt>Posted on</dt><dd>{day(selected.date)}</dd>
        <dt>Reference</dt><dd>{selected.ref}</dd>
        <dt>Transaction ID</dt><dd>{selected.id}</dd>
        <dt>Account</dt><dd>{names[account]} ···· {client[account]}</dd>
        <dt>{balanceLabel}</dt><dd>{money(projected(running.get(selected.id)!))}</dd>
      </dl>
      {statement && <DocumentButton file={statement} client={client} books={books} label="Open monthly statement"/>}
    </Sheet>}
  </div>
}
