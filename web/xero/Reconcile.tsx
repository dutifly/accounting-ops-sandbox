import { useId, useRef, useState } from 'react'
import { categories } from '../../business/statementImport.mjs'
import type { Coding, StatementBatch, StatementLine } from '../../contract'
import { day, Icon, money } from '../finance/shared'
import { accountPath, path, readOnly, rules, type Context } from './common'
import './reconcile.css'

const blank = { who:'', what:'', why:'' }
const tabs = ['Create','Discuss']
const amount = (line:StatementLine) => money(Math.abs(line.amount)).replace('$','')

function Fields({coding,change,contacts}:{coding:Coding, change:(values:Coding)=>void, contacts:string}) {
  return <div className="xrc-fields">
    <label>Who<input list={contacts} value={coding.who} autoComplete="off" placeholder="Name of the contact..."
      maxLength={120} onChange={e=>change({...coding,who:e.target.value})}/></label>
    <label>What<select value={coding.what} onChange={e=>change({...coding,what:e.target.value})}>
      <option value="">Choose the account...</option>
      {categories.map(c=><option key={c}>{c}</option>)}
    </select></label>
    <label>Why<input value={coding.why} maxLength={250} placeholder="Enter a description..."
      onChange={e=>change({...coding,why:e.target.value})}/></label>
  </div>
}

type RowProps = Pick<Context,'save'> & {
  bankRules:typeof rules,
  line:StatementLine, batch:StatementBatch, contacts:string, hidden:boolean,
  reconcile:(line:StatementLine,coding:Coding)=>Promise<void>
}

function Discussion({line,batch,save}:Pick<RowProps,'line'|'batch'|'save'>) {
  const [draft,setDraft] = useState<string>()
  const note = draft ?? line.discussion ?? ''
  const [busy,setBusy] = useState(false)
  const [saved,setSaved] = useState<string>()
  async function submit() {
    setBusy(true)
    try {
      await save({type:'statement.discuss',id:batch.id,reference:line.reference,note:note.trim()})
      setDraft(undefined)
      setSaved(note.trim())
    } catch { /* The shared error banner includes a refresh action. */ }
    finally { setBusy(false) }
  }
  return <div className="xrc-discussion">
    <textarea value={note} maxLength={1000} disabled={busy || readOnly} aria-label="Discussion note"
      placeholder="Add a note about this statement line..." onChange={e=>{setDraft(e.target.value); setSaved(undefined)}}/>
    <div className="xrc-actions">
      <span role="status">{saved===note ? 'Saved' : note.length+' / 1000'}</span>
      <button disabled={busy || readOnly || note.trim()===(line.discussion ?? '')} onClick={submit}>
        {busy ? 'Saving…' : 'Save'}
      </button>
    </div>
  </div>
}

