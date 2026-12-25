import {useState,type FormEvent} from 'react'
import {link} from '../common'
import type {AppProps,Journal} from '../types'
import {asOf,start,cents,dateText,money,NoResults,Panel,Period,Source} from './common'
import {adjustmentAccounts} from './posting'

function NewJournal({ctx,close,done}:{ctx:AppProps,close:()=>void,done:(ref:string)=>void}) {
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [value,setValue]=useState('')
  const amount=cents(value)
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields=new FormData(event.currentTarget)
    const field=(key:string)=>String(fields.get(key) ?? '').trim()
    setBusy(true)
    try {
      await ctx.save({kind:'journal',date:field('date'),ref:field('ref'),memo:field('memo'),debit:field('debit'),credit:field('credit'),amount})
      done(field('ref'))
    } catch(err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return <Panel title="New journal entry" close={close} busy={busy}>
    <form onSubmit={submit}>
      <div className="qba-fields">
        <label>Date<input name="date" type="date" min={start} max={asOf} defaultValue={asOf} required/></label>
        <label>Reference<input name="ref" maxLength={90} required/></label>
        {['Debit','Credit'].map(side=><label key={side}>{side} account
          <select name={side.toLowerCase()} required defaultValue="">
            <option value="">Choose an account</option>
            {adjustmentAccounts.map(name=><option key={name}>{name}</option>)}
          </select>
        </label>)}
        <label className="qba-wide">Amount (USD)<input inputMode="decimal" value={value} onChange={e=>setValue(e.target.value)} required/></label>
        <label className="qba-wide">Memo<input name="memo" maxLength={500} required/></label>
      </div>
      <p>Debit {money(amount)} · Credit {money(amount)}</p>
      <small>This entry updates the books only. It does not change bank records or move funds.</small>
      {error && <p role="alert" className="qba-alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button disabled={busy} className="qba-primary">Save entry</button></footer>
    </form>
  </Panel>
}

export function EntryLines({entry}:{entry:Journal}) {
  return <div className="qba-scroll">
    <table aria-label="Journal lines">
      <thead><tr><th>Account</th><th className="qba-number">Debit</th><th className="qba-number">Credit</th></tr></thead>
      <tbody>{entry.lines.map((l,i)=><tr key={i}><td>{l.account}</td>
        <td className="qba-number">{l.debit ? money(l.debit) : '—'}</td><td className="qba-number">{l.credit ? money(l.credit) : '—'}</td></tr>)}</tbody>
    </table>
  </div>
}

export default function GeneralJournal({ctx,notify}:{ctx:AppProps,notify:(message:string)=>void}) {
  const {client,books,id}=ctx
  const [month,setMonth]=useState('')
  const [query,setQuery]=useState('')
  const [account,setAccount]=useState('')
  const [creating,setCreating]=useState(false)
  const accounts=[...new Set(books.journal.flatMap(j=>j.lines.map(l=>l.account)))].sort()
  const entries=books.journal.filter(j=>j.date.startsWith(month) && (!account || j.lines.some(l=>l.account===account)) &&
    [j.ref,j.memo,j.id,...j.lines.map(l=>l.account)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>b.date.localeCompare(a.date))
  const lines=entries.flatMap(j=>j.lines.filter(l=>!account || l.account===account))
  const selected=books.journal.find(j=>j.id===id)
  return <>
    <div className="qba-heading"><h1>Journal</h1>{!ctx.readOnly && <button className="qba-primary" onClick={()=>setCreating(true)}>New journal entry</button>}</div>
    <section className="qba-card">
      <div className="qba-toolbar">
        <label className="qba-grow">Search<input type="search" placeholder="Entry, reference or memo" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <Period month={month} setMonth={setMonth}/>
        <label>Account<select value={account} onChange={e=>setAccount(e.target.value)}>
          <option value="">All accounts</option>{accounts.map(name=><option key={name}>{name}</option>)}
        </select></label>
        <button onClick={()=>{setQuery('');setAccount('');setMonth('')}}>Clear</button>
      </div>
      <div className="qba-summary">
        <div>Entries<strong>{entries.length}</strong></div>
        <div>Debits<strong>{money(lines.reduce((n,l)=>n+l.debit,0))}</strong></div>
        <div>Credits<strong>{money(lines.reduce((n,l)=>n+l.credit,0))}</strong></div>
      </div>
      <div className="qba-scroll"><table aria-label="Journal">
        <thead><tr><th>Date</th><th>Entry</th><th>Ref no.</th><th>Memo</th><th>Account</th><th className="qba-number">Debit</th><th className="qba-number">Credit</th></tr></thead>
        {entries.map(j=><tbody key={j.id}>{j.lines.filter(l=>!account || l.account===account).map((l,i)=><tr key={i}>
          <td>{!i && dateText(j.date)}</td><td>{!i && <a href={link(client.id,'books','journal',j.id)}>{j.id}</a>}</td>
          <td>{!i && j.ref}</td><td className="qba-wrap">{!i && j.memo}</td>
          <td>{l.account}</td><td className="qba-number">{l.debit ? money(l.debit) : '—'}</td>
          <td className="qba-number">{l.credit ? money(l.credit) : '—'}</td>
        </tr>)}</tbody>)}
      </table></div>
      {!entries.length && <NoResults/>}
    </section>
    {creating && <NewJournal ctx={ctx} close={()=>setCreating(false)} done={ref=>{
      setQuery(ref);setAccount('');setMonth('');setCreating(false);notify('Journal entry '+ref+' saved.')
    }}/>}
    {selected && <Panel title={'Journal entry '+selected.id} close={()=>location.hash=link(client.id,'books','journal')}>
      <p>{dateText(selected.date)} · {selected.ref}</p>
      <p>{selected.memo}</p>
      <EntryLines entry={selected}/>
      <h3>Source document</h3>
      <Source ctx={ctx} id={selected.documentId}/>
    </Panel>}
  </>
}
