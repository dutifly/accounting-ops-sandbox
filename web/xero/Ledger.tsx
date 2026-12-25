import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { StatementBatch, StatementLine } from '../../contract'
import { day, money } from '../finance/shared'
import { accountPath, readOnly, setXeroHash, xeroHash, xeroQuery, type Context } from './common'
import './ledger.css'

const decimal = new Intl.NumberFormat('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })
function amount(cents:number) {
  const value = decimal.format(Math.abs(cents)/100)
  return cents < 0 ? '('+value+')' : value
}

const initial = { text:'', min:'', max:'', from:'', to:'', status:'', exactDate:false, exactAmount:false }
type Filters = typeof initial
// A document payment posts to the books before any bank line is matched.
const reconciled = (line:StatementLine) => !!line.coding && line.source!=='Payment'
function matches(line:StatementLine, filters:Filters) {
  const {text,min,max,from,to,status,exactDate,exactAmount} = filters
  const cents = Math.abs(line.amount)
  const fields = [line.reference,line.description,line.payee,line.coding?.who,line.coding?.what,line.coding?.why]
  return fields.join(' ').toLowerCase().includes(text.toLowerCase().trim())
    && (!min || cents >= Math.round(Number(min)*100))
    && (!(exactAmount ? min : max) || cents <= Math.round(Number(exactAmount ? min : max)*100))
    && (!from || line.date >= from)
    && (!(exactDate ? from : to) || line.date <= (exactDate ? from : to))
    && (!status || (status==='Reconciled')===reconciled(line))
}

function Search({filters,apply,close}:{filters:Filters,apply:(filters:Filters)=>void,close:()=>void}) {
  const [q,set] = useState(filters)
  return <form className="xl-search" onSubmit={event=>{event.preventDefault(); apply(q); close()}}>
    <label>Description, contact or reference<input type="search" autoFocus value={q.text} onChange={e=>set({...q,text:e.target.value})}/></label>
    <label>{q.exactAmount ? 'Amount' : 'Minimum Amount'}<input type="number" min="0" step="0.01" required={q.exactAmount} value={q.min} onChange={e=>set({...q,min:e.target.value})}/></label>
    <label>Maximum Amount<input type="number" min={q.min || '0'} step="0.01" disabled={q.exactAmount} value={q.exactAmount ? q.min : q.max} onChange={e=>set({...q,max:e.target.value})}/></label>
    <label className="xl-exact"><input type="checkbox" checked={q.exactAmount} onChange={e=>set({...q,exactAmount:e.target.checked})}/>Exact Amount</label>
    <label>Status<select value={q.status} onChange={e=>set({...q,status:e.target.value})}><option value="">All</option><option>Reconciled</option><option>Unreconciled</option></select></label>
    <label>{q.exactDate ? 'Date' : 'Start Date'}<input type="date" required={q.exactDate} value={q.from} onChange={e=>set({...q,from:e.target.value})}/></label>
    <label>End Date<input type="date" min={q.from} disabled={q.exactDate} value={q.exactDate ? q.from : q.to} onChange={e=>set({...q,to:e.target.value})}/></label>
    <label className="xl-exact"><input type="checkbox" checked={q.exactDate} onChange={e=>set({...q,exactDate:e.target.checked})}/>Exact Date</label>
    <div className="xl-buttons">
      <button className="xl-btn xl-submit">Search</button>
      <button type="button" onClick={()=>{set(initial); apply(initial)}}>Clear</button>
      <button type="button" onClick={close}>Cancel</button>
    </div>
  </form>
}

function Popup({title,close,children,busy}:{title:string,close:()=>void,children:ReactNode,busy?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el = dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog className="xl-popup" ref={dialog} aria-label={title} onCancel={event=>{event.preventDefault(); if(!busy) close()}}>
    <header><h2>{title}</h2><button type="button" aria-label="Close" disabled={busy} onClick={close}>×</button></header>
    {children}
  </dialog>
}

function LineDetail({line,accountId,transactions,close,redo,feed}:{
  line:StatementLine,accountId:string,transactions:boolean,feed:boolean,close:()=>void,redo:()=>void
}) {
  const {coding,description,date,payee,reference,amount:cents} = line
  return <Popup title={transactions ? cents<0 ? 'Spend Money' : 'Receive Money' : 'Bank statement line'} close={close}>
    <dl>
      <dt>Date</dt><dd>{day(date)}</dd>
      <dt>{cents<0 ? 'Spent' : 'Received'}</dt><dd><b>{money(Math.abs(cents))}</b></dd>
      <dt>Reference</dt><dd>{reference}</dd>
      <dt>Payee</dt><dd>{payee || '—'}</dd>
      <dt>Particulars</dt><dd>{description}</dd>
      <dt>Source</dt><dd>{line.source ?? (feed?'Bank feed':'Imported')}</dd>
      <dt>Status</dt><dd className={reconciled(line)?'xl-done':'xl-pending'}>{reconciled(line)?'Reconciled':'Unreconciled'}</dd>
      {line.discussion && <><dt>Discussion</dt><dd>{line.discussion}</dd></>}
    </dl>
    {coding && <dl>
      <dt>{cents<0 ? 'To' : 'From'}</dt><dd>{coding.who}</dd>
      <dt>Account</dt><dd>{coding.what}</dd>
      <dt>Description</dt><dd>{coding.why || '—'}</dd>
    </dl>}
    <footer>
      {transactions && !feed && <button className="xl-btn" disabled={readOnly} onClick={redo}>Remove &amp; Redo</button>}
      {line.source!=='Payment' && (coding ? <a href={accountPath(accountId,transactions?'statements':'transactions')+xeroQuery((feed?'feed:':'')+encodeURIComponent(reference))}>
        {transactions ? 'View statement line' : 'View account transaction'}
      </a> : <a href={accountPath(accountId,'reconcile')}>Reconcile</a>)}
      <button className="xl-btn" onClick={close}>Close</button>
    </footer>
  </Popup>
}

type Operation = {type:'statement.delete'} | {type:'statement.redo',references:string[]}
function Confirm({batch,save,operation,close,complete}:{
  batch:StatementBatch,save:Context['save'],operation:Operation,close:()=>void,complete:()=>void
}) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const redo = operation.type==='statement.redo'
  const count = redo ? operation.references.length : batch.lines.filter(l=>l.coding).length
  const transactions = count+(count===1 ? ' account transaction' : ' account transactions')
  async function submit() {
    if (readOnly || busy) return
    setBusy(true)
    try {
      await save({...operation,id:batch.id})
      complete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save changes.')
      setBusy(false)
    }
  }
  return <Popup title={redo?'Remove & Redo':'Delete Entire Statement'} close={close} busy={busy}>
    <div className="xl-message">
      {redo ? <>
        <p>Delete {transactions}? The corresponding bank statement {count===1?'line will':'lines will'} return to the Reconcile tab.</p>
        <strong>{operation.references.join(', ')}</strong>
      </> : <>
        <p>Delete <b>{batch.filename}</b> and all {batch.lines.length} statement lines?</p>
        {!!count && <p>This will also delete {transactions} reconciled against this statement.</p>}
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
    <footer>
      <button className="xl-btn" onClick={close} disabled={busy}>Cancel</button>
      <button className="xl-btn xl-delete" onClick={submit} disabled={readOnly || busy}>{redo?'Yes':'Delete'}</button>
    </footer>
  </Popup>
}

function Summary({batch,open}:{batch:StatementBatch,open:()=>void}) {
  const date = batch.importedAt && new Date(batch.importedAt).toLocaleDateString('en-US',{dateStyle:'medium'})
  return <div className="xl-scroll"><table aria-label="Statements">
    <thead><tr><th>{date ? 'Date Imported' : 'Statement Date'}</th><th>Statement Period</th><th>File Name</th><th>Lines</th><th>Source</th><th className="xl-num">Closing Balance</th></tr></thead>
    <tbody><tr onClick={open}><td><button>{date || day(batch.end)}</button></td><td>{day(batch.start)} – {day(batch.end)}</td>
      <td className="xl-long">{batch.filename}</td><td>{batch.lines.length}</td><td>Imported</td><td className="xl-num">{amount(batch.closing)}</td></tr></tbody>
  </table></div>
}

const lineColumns = ['Date','Type','Payee','Particulars','Reference','Spent','Received','Balance','Source','Status']
const transactionColumns = ['Date','Description','Reference','Spent','Received','Balance','Bank Transaction Source','Status']

function Ledger({account,batch,save,transactions=false}:Context & {transactions?:boolean}) {
  const [view,setView] = useState('lines')
  const [search,setSearch] = useState(false)
  const [filters,setFilters] = useState(initial)
  const [sort,setSort] = useState({name:'Date',desc:true})
  const [selected,select] = useState<string[]>([])
  const [detail,setDetail] = useState(xeroHash)
  const [confirm,setConfirm] = useState<Operation>()
  const [notice,setNotice] = useState('')
  const [size,setSize] = useState(50)
  const [page,setPage] = useState(1)
  useEffect(()=>{
    const update = ()=>setDetail(xeroHash())
    window.addEventListener('popstate',update)
    return ()=>window.removeEventListener('popstate',update)
  },[])
  function closeDetail() {
    if(xeroHash()) setXeroHash('',true)
    setDetail('')
  }
  function show(next:string) {
    setView(next)
    setPage(1)
    select([])
    setSearch(false)
    setSort({name:'Date',desc:true})
    setFilters(initial)
    setNotice('')
  }
  // Compute balances on the full chronological series before applying display filters.
  const feedLines = account.synced.filter(l=>l.source!=='Payment')
  const feed = transactions ? account.synced : view==='detail' ? [] : feedLines
  const lines = [...feed,...(batch?.lines ?? [])]
    .filter(l=>!transactions || l.coding).sort((a,b)=>a.date.localeCompare(b.date))
  const detailId = (l:StatementLine) => (account.synced.includes(l)?'feed:':'')+encodeURIComponent(l.reference)
  const line = lines.find(l=>detailId(l)===detail)
  let balance = view==='detail' ? feedLines.reduce((n,line)=>n+line.amount,account.opening) : account.opening
  const rows = lines.map((l,index)=>{
    balance += l.amount
    const source = l.source ?? (account.synced.includes(l) ? 'Bank feed' : 'Imported')
    const fields:Record<string,string|number> = {
      Date:l.date, Type:l.amount<0?'Debit':'Credit', Payee:l.payee, Particulars:l.description,
      Description:l.coding?.who ?? '', Reference:l.reference, Spent:Math.max(0,-l.amount), Received:Math.max(0,l.amount),
      Balance:balance, Source:source, 'Bank Transaction Source':source, Status:reconciled(l)?'Reconciled':'Unreconciled',
    }
    return {l,index,fields}
  }).filter(row=>matches(row.l,filters)).sort((a,b)=>{
    const left = a.fields[sort.name], right = b.fields[sort.name]
    const order = typeof left==='number' && typeof right==='number' ? left-right : String(left).localeCompare(String(right))
    return (order || a.index-b.index)*(sort.desc ? -1 : 1)
  })
  const columns = (transactions ? transactionColumns : lineColumns).filter(c=>c!=='Balance'||sort.name==='Date')
  const pages = Math.max(1, Math.ceil(rows.length/size))
  const current = Math.min(page,pages)
  const visible = rows.slice((current-1)*size,current*size)
  const selectable = transactions && !readOnly ? visible.filter(r=>!account.synced.includes(r.l)) : []
  const canRedo = selectable.length>0
  const checked = selectable.filter(r=>selected.includes(r.l.reference)).map(r=>r.l)
  const refs = checked.map(l=>l.reference)
  const all = selectable.length>0 && checked.length===selectable.length
  const summary = view==='statements'
  return <section className="xl-ledger" aria-label={transactions?'Account transactions':'Bank statements'}>
    {notice && <div className="xl-notice" role="status">{notice}</div>}
    {view==='detail' && batch && <div className="xl-info"><button onClick={()=>show('statements')}>‹ Statements</button>
      <b>{batch.filename}</b> {day(batch.start)} – {day(batch.end)} <span>Closing balance <b>{money(batch.closing)}</b></span></div>}
    {search && <Search filters={filters} apply={value=>{setFilters(value);setPage(1);select([])}} close={()=>setSearch(false)}/>}
    <div className="xl-bar">
      {!transactions && batch && view!=='detail' && <label>Showing <select aria-label="Showing" value={view} onChange={e=>show(e.target.value)}>
        <option value="lines">Statement lines</option><option value="statements">Statements</option>
      </select></label>}
      {canRedo && <button className="xl-btn" disabled={!refs.length} onClick={()=>setConfirm({type:'statement.redo',references:refs})}>Remove &amp; Redo</button>}
      {!summary && <>
        {canRedo && <span aria-live="polite">{refs.length ? refs.length+' selected · '+money(checked.reduce((n,l)=>n+l.amount,0)) :
          'No items selected'}</span>}
        <div className="xl-buttons">
          {filters!==initial && !search && <button onClick={()=>{setFilters(initial);select([]);setPage(1)}}>Clear Search</button>}
          {!search && <button className="xl-btn" onClick={()=>setSearch(true)}>Search</button>}
        </div>
      </>}
    </div>
    {summary && batch ? <Summary batch={batch} open={()=>show('detail')}/> : !summary && <div className="xl-scroll">
      <table aria-label={transactions?'Account transactions':'Statement lines'}>
        <thead><tr>{canRedo && <th><input type="checkbox" aria-label="Select all on this page" checked={all}
          ref={el=>{if(el) el.indeterminate=!!refs.length&&!all}} onChange={()=>select(all ? [] : selectable.map(r=>r.l.reference))}/></th>}
          {columns.map(name=>{
            const active = name===sort.name
            const sortable = !['Balance','Source','Bank Transaction Source'].includes(name)
            return <th key={name} aria-sort={active ? sort.desc?'descending':'ascending' : undefined}
              className={['Spent','Received','Balance'].includes(name)?'xl-num':''}>
              {sortable ? <button onClick={()=>{setSort({name,desc:active&&!sort.desc});setPage(1);select([])}}>{name}</button> : name}
            </th>
          })}
        </tr></thead>
        <tbody>{visible.map(({l,fields})=>{
          const feed = account.synced.includes(l)
          const checked = !feed && refs.includes(l.reference)
          return <tr key={detailId(l)} data-checked={checked} onClick={()=>setDetail(detailId(l))}>
            {canRedo && <td onClick={e=>e.stopPropagation()}>{!feed && <input type="checkbox" aria-label={'Select '+l.reference} checked={checked}
              onChange={()=>select(checked ? refs.filter(ref=>ref!==l.reference) : [...refs,l.reference])}/>}</td>}
            {columns.map(name=>{
              const value = fields[name]
              if(typeof value==='number') return <td key={name} className="xl-num">{value || name==='Balance' ? amount(value) : ''}</td>
              if(name==='Status') return <td key={name} className={reconciled(l)?'xl-done':'xl-pending'}>{value}</td>
              const link = name===(transactions?'Description':'Date')
              return <td key={name} className={['Payee','Particulars','Description','Reference'].includes(name)?'xl-long':''}>
                {link ? <button title={l.coding && [l.coding.who,l.coding.what,l.coding.why].filter(Boolean).join(' · ')}>
                  {transactions ? value : day(l.date)}</button> : name==='Date' ? day(l.date) : value}
              </td>
            })}
          </tr>
        })}</tbody>
      </table>
    </div>}
    {!rows.length && <div className="xl-empty">
      {lines.length ? <>No results found. <button onClick={()=>show(view)}>Clear Search</button></> :
        transactions ? 'No account transactions.' :
        account.disconnected ? <>No bank statement imported. <a href={accountPath(account.id,'import')}>Import a Statement</a></> : account.status}
    </div>}
    {!summary && !!rows.length && <div className="xl-bar xl-pages">
      <span>Page {current} of {pages} ({rows.length} total {rows.length===1?'item':'items'})</span>
      {pages>1 && <>
        <button disabled={current===1} onClick={()=>{setPage(current-1);select([])}}>Previous</button>
        <button disabled={current===pages} onClick={()=>{setPage(current+1);select([])}}>Next</button>
      </>}
      <label>Showing <select value={size} aria-label="Items per page" onChange={e=>{setSize(Number(e.target.value));setPage(1);select([])}}>
        {[10,25,50,100].map(n=><option key={n}>{n}</option>)}</select> items per page</label>
    </div>}
    {view==='detail' && batch && !readOnly && <div className="xl-bar">
      <button className="xl-btn" disabled={readOnly} onClick={()=>setConfirm({type:'statement.delete'})}>Delete Entire Statement</button>
    </div>}
    {line && !confirm && <LineDetail feed={account.synced.includes(line)} line={line} accountId={account.id} transactions={transactions} close={closeDetail}
      redo={()=>setConfirm({type:'statement.redo',references:[line.reference]})}/>}
    {confirm && batch && <Confirm batch={batch} save={save} operation={confirm} close={()=>setConfirm(undefined)} complete={()=>{
      closeDetail()
      select([])
      setConfirm(undefined)
      if (confirm.type==='statement.redo') setNotice('Account transactions removed. The statement lines are ready to reconcile.')
    }}/>}
  </section>
}

export function Statements(context:Context) {
  return <Ledger key={context.batch?.id} {...context}/>
}
export function Transactions(context:Context) {
  return <Ledger key={context.batch?.id} {...context} transactions/>
}