function Line({line,batch,contacts,hidden,reconcile,save,bankRules}:RowProps) {
  const description = line.description.toUpperCase()
  const rule = bankRules.find(r=>r.terms.some(t=>description.includes(t.toUpperCase())))
  const [custom,setCoding] = useState<Coding>()
  const coding = custom ?? { who:rule?.who ?? '', what:rule?.what ?? '', why:'' }
  const [draft,setDraft] = useState<Coding>()
  const [tab,setTab] = useState('Create')
  const [busy,setBusy] = useState(false)
  const details = useRef<HTMLDialogElement>(null)
  const suggested = rule && rule.who===coding.who && rule.what===coding.what
  const ready = tab==='Create' && !!coding.who.trim() && !!coding.what
  async function confirm() {
    if (!ready || busy || readOnly) return
    setBusy(true)
    try { await reconcile(line,coding) }
    catch { setBusy(false) } // The shared error banner includes a refresh action.
  }
  function showDetails(edit:boolean) {
    setDraft(edit ? coding : undefined)
    details.current?.showModal()
  }
  const direction = line.amount<0 ? 'Spent' : 'Received'
  return <article className="xrc-pair" aria-label={line.reference} hidden={hidden}>
    <section className="xrc-statement">
      <div>
        <time dateTime={line.date}>{day(line.date)}</time>
        <div>{line.payee || line.description}</div>
        <div>{line.reference}</div>
        {line.payee && line.description!==line.payee && <div className="xrc-description">{line.description}</div>}
        <button onClick={()=>showDetails(false)}>More details</button>
      </div>
      {['Spent','Received'].map(label=><div key={label}>
        <span>{label}</span>{direction===label && <strong>{amount(line)}</strong>}
      </div>)}
    </section>
    <div className="xrc-accept">
      {ready && <button disabled={busy || readOnly} onClick={confirm}>{busy ? '…' : 'OK'}</button>}
    </div>
    <section>
      <div className="xrc-tabs">
        {tabs.map(item=><button key={item} aria-pressed={tab===item} disabled={busy} onClick={()=>setTab(item)}>{item}{item==='Discuss' && line.discussion && <span aria-label="Has note"> •</span>}</button>)}
      </div>
      <div hidden={tab!=='Discuss'}><Discussion line={line} batch={batch} save={save}/></div>
      {tab==='Create' && <fieldset disabled={busy || readOnly}>
        <Fields coding={coding} change={setCoding} contacts={contacts}/>
        <div className="xrc-actions">
          {suggested ? <>
            <a href={path('bank-rules')} title={'Description contains '+rule.terms.join(' or ')}>Bank rule</a>
            <button onClick={()=>setCoding(blank)}>Don’t apply rule</button>
          </> : line.discussion && <button onClick={()=>setTab('Discuss')}>View note</button>}
          <button onClick={()=>showDetails(true)}>{suggested ? 'View details' : 'Add details'}</button>
        </div>
      </fieldset>}
    </section>
    <dialog ref={details} className="xrc-dialog" aria-label={draft ? 'Transaction details' : 'Bank statement line'}>
      <header><h2>{draft ? line.amount<0 ? 'Spend money' : 'Receive money' : 'Bank statement line'}</h2>
        <button aria-label="Close" onClick={()=>details.current?.close()}><Icon name="close"/></button>
      </header>
      <dl>
        <dt>Date</dt><dd>{day(line.date)}</dd>
        <dt>Payee</dt><dd>{line.payee || '—'}</dd>
        <dt>Reference</dt><dd>{line.reference}</dd>
        <dt>Description</dt><dd>{line.description}</dd>
        <dt>{direction}</dt><dd>{money(Math.abs(line.amount))}</dd>
        <dt>Statement</dt><dd><a href={accountPath(batch.accountId,'statements')}>{batch.filename}</a></dd>
      </dl>
      {draft && <Fields coding={draft} change={setDraft} contacts={contacts}/>}
      <footer>
        <button onClick={()=>details.current?.close()}>{draft ? 'Cancel' : 'Close'}</button>
        {draft && <button className="xr-primary" disabled={readOnly || !draft.who.trim() || !draft.what}
          onClick={()=>{setCoding(draft); details.current?.close()}}>Update details</button>}
      </footer>
    </dialog>
  </article>
}

const initial = { search:'', start:'', end:'', direction:'', min:'', max:'', exact:'' }
type Filter = typeof initial
function matches(line:StatementLine,filter:Filter) {
  const {search,start,end,direction,min,max,exact} = filter
  if ((start && line.date<start) || (end && line.date>end)) return false
  if (direction && direction!==(line.amount<0 ? 'Spent' : 'Received')) return false
  const cents = Math.abs(line.amount)
  if ((min && cents<Math.round(+min*100)) || (max && cents>Math.round(+max*100)) || (exact && cents!==+exact)) return false
  const term = search.trim().toLowerCase().replace(/[$,]/g,'')
  return [line.description,line.payee,line.reference,line.date,day(line.date),(line.amount/100).toFixed(2)]
    .some(value=>value.toLowerCase().replace(/[$,]/g,'').includes(term))
}

type Props = Context & { bankRules?:typeof rules }

