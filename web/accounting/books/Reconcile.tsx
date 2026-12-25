import {useState} from 'react'
import {link} from '../common'
import type {AppProps, Account} from '../types'
import {dateText,money,NoResults,Period,Source} from './common'

type Props={ctx:AppProps,notify:(message:string)=>void}

export default function Reconcile({ctx,notify}:Props) {
  const [account,setAccount]=useState<Account>('checking')
  const [month,setMonth]=useState('2026-11')
  return <>
    <h1>Reconcile</h1>
    <section className="qba-card">
      <div className="qba-toolbar">
        <label>Account<select value={account} onChange={e=>setAccount(e.target.value as Account)}>
          <option value="checking">Checking •• {ctx.client.checking}</option>
          <option value="card">Credit Card •• {ctx.client.card}</option>
        </select></label>
        <Period month={month} setMonth={setMonth} required/>
        <a href={link(ctx.client.id,'bank',account)}>View bank activity</a>
      </div>
      <Statement key={account+month} account={account} month={month} ctx={ctx} notify={notify}/>
    </section>
  </>
}

function Statement({ctx,notify,account,month}:Props & {account:Account,month:string}) {
  const {books,client,save}=ctx
  const card=account==='card'
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [search,setSearch]=useState('')
  // Track only the current user's edits. Saving one statement preserves all other months.
  const [edits,setEdits]=useState<Record<string,boolean>>({})
  const statement=books.files.find(f=>f.kind==='statement' && f.account===account && f.start?.startsWith(month))
  if (!statement || statement.opening===undefined || statement.closing===undefined) return <NoResults text="No statement for this period."/>
  const rows=books.journal.filter(j=>j.date.startsWith(month) && !j.lines.some(l=>l.account==='Opening Balance Equity'))
    .flatMap(j=>j.lines.filter(l=>l.account===(card?'Credit Card':'Checking')).map(l=>({j,delta:l.debit-l.credit})))
    .sort((a,b)=>a.j.date.localeCompare(b.j.date))
  const cleared=new Set(books.cleared)
  const marked=(id:string)=>edits[id] ?? cleared.has(id)
  const selected=rows.filter(({j})=>marked(j.id))
  const changed=rows.filter(({j})=>marked(j.id)!==cleared.has(j.id))
  const subtotal=statement.opening+selected.reduce((n,r)=>n+r.delta,0)
  const visible=rows.filter(({j})=>[j.id,j.memo,j.ref].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  const show=(signed:number)=>money(card ? -signed : signed)
  function mark(ids:string[],value:boolean) {
    setEdits(prev=>({...prev,...Object.fromEntries(ids.map(id=>[id,value]))}))
  }
  async function commit() {
    setBusy(true)
    setError('')
    try {
      await save({kind:'clear',changes:changed.map(({j})=>[j.id,marked(j.id)])})
      setEdits({})
      notify('Saved clearing status for '+statement!.name+'.')
    } catch (e) {setError((e as Error).message)}
    finally {setBusy(false)}
  }
  return <>
    <div className="qba-toolbar"><Source ctx={ctx} id={statement.id}/></div>
    <div className="qba-summary">
      <div>Statement opening<strong>{show(statement.opening)}</strong></div>
      <div>Statement ending<strong>{show(statement.closing)}</strong></div>
      <div>Cleared balance<strong>{show(subtotal)}</strong></div>
      <div>Difference<strong>{show(statement.closing-subtotal)}</strong></div>
      <small>Ending less cleared. {card?'Positive amounts increase the card balance.':'Positive amounts increase checking.'}</small>
    </div>
    <div className="qba-toolbar">
      <label className="qba-grow">Search entries<input type="search" placeholder="Reference, entry or memo" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <button disabled={ctx.readOnly || busy || !visible.length} onClick={()=>mark(visible.map(r=>r.j.id),true)}>Select visible</button>
      <button disabled={ctx.readOnly || busy || !visible.length} onClick={()=>mark(visible.map(r=>r.j.id),false)}>Uncheck visible</button>
    </div>
    <div className="qba-toolbar">
      <span className="qba-grow">{selected.length} of {rows.length} selected · {changed.length ? changed.length+' unsaved changes' : 'Saved'}</span>
      <button disabled={ctx.readOnly || busy || !changed.length} onClick={()=>setEdits({})}>Undo changes</button>
      <button className="qba-primary" disabled={ctx.readOnly || busy || !changed.length} onClick={commit}>Save progress</button>
    </div>
    {error && <p className="qba-alert" role="alert">{error}</p>}
    <div className="qba-scroll"><table aria-label="Statement reconciliation">
      <thead><tr><th>Cleared</th><th>Date</th><th>Entry</th><th>Ref no.</th><th>Memo</th><th className="qba-number">Amount</th></tr></thead>
      <tbody>{visible.map(({j,delta})=><tr key={j.id}>
        <td><input type="checkbox" aria-label={'Clear '+j.id+' '+j.ref} disabled={ctx.readOnly || busy} checked={marked(j.id)} onChange={e=>mark([j.id],e.target.checked)}/></td>
        <td>{dateText(j.date)}</td><td><a href={link(client.id,'books','journal',j.id)}>{j.id}</a></td>
        <td>{j.ref}</td><td className="qba-wrap">{j.memo}</td><td className="qba-number">{show(delta)}</td>
      </tr>)}</tbody>
    </table></div>
    {!visible.length && <NoResults/>}
  </>
}
