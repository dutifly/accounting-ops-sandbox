import { useState } from 'react'
import type { Action, Contractor, Store, TaxClass } from '../../contract'
import { readOnly, type Page } from './controls'
import { day, Icon, money, Sheet } from './shared'
import './contractors.css'

const threshold = 200000
function summarize(store:Store, contractor:Contractor) {
  const vendor = store.vendors.find(v=>v.id===contractor.id)!
  const { payments, w9 } = contractor
  let tracked = 0, card = 0
  for (const payment of payments) {
    if (payment.method==='Credit Card') card += payment.amount
    else if (payment.mapped) tracked += payment.amount
  }
  const exempt = w9==='S Corporation' || w9==='C Corporation'
  const over = tracked >= threshold && !exempt
  const reportable = over && w9!=='Not entered in ledger' ? tracked : 0
  const missing = over && !contractor.tin
  return { contractor, vendor, tracked, card, total:tracked+card, exempt, over, reportable, missing }
}
type Summary = ReturnType<typeof summarize>

function Status({row}:{row:Summary}) {
  if (row.exempt) return <>Exempt ({row.contractor.w9})</>
  if (!row.over) return <>Below $2,000 threshold</>
  if (!row.reportable) return <strong className="tax-review">Missing W-9 / Tax info</strong>
  if (row.missing) return <strong className="tax-missing">1099-NEC Required · Missing W-9</strong>
  return <strong className="tax-ready">Ready to file</strong>
}

function taxId(contractor:Contractor) {
  if (!contractor.tin) return contractor.w9==='Missing' ? 'Not on file' : contractor.w9
  return (contractor.tin.startsWith('•••-') ? 'SSN ' : 'EIN ') + contractor.tin
}

function Details({store,save,go,rows,row}:Page & {rows:Summary[],row?:Summary}) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [assigning,assign] = useState(!row)
  const [reference,choose] = useState('')
  const [payee,selectPayee] = useState(row?.vendor.id ?? '')
  const [editing,edit] = useState(false)
  const selected = store.unassignedDisbursements.find(p=>p.reference===reference)
  const close = ()=>go('contractors')
  async function update(action:Action) {
    setBusy(true)
    setError('')
    try {
      await save(action)
      if (action.type==='contractor.link' && action.link) go('contractors#'+action.id)
      assign(false)
      edit(false)
      choose('')
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the changes.') }
    finally { setBusy(false) }
  }
  if (assigning || !row) return <div className="fin-site q-dialog tax-detail">
    <Sheet title="Review operating disbursements" close={close} busy={busy}>
      <h2>Clearbend Operating (4821)</h2>
      <p>2026 payments with no vendor assigned</p>
      {store.unassignedDisbursements.map(payment=><label className="tax-choice" key={payment.reference}>
        <input type="radio" name="disbursement" checked={payment===selected} onChange={()=>choose(payment.reference)}/>
        <span><b>{day(payment.date)} · {payment.method} · {payment.reference}</b>
          <small>Payee: — (Not assigned)</small>
          <small>Bank memo: {payment.memo}</small><small>Account: {payment.category}</small>
        </span><strong>{money(payment.amount)}</strong>
      </label>)}
      {!store.unassignedDisbursements.length && <p>No unassigned payments.</p>}
      {!readOnly && <div className="tax-fields">
        <label>Vendor payee<select value={payee} onChange={e=>selectPayee(e.target.value)}>
          <option value="">Select a contractor</option>
          {rows.map(({vendor})=><option key={vendor.id} value={vendor.id}>{vendor.name}</option>)}
        </select></label>
        <p>Post to Contract Services · 1099-NEC</p>
      </div>}
      {error && <p role="alert">{error}</p>}
      <footer><button className="q-outline" disabled={busy} onClick={row?()=>assign(false):close}>Cancel</button>
        {!readOnly && <button className="q-primary" disabled={!payee || !selected || busy}
          onClick={()=>update({type:'contractor.link',id:payee,reference,link:true})}>Assign payment</button>}
      </footer>
    </Sheet>
  </div>
  const { contractor, vendor, tracked } = row
  return <div className="fin-site q-dialog tax-detail">
    <Sheet title="1099 contractor details" close={close} busy={busy}>
      <h2>{vendor.name}</h2>
      <p>{vendor.notes} · {vendor.email}</p>
      <dl>
        <dt>Form W-9</dt><dd>{contractor.w9}</dd>
        <dt>TIN</dt><dd>{taxId(contractor)}</dd>
        <dt>1099-tracked non-card</dt><dd><strong>{money(tracked)}</strong></dd>
      </dl>
      <div className="tax-status" aria-live="polite"><Status row={row}/></div>
      {!readOnly && !contractor.tin && !editing && <button className="q-link" onClick={()=>edit(true)}>Update W-9 tax classification</button>}
      {!readOnly && contractor.originalW9 && <button className="q-link" disabled={busy}
        onClick={()=>update({type:'contractor.w9',id:vendor.id,classification:null,tin:null})}>Undo W-9 update</button>}
      {editing && <form className="tax-fields" onSubmit={event=>{
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        update({type:'contractor.w9',id:vendor.id,classification:form.get('classification') as TaxClass,tin:String(form.get('tin')).trim()})
      }}>
        <label>Federal tax classification<select name="classification" required defaultValue="">
          <option value="">Select classification</option>
          {['Individual/sole proprietor','Partnership','LLC (Partnership)','C Corporation','S Corporation'].map(value=><option key={value}>{value}</option>)}
        </select></label>
        <label>Synthetic EIN from the sample record<input name="tin" autoComplete="off" required pattern="00-?[0-9]{7}" placeholder="00-XXXXXXX"/></label>
        <button className="q-primary" disabled={busy}>Save tax info</button>
        <button type="button" className="q-link" disabled={busy} onClick={()=>edit(false)}>Cancel</button>
      </form>}
      {error && <p role="alert">{error}</p>}
      <h3>2026 payments</h3>
      {contractor.payments.map(p=><section key={p.reference ?? p.date}>
        <strong>{day(p.date)} · {p.method}<span>{money(p.amount)}</span></strong>
        <p>{p.account}</p><p>{p.category}</p>
        <b>{p.method==='Credit Card' ? 'Excluded · Card processor reports on Form 1099-K' : 'Mapped to 1099-NEC'}</b>
        {p.mappedOn && <p>{p.reference} · Mapped by {p.mappedBy} on {day(p.mappedOn)}</p>}
        {p.originalCategory && !readOnly && <button className="q-link" disabled={busy}
          onClick={()=>update({type:'contractor.link',id:vendor.id,reference:p.reference!,link:false})}>Undo assignment</button>}
      </section>)}
      {!readOnly && <button className="q-link" disabled={busy} onClick={()=>assign(true)}>Assign unassigned operating payment</button>}
      <footer><button className="q-outline" disabled={busy} onClick={close}>Done</button></footer>
    </Sheet>
  </div>
}