function Pending({batch,save,bankRules=rules}:Pick<Props,'save'|'bankRules'> & {batch:StatementBatch}) {
  const [filter,setFilter] = useState(initial)
  const [compact,setCompact] = useState(false)
  const [expanded,setExpanded] = useState(false)
  const [notice,setNotice] = useState('')
  const contacts = useId()
  const pending = batch.lines.filter(l=>!l.coding)
  const visible = new Set(pending.filter(l=>matches(l,filter)))
  const amounts = new Set(pending.map(l=>Math.abs(l.amount)))
  if (filter.exact) amounts.add(+filter.exact)
  const names = new Set([...bankRules.map(r=>r.who),...batch.lines.map(l=>l.coding?.who || l.payee).filter(Boolean)])
  const filtered = Object.values(filter).some(Boolean)
  function change(field:keyof Filter,value:string) {
    setFilter(previous=>({...previous,[field]:value}))
  }
  async function reconcile(line:StatementLine,coding:Coding) {
    await save({type:'statement.reconcile',id:batch.id,reference:line.reference,coding})
    setNotice(line.reference+' for '+money(Math.abs(line.amount))+' has been reconciled.')
  }
  if (!pending.length) return <Empty imported accountId={batch.accountId}/>
  return <section className="xrc" data-compact={compact}>
    <datalist id={contacts}>{[...names].map(name=><option key={name} value={name}/>)}</datalist>
    {notice && <div role="status" className="xrc-notice"><Icon name="check"/>{notice}
      <a href={accountPath(batch.accountId,'transactions')}>View transactions</a>
      <button aria-label="Dismiss" onClick={()=>setNotice('')}><Icon name="close"/></button>
    </div>}
    <div className="xrc-tools">
      <label className="xrc-search"><Icon name="search"/>
        <input type="search" aria-label="Search statement lines" placeholder="Search for payee, amount, reference or description"
          value={filter.search} onChange={e=>change('search',e.target.value)}/>
      </label>
      <button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M1 3h14M3 7h10M6 11h4" stroke="currentColor" fill="none" strokeWidth="1.5"/></svg>Filter
      </button>
      <label className="xrc-toggle"><input type="checkbox" role="switch" checked={compact} onChange={e=>setCompact(e.target.checked)}/>Compact view</label>
    </div>
    {expanded && <div className="xrc-filters">
      <label>Start date<input type="date" value={filter.start} onChange={e=>change('start',e.target.value)}/></label>
      <label>End date<input type="date" value={filter.end} onChange={e=>change('end',e.target.value)}/></label>
      <label>Money<select value={filter.direction} onChange={e=>change('direction',e.target.value)}>
        <option value="">All</option><option>Spent</option><option>Received</option>
      </select></label>
      <label>Min amount<input type="number" min="0" step="0.01" value={filter.min} onChange={e=>change('min',e.target.value)}/></label>
      <label>Max amount<input type="number" min="0" step="0.01" value={filter.max} onChange={e=>change('max',e.target.value)}/></label>
      <label>Exact amount<select aria-label="Jump to amount" value={filter.exact} onChange={e=>change('exact',e.target.value)}>
        <option value="">All items</option>
        {[...amounts].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{money(n)}</option>)}
      </select></label>
    </div>}
    {filtered && <div className="xrc-results" role="status">{visible.size} of {pending.length} statement lines
      <button onClick={()=>setFilter(initial)}>Clear filters</button>
    </div>}
    {visible.size ? <div className="xrc-head">
      <span>Bank statement lines</span><span>Record transactions in Business Books</span>
    </div> : <p className="xrc-empty">No matching statement lines. <button onClick={()=>setFilter(initial)}>Show all items</button></p>}
    {/* Keep in-progress coding when a search temporarily hides a statement line. */}
    {pending.map(line=><Line key={line.reference} line={line} batch={batch} hidden={!visible.has(line)} contacts={contacts} reconcile={reconcile} save={save} bankRules={bankRules}/>)}
  </section>
}

function Empty({accountId,imported}:{accountId:string,imported:boolean}) {
  return <section className="xrc xrc-empty" role="status">
    {imported ? <>
      <Icon name="check"/><h2>All statement lines are reconciled.</h2>
      <a href={accountPath(accountId,'transactions')}>View account transactions</a>
    </> : <>
      <h2>No statement imported</h2>
      <a className="xr-primary" href={accountPath(accountId,'import')}>Import a Statement</a>
    </>}
  </section>
}

export default function Reconcile({account,batch,save,bankRules}:Props) {
  return batch ? <Pending key={batch.id} batch={batch} save={save} bankRules={bankRules}/> : <Empty accountId={account.id} imported={!account.disconnected}/>
}
