import { useState, type FormEvent } from 'react'
import type { AppProps, Invoice, LineItem } from '../types'
import { link } from '../common'
import { asOf, cents, dateText, money, NoResults, Panel, Period, Source, start } from './common'
import { outstanding, type Register } from './posting'

function status(row:Invoice) {
  if (outstanding(row)===0) return row.credited ? 'Closed' : 'Paid'
  if (row.due<asOf) return 'Overdue'
  return row.paid || row.credited ? 'Partial' : 'Open'
}

function Items({lines}:{lines:LineItem[]}) {
  return <div className="qba-scroll"><table aria-label="Line items">
    <thead><tr><th>Description</th><th>Qty</th><th className="qba-number">Rate</th><th className="qba-number">Amount</th></tr></thead>
    <tbody>{lines.map((l,i)=><tr key={i}><td className="qba-wrap">{l.description}</td>
      <td>{l.qty}</td><td className="qba-number">{money(l.rate)}</td><td className="qba-number">{money(l.qty*l.rate)}</td></tr>)}</tbody>
  </table></div>
}

type DialogProps={ctx:AppProps,register:Register,close:()=>void,done:(text:string)=>void}
const emptyLine=()=>({description:'',qty:'1',rate:''})
function NewDocument({ctx,register,close,done}:DialogProps) {
  const {books,save}=ctx
  const bill=register==='bills'
  const noun=bill?'bill':'invoice'
  const [rows,setRows]=useState([emptyLine()])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [fileId,setFileId]=useState('')
  const source=books.files.find(f=>f.id===fileId)
  const candidates=books.files.filter(f=>f.kind===noun && !books[register].some(row=>row.documentId===f.id))
  function selectSource(id:string) {
    setFileId(id)
    const file=books.files.find(f=>f.id===id)
    const items=file?.lines?.length ? file.lines : file ? [{description:file.memo,qty:1,rate:file.amount}] : []
    setRows(items.length ? items.map(l=>({description:l.description,qty:String(l.qty),rate:(l.rate/100).toFixed(2)})) : [emptyLine()])
  }
  function change(index:number,field:keyof ReturnType<typeof emptyLine>,value:string) {
    setRows(rows.map((r,i)=>i===index ? {...r,[field]:value} : r))
  }
  const lines=rows.map(r=>({description:r.description.trim(),qty:Number(r.qty),rate:cents(r.rate)}))
  const total=lines.reduce((n,l)=>n+l.qty*l.rate,0)
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields=new FormData(event.currentTarget)
    const get=(name:string)=>String(fields.get(name) ?? '').trim()
    const input:Invoice={id:'',date:get('date'),due:get('due'),ref:get('ref'),party:get('party'),memo:get('memo'),
      total,paid:0,credited:0,lines,documentId:fileId || undefined}
    setBusy(true)
    try {
      await save({kind:'create',register,input})
      done((bill?'Bill ':'Invoice ')+input.ref+' saved.')
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return <Panel title={'New '+noun} close={close} busy={busy}><form onSubmit={submit}>
    <label>Source document<select value={fileId} onChange={e=>selectSource(e.target.value)}>
      <option value="">Manual entry</option>
      {candidates.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
    </select></label>
    {source && <Source ctx={ctx} id={source.id}/>}
    <div key={fileId} className="qba-fields">
      <label>{bill?'Vendor':'Customer'}<input name="party" required maxLength={140} defaultValue={source?.party} list="qba-parties"/></label>
      <datalist id="qba-parties">{[...new Set(books[register].map(r=>r.party))].map(p=><option value={p} key={p}/>)}</datalist>
      <label>{bill?'Bill no.':'Invoice no.'}<input name="ref" required maxLength={90} defaultValue={source?.ref}/></label>
      <label>Issue date<input type="date" name="date" required min={start} max={asOf} defaultValue={source?.date ?? asOf}/></label>
      <label>Due date<input type="date" name="due" min={start} required defaultValue={source?.due ?? '2026-12-30'}/></label>
      <label className="qba-wide">Memo<input name="memo" maxLength={500} defaultValue={source?.memo}/></label>
    </div>
    {rows.map((r,i)=><div className="qba-row" key={i}>
      <label>Description<input value={r.description} required maxLength={220} onChange={e=>change(i,'description',e.target.value)}/></label>
      <label>Qty<input value={r.qty} type="number" min="1" max="999999" step="1" required onChange={e=>change(i,'qty',e.target.value)}/></label>
      <label>Rate (USD)<input value={r.rate} required inputMode="decimal" onChange={e=>change(i,'rate',e.target.value)}/></label>
      <button className="qba-close" disabled={rows.length<2} aria-label={'Remove line '+(i+1)} type="button" onClick={()=>setRows(rows.filter((_,n)=>n!==i))}>×</button>
    </div>)}
    <button type="button" className="qba-link" onClick={()=>setRows([...rows,emptyLine()])}>+ Add line</button>
    <h3>Total {money(total)}</h3>
    <small>Debit {bill?'Operating Expenses':'Accounts Receivable'} · Credit {bill?'Accounts Payable':'Sales'}</small>
    {error && <p role="alert" className="qba-alert">{error}</p>}
    <footer><button type="button" disabled={busy} onClick={close}>Cancel</button>
      <button disabled={busy} className="qba-primary">Save {noun}</button></footer>
  </form></Panel>
}

export function AmountEdit({ctx,kind,id,amount,done}:{ctx:AppProps,kind:'bill'|'deposit',id:string,amount:number,done:(message:string)=>void}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  if (ctx.readOnly) return null
  return <form className="qba-fields" onSubmit={async event=>{
    event.preventDefault()
    const value=cents(String(new FormData(event.currentTarget).get('total')))
    setBusy(true)
    try {
      await ctx.save({kind:'amount',type:kind,id,amount:value})
      done('Saved '+money(value)+'.')
    } catch (err) { setError((err as Error).message) }
    finally { setBusy(false) }
  }}>
    <label>{kind==='bill'?'Bill total':'Deposit amount'} (USD)<input required name="total" inputMode="decimal" defaultValue={(amount/100).toFixed(2)}/></label>
    <button className="qba-primary" disabled={busy}>Save amount</button>
    {error && <p role="alert">{error}</p>}
  </form>
}

function Detail({ctx,row,register,close,done}:DialogProps & {row:Invoice}) {
  const {client,books,save}=ctx
  const [payment,setPayment]=useState<Invoice>()
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const bill=register==='bills'
  const related=books.journal.filter(j=>j.transactionId ? j.transactionId===row.id : j.ref===row.ref && (
    row.documentId ? j.documentId===row.documentId || books.files.some(f=>f.id===j.documentId && f.kind==='credit' && f.party===row.party)
      : !j.documentId && j.memo.endsWith(' · '+row.party)
  ))
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!payment) return
    const form=new FormData(e.currentTarget)
    const date=String(form.get('date'))
    const amount=cents(String(form.get('amount')))
    setBusy(true)
    try {
      await save({kind:'payment',register,original:payment,date,amount})
      done('Recorded '+money(amount)+' for '+row.ref+'.')
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return <Panel title={(bill?'Bill ':'Invoice ')+row.ref} close={close} busy={busy}>
    <h2>{row.party}</h2>
    <dl className="qba-details">
      <dt>Issued</dt><dd>{dateText(row.date)} · Due {dateText(row.due)}</dd>
      <dt>Total</dt><dd>{money(row.total)}</dd>
      <dt>Payments</dt><dd>{money(row.paid)}</dd>
      <dt>Credits</dt><dd>{money(row.credited)}</dd>
      <dt>Balance due</dt><dd><strong>{money(outstanding(row))}</strong></dd>
    </dl>
    {payment ? <form onSubmit={submit}>
      <h3>{bill?'Record bill payment':'Receive payment'}</h3>
      <div className="qba-fields">
        <label>Payment date<input name="date" type="date" min={payment.date} max={asOf} required defaultValue={asOf}/></label>
        <label>Amount (USD)<input name="amount" inputMode="decimal" required defaultValue={(outstanding(payment)/100).toFixed(2)}/></label>
      </div>
      <p>Checking •• {client.checking} · {bill?'Debit Accounts Payable and credit Checking.':'Debit Checking and credit Accounts Receivable.'}</p>
      <p className="qba-muted">Record a payment already made. This updates the books only. No funds will move.</p>
      {error && <p className="qba-alert" role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={busy} onClick={()=>{setPayment(undefined);setError('')}}>Cancel</button>
        <button disabled={busy} className="qba-primary">Save payment</button>
      </footer>
    </form> : <>
      {bill && !row.paid && !row.credited && <AmountEdit ctx={ctx} kind="bill" id={row.id} amount={row.total} done={done}/>}
      <Items lines={row.lines}/>
      <p>{row.memo}</p>
      <h3>Source document</h3>
      <Source ctx={ctx} id={row.documentId}/>
      <h3>Related entries</h3>
      {related.map(j=><p key={j.id}><a href={link(client.id,'books','journal',j.id)}>{j.id}</a> · {dateText(j.date)} · {j.memo}</p>)}
      <footer><button onClick={close}>Close details</button>
        {!ctx.readOnly && outstanding(row)>0 && <button className="qba-primary" onClick={()=>setPayment(row)}>{bill?'Record payment':'Receive payment'}</button>}
      </footer>
    </>}
  </Panel>
}

export default function Documents({ctx,register,notify}:{ctx:AppProps,register:Register,notify:(text:string)=>void}) {
  const bill=register==='bills'
  const title=bill?'Bills':'Invoices'
  const [month,setMonth]=useState('')
  const [search,setSearch]=useState('')
  const [filter,setFilter]=useState('')
  const [creating,setCreating]=useState(false)
  const selected=ctx.books[register].find(r=>r.id===ctx.id)
  const rows=ctx.books[register].filter(row=>{
    if (!row.date.startsWith(month) || ![row.ref,row.party,row.memo].join(' ').toLowerCase().includes(search.trim().toLowerCase())) return false
    if (filter==='Open') return outstanding(row)>0
    if (filter==='Partial') return row.paid>0 && outstanding(row)>0
    return !filter || status(row)===filter
  }).sort((a,b)=>b.date.localeCompare(a.date))
  const due=rows.reduce((n,r)=>n+outstanding(r),0)
  const close=()=>{setCreating(false);if (ctx.id) location.hash=link(ctx.client.id,'books',register)}
  function done(message:string) {close();notify(message)}
  const dialog={ctx,register,close,done}
  return <>
    <div className="qba-heading"><h1>{title}</h1>{!ctx.readOnly && <button className="qba-primary" onClick={()=>setCreating(true)}>{bill?'New bill':'New invoice'}</button>}</div>
    <section className="qba-card">
      <div className="qba-summary">
        <div>{title}<strong>{rows.length}</strong></div>
        <div>Open balance<strong>{money(due)}</strong></div>
        <div>Overdue<strong>{money(rows.reduce((n,r)=>n+(r.due<asOf ? outstanding(r) : 0),0))}</strong></div>
        <small>Balances as of {dateText(asOf)}</small>
      </div>
      <div className="qba-toolbar">
        <label className="qba-grow">Search<input type="search" placeholder="Name, reference or memo" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <Period month={month} setMonth={setMonth}/>
        <label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}>
          {['','Open','Overdue','Partial','Paid','Closed'].map(s=><option key={s} value={s}>{s || 'All statuses'}</option>)}
        </select></label>
        <button onClick={()=>{setSearch('');setFilter('');setMonth('')}}>Clear</button>
      </div>
      <div className="qba-scroll">
        <table aria-label={title}><thead><tr><th>Issue date</th><th>Ref no.</th><th>{bill?'Vendor':'Customer'}</th><th>Due date</th><th>Status</th><th className="qba-number">Total</th><th className="qba-number">Balance</th></tr></thead>
          <tbody>{rows.map(row=><tr key={row.id}><td>{dateText(row.date)}</td>
            <td><a href={link(ctx.client.id,'books',register,row.id)}>{row.ref}</a></td><td>{row.party}</td><td>{dateText(row.due)}</td>
            <td><span className={'qba-badge '+(status(row)==='Overdue'?'qba-warn':!outstanding(row)?'qba-good':'')}>{status(row)}</span></td>
            <td className="qba-number">{money(row.total)}</td><td className="qba-number">{money(outstanding(row))}</td></tr>)}</tbody>
        </table>
      </div>
      {!rows.length && <NoResults/>}
    </section>
    {creating ? <NewDocument {...dialog}/> : selected && <Detail key={selected.id} {...dialog} row={selected}/>}
  </>
}