export default function Contractors({store,save,go,selected}:Page & {selected:string}) {
  const [onlyOver,filter] = useState(false)
  const [query,search] = useState('')
  const rows = store.contractors.map(c=>summarize(store,c)).sort((a,b)=>a.vendor.name.localeCompare(b.vendor.name))
  const current = rows.find(row=>row.vendor.id===selected)
  const visible = rows.filter(({vendor,over})=>(!onlyOver || over) &&
    [vendor.name,vendor.email,vendor.notes].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())))
  const cards = [
    ['Total 2026 contractor payments',money(rows.reduce((sum,row)=>sum+row.total,0))],
    ['Excluded (Credit card / 1099-K)',money(rows.reduce((sum,row)=>sum+row.card,0))],
    ['1099-NEC reportable',money(rows.reduce((sum,row)=>sum+row.reportable,0))],
    ['Missing W-9 / Tax info ($2,000+)',rows.filter(row=>row.missing).length],
  ] as const
  return <div className="q-tax">
    <div className="q-title"><h1>1099 Contractors</h1><span>Tax year 2026</span>
      <button className="q-link" onClick={()=>go('vendors')}>All vendors</button>
      <button className="q-outline" onClick={()=>go('contractors#disbursements')}>Review operating disbursements</button></div>
    <div className="tax-deadline"><b>$2,000 non-card payment threshold</b>
      <span>Form 1099-NEC due Feb 1, 2027</span></div>
    <div className="tax-cards">{cards.map(([name,value])=><div className="q-card" key={name}>
      {name}<strong>{value}</strong>
    </div>)}</div>
    <section className="q-card">
      <div className="q-tools">
        <label className="q-find"><Icon name="search"/><input type="search" aria-label="Find a contractor" placeholder="Find a contractor" value={query} onChange={e=>search(e.target.value)}/></label>
        <label><input type="checkbox" checked={onlyOver} onChange={e=>filter(e.target.checked)}/> Meet $2,000 threshold</label>
      </div>
      <div className="q-scroll"><table aria-label="2026 contractor payments">
        <thead><tr><th>Contractor / Vendor</th><th className="q-num">Total 2026 payments</th><th className="q-num">Excluded (Card / 1099-K)</th>
          <th className="q-num">1099-tracked non-card</th><th>W-9 / TIN</th><th>2026 1099-NEC status</th><th>Action</th></tr></thead>
        <tbody>{visible.map(row=>{
          const {vendor,contractor,tracked,card,total} = row
          const open = ()=>go('contractors#'+vendor.id)
          return <tr className="q-click" key={vendor.id} onClick={open}>
            <td><button className="q-payee">{vendor.name}</button><small>{vendor.notes}</small></td>
            <td className="q-num">{money(total)}</td><td className="q-num">{money(card)}</td>
            <td className="q-num">{money(tracked)}</td>
            <td>{contractor.tin ? <>{contractor.w9}<small>{taxId(contractor)}</small></> : taxId(contractor)}</td>
            <td><Status row={row}/></td>
            <td><button className="q-link" aria-label={'Review '+vendor.name}>Review</button></td>
          </tr>
        })}</tbody>
      </table></div>
      {!visible.length && <p className="q-empty">No matching contractors</p>}
      <div className="q-foot">{visible.length} of {rows.length} contractors<span>Credit card payments are excluded from Form 1099-NEC.</span></div>
    </section>
    {(current || selected==='disbursements') && <Details key={selected} row={current} rows={rows} store={store} save={save} go={go}/>}
  </div>
}
