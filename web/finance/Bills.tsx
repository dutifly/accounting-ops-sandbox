import { useState } from 'react'
import type { Bill, Vendor } from '../../contract'
import { Attachments } from './Documents'
import { Glyph, Menu, readOnly, type Page } from './controls'
import { day, ExportCsv, Icon, money, Sheet } from './shared'

const statuses = ['Unpaid','Paid','Deleted'] as const
const shortDate = (date:string) => date.slice(5).replace('-','/') + '/' + date.slice(0,4)
export const billTotal = (rows:Bill[],field:'balance'|'amount') => rows.reduce((total,b)=>total+b[field],0)
export function findBill(b:Bill,query:string) {
  return [b.id,b.vendor,b.category,b.memo,b.orderNo,b.payment || '',money(b.amount),(b.amount/100).toFixed(2)]
    .some(value=>value.toLowerCase().includes(query.trim().toLowerCase()))
}

function Status({bill:b}:{bill:Bill}) {
  return <span className={'q-status '+b.status}>
    {b.status==='Paid' && <Icon name="check"/>}{b.status}
  </span>
}

export function Bills({store,go,vendor,filter}:Page & {vendor?:Vendor,filter:string}) {
  const [query,search] = useState('')
  const [selected,select] = useState('')
  const [oldest,sort] = useState(false)
  const bills = store.bills.filter(b=>!vendor || b.vendorId===vendor.id)
  const unpaid = bills.some(b=>b.status==='Unpaid')
  const rows = bills.filter(b=>(!selected || b.vendorId===selected) && findBill(b,query) && (!filter ? b.status!=='Deleted' : b.status===filter))
    .sort((a,b)=>(oldest?1:-1)*a.date.localeCompare(b.date))
  const vendorBillIds = new Set(bills.map(b=>b.id))
  const billAudits = vendor ? [...store.audits].reverse().filter(a=>a.billId && vendorBillIds.has(a.billId)) : []
  const path = vendor ? 'vendors/'+vendor.id : 'bills'
  const open = (b:Bill)=>go('bills/'+b.id+(vendor ? '#vendor' : ''))
  return <>
    <div className="q-title">
      <h1>{vendor?.name || 'Bills'}</h1>
      {vendor && <button className="q-link" onClick={()=>go('vendors')}>All vendors</button>}
      {!vendor && unpaid && <button className="q-primary q-review" onClick={()=>go('bills#Unpaid')}>Review unpaid bills</button>}
    </div>
    {vendor && <p className="q-vendor-info">{vendor.email} · {vendor.notes}</p>}
    <div className="q-money">{statuses.map(status=>{
      const group = bills.filter(b=>b.status===status)
      return <button key={status} className={status} aria-pressed={filter===status}
        onClick={()=>go(path+(filter===status?'':'#'+status))}>
        <b>{money(billTotal(group,'amount'))}</b>
        {group.length} {status.toLowerCase()} {group.length===1?'bill':'bills'}
      </button>
    })}</div>
    <section className="q-card q-bills">
      <nav className="q-tabs" aria-label="Bill status">{['All',...statuses].map(label=>
        <button key={label} aria-current={(filter||'All')===label?'page':undefined}
          onClick={()=>go(path+(label==='All'?'':'#'+label))}>{label}</button>)}</nav>
      <div className="q-tools">
        {!vendor && <select aria-label="Vendor filter" value={selected} onChange={e=>select(e.target.value)}>
          <option value="">All vendors</option>
          {store.vendors.filter(v=>bills.some(b=>b.vendorId===v.id)).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
        </select>}
        <label className="q-find"><Icon name="search"/><input type="search" placeholder="Find a bill" aria-label="Find a bill" value={query} onChange={e=>search(e.target.value)}/></label>
        <button title="Print" aria-label="Print" onClick={()=>window.print()}><Glyph name="print"/></button>
        <ExportCsv name="Cloud Ledger-Bills" columns={['Bill date','Vendor','Bill no.','Due date','Amount','Open balance','Status','Paid on','Deleted on','Duplicate of']}
          rows={rows.map(b=>[b.date,b.vendor,b.reference ?? b.id,b.due,b.amount,b.balance,b.status,b.paidOn,b.deletedOn ?? b.voidedOn ?? null,b.duplicateOf])}/>
      </div>
      <div className="q-scroll"><table aria-label="Bills">
        <thead><tr>
          <th aria-sort={oldest?'ascending':'descending'}><button onClick={()=>sort(!oldest)}>Bill date {oldest?'▴':'▾'}</button></th>
          <th>Vendor</th><th>Bill no.</th><th>Due date</th><th className="q-num">Amount</th>
          <th className="q-num">Open balance</th><th>Status</th><th>Action</th>
        </tr></thead>
        <tbody>{rows.map(b=><tr key={b.id} className="q-click" onClick={()=>open(b)}>
          <td>{shortDate(b.date)}</td>
          <td><button className="q-payee" onClick={e=>{e.stopPropagation();go('vendors/'+b.vendorId)}}>{b.vendor}</button>
            <small>{b.category}</small></td>
          <td><button className="q-link">{b.reference ?? b.id}</button></td>
          <td>{shortDate(b.due)}</td>
          <td className="q-num">{money(b.amount)}</td><td className="q-num">{money(b.balance)}</td>
          <td><Status bill={b}/>
            {b.paidOn && <small>{day(b.paidOn)}</small>}
            {b.duplicateOf && <small>Duplicate of {b.duplicateOf}</small>}</td>
          <td><button className="q-link">View bill</button></td>
        </tr>)}</tbody>
      </table></div>
      {!rows.length && <p className="q-empty">No bills match your filters.</p>}
      <div className="q-foot"><span>{rows.length} {rows.length===1?'bill':'bills'}</span>
        <strong>Open balance &nbsp; {money(billTotal(rows,'balance'))}</strong></div>
    </section>
    {vendor && billAudits.length > 0 && <section className="q-card q-vendor-audit" aria-label="Audit Log">
      <div className="q-audit-head">
        <h2>Audit Log</h2>
        <button className="q-link" onClick={()=>go('audit')}>View full Audit Log</button>
      </div>
      <div className="q-scroll"><table className="q-audit"><thead><tr>
        <th>Date Changed</th><th>User</th><th>Event</th><th>Transaction</th><th>Amount</th><th>Activity Details</th>
      </tr></thead><tbody>{billAudits.map(a=><tr key={a.id}>
        <td>{a.timestamp}</td><td>{a.user}</td><td><span className={'q-status '+a.event}>{a.event}</span></td>
        <td><button className="q-link" onClick={()=>go('bills/'+a.billId+'#vendor')}>Bill {a.reference ?? a.billId}</button></td>
        <td className="q-num">{a.amount != null ? money(a.amount) : '—'}</td>
        <td>{a.before && <><del>{a.before}</del> → </>}<ins>{a.after}</ins></td>
      </tr>)}</tbody></table></div>
    </section>}
  </>
}

export function BillSheet({bill:b,store,go,save,fromVendor}:Page & {bill:Bill,fromVendor:boolean}) {
  const [confirm,setConfirm] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const vendor = store.vendors.find(v=>v.id===b.vendorId)!
  const original = store.bills.find(item=>item.status==='Paid' && item.amount===b.amount && item.orderNo===b.orderNo && item.vendorId===b.vendorId)
  const deleted = b.status==='Deleted'
  const close = ()=>go(fromVendor?'vendors/'+b.vendorId:'bills')
  async function update() {
    setBusy(true)
    try {
      await save({type:deleted?'bill.restore':'bill.delete',id:b.id})
      setConfirm(false)
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update bill.') }
    finally { setBusy(false) }
  }
  return <main className="qbo q-ui q-sheet q-bill">
    <div className="q-upper">
      <header><Glyph name="clock"/><h1>Bill #{b.reference ?? b.id}</h1><Status bill={b}/>
        <div className="q-amount"><small>Balance due</small>{money(b.balance)}</div>
        <button aria-label="Close bill" onClick={close}><Icon name="close"/></button>
      </header>
      <div className="q-fields">
        {[['Vendor',b.vendor],['Terms',b.terms],['Bill date',shortDate(b.date)],['Due date',shortDate(b.due)],['Bill no.',b.reference ?? b.id]].map(([label,value])=>
          <label key={label}>{label}<input readOnly value={value}/></label>)}
      </div>
      <p className="q-address"><b>Mailing address</b> &nbsp; {vendor.address}</p>
    </div>
    <div className="q-body">
      {b.paidOn && <div className="q-bill-note Paid" role="status">
        Paid on {day(b.paidOn)} · {b.payment} · {money(b.amount)}
      </div>}
      {deleted && original?.paidOn && <div className="q-bill-note Deleted" role="status">
        Deleted on {day((b.deletedOn ?? b.voidedOn ?? b.date))} by Claire Lin — Deleted duplicate bill {b.id} (duplicate of paid bill{' '}
        <button className="q-link" onClick={()=>go('bills/'+original.id)}>{original.id}</button>, {money(original.amount)}, paid {day(original.paidOn)}). Recorded in{' '}
        <button className="q-link" onClick={()=>go('audit')}>Audit Log</button>.
      </div>}
      <details open><summary>Item details</summary>
        <div className="q-scroll"><table><thead><tr>
          <th>#</th><th>Category</th><th>Description</th><th className="q-num">Qty</th><th className="q-num">Rate</th><th className="q-num">Amount</th>
        </tr></thead><tbody>{b.items.map((item,i)=><tr key={item.description}>
          <td>{i+1}</td><td>{b.category}</td><td>{item.description}</td><td className="q-num">{item.quantity}</td>
          <td className="q-num">{money(item.rate)}</td><td className="q-num">{money(item.quantity*item.rate)}</td>
        </tr>)}</tbody></table></div>
        <div className="q-total">{deleted?'Original total':'Total'} <strong>{money(b.amount)}</strong></div>
      </details>
      <div className="q-bottom">
        <label>Memo<textarea rows={3} readOnly value={`Order ${b.orderNo} · ${day(b.orderDate)}\n${b.memo}`}/></label>
        <section><strong>Attachments</strong><Attachments store={store} ids={[b.attachment]}/></section>
      </div>
    </div>
    <footer><button className="q-outline" onClick={close}>Close</button>
      <div><button onClick={()=>window.print()}>Print</button>
        <button onClick={()=>go('audit')}>Audit Log</button>
        {!readOnly && !b.paidOn && <Menu label="More ▾" side="up">
          <button onClick={()=>{setError('');setConfirm(true)}}>{deleted?'Restore bill':'Delete duplicate bill'}</button>
        </Menu>}</div>
      <div><button className="q-primary" onClick={()=>go('vendors/'+vendor.id)}>View vendor</button></div>
    </footer>
    {confirm && <div className="fin-site q-dialog"><Sheet title={deleted?'Restore this bill?':'Delete duplicate bill?'} close={()=>setConfirm(false)} busy={busy}>
      <p>{deleted ? 'Return '+b.id+' to Unpaid with an open balance of '+money(b.amount)+'?' :
        !original ? 'No paid bill matches this vendor, order number and amount.' :
        'Delete duplicate bill '+b.id+' (duplicate of paid bill '+original.id+') and remove it from unpaid bills? Open balance will be reduced to $0.00 and recorded in Audit Log.'}</p>
      {error && <p role="alert">{error}</p>}
      <div className="q-confirm"><button className="q-outline" disabled={busy} onClick={()=>setConfirm(false)}>Cancel</button>
        <button className="q-primary" disabled={busy || !original} onClick={update}>{deleted?'Restore bill':'Delete bill'}</button></div>
    </Sheet></div>}
  </main>
}
