import { useState } from 'react'
import type { Expense } from '../../contract'
import { Bills, billTotal } from './Bills'
import { Attachments } from './Documents'
import { asOf, day, ExportCsv, Icon, money, Sheet } from './shared'
import { categories, kind, monthOf, months } from './ledger'
import { Glyph, Menu, NewMenu, matches, readOnly, type Page } from './controls'

function Category({expense,value,change,full=false,disabled=false}:{
  expense:Expense,value:string,change:(v:string)=>void,full?:boolean,disabled?:boolean
}) {
  return readOnly ? <span>{value}</span> :
    <select aria-label={'Category '+expense.reference} value={value} disabled={disabled} onChange={e=>change(e.target.value)}>
      {categories.map(c=><option key={c} value={c}>{c}{full?' — '+kind(c):''}</option>)}
    </select>
}

const sum = (rows:Expense[]) => money(rows.reduce((n,e)=>n+e.amount,0))
function Export({rows}:{rows:Expense[]}) {
  return <ExportCsv name="Cloud Ledger-Expenses" columns={['Date','Type','No.','Payee','Category','Memo','Total','Receipt']}
    rows={rows.map(e=>[e.date,e.method==='Check'||e.method==='Team expense'?e.method:'Expense',e.reference,e.payee,e.category,e.memo,e.amount,e.attachment?'Attached':'Missing receipt'])}/>
}

export function Register({store,go,save,filter='',vendor}:Page & {filter?:string,vendor?:string}) {
  const [period,setPeriod] = useState('')
  const [category,setCategory] = useState('')
  const [receipt,setReceipt] = useState('')
  const [query,search] = useState('')
  const [oldest,sort] = useState(false)
  const [checked,select] = useState<string[]>([])
  const [busy,setBusy] = useState(false)
  const rows = store.expenses.filter(e=>(!period||monthOf(e)===period)&&(!category||category===e.category)
    && (!receipt || (receipt==='missing' ? !e.attachment : !!e.attachment))
    && matches(e,query)
    && (!vendor || e.vendorId===vendor) && (!filter || e.method===filter)).sort((a,b)=>(oldest?1:-1)*a.date.localeCompare(b.date))
  const missingCount = rows.filter(e=>!e.attachment).length
  const selected = rows.filter(e=>checked.includes(e.id))
  async function update(items:Expense[],category:string) {
    setBusy(true)
    try {
      for (const e of items) if (category!==e.category) await save({type:'expense.category',id:e.id,revision:e.revision,category})
      select([])
    } catch { /* The store banner shows validation and revision errors. */ }
    finally {setBusy(false)}
  }
  return <>
    <div className="q-title">
      <h1>{vendor?'Transaction List':'Expenses'}</h1>
      <span>{rows.length} transactions</span><b>{sum(rows)}</b>
      {!readOnly && <NewMenu go={go}/>}
    </div>
    <section className="q-card">
      <div className="q-tools">
        <Menu label="Batch actions  ▾" style="q-outline" side="left">
          <strong>{selected.length} selected</strong>
          <Export rows={selected}/>
          {!readOnly && <><strong>Categorize as</strong>{categories.map(c=>
            <button key={c} disabled={!selected.length||busy} onClick={()=>update(selected,c)}>{c}</button>)}</>}
        </Menu>
        <select aria-label="Filter" value={period} onChange={e=>setPeriod(e.target.value)}>
          <option value="">All dates</option>{Array.from(new Set([...months,...store.expenses.map(monthOf)])).map(m=><option key={m}>{m}</option>)}
        </select>
        <select aria-label="Category filter" value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
        </select>
        <select aria-label="Receipt filter" value={receipt} onChange={e=>setReceipt(e.target.value)}>
          <option value="">All receipts</option>
          <option value="missing">Missing receipt ({missingCount})</option>
          <option value="attached">Has receipt</option>
        </select>
        <label className="q-find"><Icon name="search"/><input type="search" placeholder="Find by payee or text" aria-label="Find by payee or text" value={query} onChange={e=>search(e.target.value)}/></label>
        <button title="Print" aria-label="Print" onClick={()=>window.print()}><Glyph name="print"/></button>
        <Export rows={rows}/>
      </div>
      {filter && <button className="q-link" onClick={()=>go('expenses')}>{filter} · Clear filter ×</button>}
      <div className="q-scroll">
        <table aria-label="Expenses" className="q-register"><thead><tr>
          <th><input aria-label="Select all" type="checkbox" checked={!!rows.length&&selected.length===rows.length}
            onChange={e=>select(e.target.checked?rows.map(r=>r.id):[])}/></th>
          <th aria-sort={oldest?'ascending':'descending'}><button onClick={()=>sort(!oldest)}>DATE {oldest?'▴':'▾'}</button></th>
          <th>Type</th><th>No.</th><th>Payee</th><th>Category</th><th>Memo</th><th className="q-num">Total</th><th>Receipt</th><th>Action</th>
        </tr></thead><tbody>
          {rows.map(e=>{
            const path = 'expenses/'+e.id
            const doc = e.attachment ? store.documents.find(d=>d.id===e.attachment) : undefined
            return <tr key={e.id}>
              <td><input type="checkbox" aria-label={'Select '+e.reference} checked={checked.includes(e.id)}
                onChange={v=>select(v.target.checked?[...checked,e.id]:checked.filter(id=>id!==e.id))}/></td>
              <td>{e.date.slice(5).replace('-','/')}/{e.date.slice(0,4)}</td><td>{e.method==='Check'||e.method==='Team expense'?e.method:'Expense'}</td>
              <td><button className="q-link" onClick={()=>go(path)}>{e.reference}</button></td>
              <td><button className="q-payee" onClick={()=>go('vendors/'+e.vendorId)}>{e.payee}</button></td>
              <td><Category expense={e} value={e.category} disabled={busy} change={c=>update([e],c)}/></td>
              <td className="q-muted">{e.memo}</td><td className="q-num">{money(e.amount)}</td>
              <td>{e.attachment
                ? <span className="q-receipt attached" title={doc?.name ?? e.attachment}>
                    {e.receiptSource ? `Attached · ${e.receiptSource}` : 'Attached'}
                  </span>
                : <button className="q-receipt missing" onClick={()=>go(path)}>Missing receipt</button>}</td>
              <td><div className="q-actions">
                <button className="q-link" onClick={()=>go(path)}>View/Edit</button>
                {vendor ? <button className="q-link" onClick={()=>go(path+'/audit')}>Audit history</button> :
                  <Menu label="▾" title={'Actions '+e.reference}>
                    <button onClick={()=>go(path)}>View/Edit</button><button onClick={()=>go(path+'/audit')}>Audit history</button>
                  </Menu>}
              </div></td>
            </tr>
          })}
        </tbody></table>
        {!rows.length && <p className="q-empty">No matching transactions</p>}
      </div>
      <div className="q-foot">{selected.length ? selected.length+' selected · '+sum(selected) : rows.length+' transactions'}<strong>Total &nbsp; {sum(rows)}</strong></div>
    </section>
  </>
}

export function Vendors({id,...props}:Page & {id?:string}) {
  const {store,go} = props
  const v = store.vendors.find(item=>item.id===id)
  if (v && store.bills.some(b=>b.vendorId===id)) return <>
    <Bills {...props} vendor={v} filter={location.hash.slice(1)}/>
    {store.expenses.some(e=>e.vendorId===v.id) && <Register {...props} vendor={v.id}/>}
  </>
  if (v) return <>
    <div className="q-title"><h1>{v.name}</h1><button className="q-link" onClick={()=>go('vendors')}>All vendors</button></div>
    <section className="q-card q-contact"><strong>{v.email}</strong><p>Vendor notes · {v.notes}</p></section>
    <Register {...props} vendor={v.id}/>
  </>
  function view(id:string) {
    go(store.contractors.some(c=>c.id===id) ? 'contractors#'+id : 'vendors/'+id)
  }
  const unpaid = billTotal(store.bills,'balance')
  const overdue = billTotal(store.bills.filter(b=>b.due<asOf),'balance')
  const paid = billTotal(store.bills.filter(b=>b.status==='Paid'),'amount') + store.expenses.reduce((n,e)=>n+e.amount,0)
  return <>
    <div className="q-title"><h1>Vendors</h1>
      {store.contractors.length > 0 && <button className="q-primary q-review" onClick={()=>go('contractors')}>Prepare 1099s</button>}</div>
    <div className="q-bar">{['Unbilled','Unpaid','Overdue','Paid in last 90 days'].map((label,i)=>
      <div key={label}><b>{money([0,unpaid,overdue,paid][i])}</b>{label}</div>)}</div>
    <section className="q-card q-scroll"><table><thead><tr><th>Vendor</th><th>Email</th><th>Open balance</th><th>Action</th></tr></thead>
      <tbody>{store.vendors.map(v=><tr key={v.id}><td><button className="q-link" onClick={()=>view(v.id)}>{v.name}</button></td><td>{v.email}</td>
        <td>{money(billTotal(store.bills.filter(b=>b.vendorId===v.id),'balance'))}</td>
        <td><button className="q-link" onClick={()=>view(v.id)}>View transactions</button></td></tr>)}</tbody></table></section>
  </>
}

export function ExpenseSheet({expense:e,store,go,save}:Page & {expense:Expense}) {
  const [category,change] = useState(e.category)
  const [revision,setRevision] = useState(e.revision)
  const [receiptFile,setReceiptFile] = useState('')
  const [receiptSource,setReceiptSource] = useState('Work Webmail')
  const [journal,show] = useState(false)
  const [busy,setBusy] = useState(false)
  const [status,setStatus] = useState('')
  function close(){go('expenses')}
  async function attachReceipt(attachment:string, source?:string) {
    setBusy(true)
    try {
      await save({type:'expense.attachment',id:e.id,revision,attachment,...(source?{source}:{})})
      setRevision(r=>r+1)
      setReceiptFile('')
      setStatus(attachment ? 'Receipt attached' : 'Receipt removed')
    } catch (error) {setStatus(error instanceof Error?error.message:'Could not update receipt.')}
    finally {setBusy(false)}
  }
  async function submit(exit:boolean) {
    setBusy(true)
    try {
      if (category!==e.category) {
        await save({type:'expense.category',id:e.id,revision,category})
        setRevision(r=>r+1)
      }
      if (exit) close()
      else setStatus('Expense saved')
    } catch (error) {setStatus(error instanceof Error?error.message:'Could not save expense.')}
    finally {setBusy(false)}
  }
  return <main className="qbo q-ui q-sheet">
    <div className="q-upper">
      <header><Glyph name="clock"/><h1>Expense</h1><span>Ref no. {e.reference}</span>
        <div className="q-amount"><small>Amount</small>{money(e.amount)}</div>
        <Menu label="?" title="Help" style="q-help"><p>Review the invoice, then choose the appropriate account under Category details.</p></Menu>
        <button aria-label="Close" onClick={close}><Icon name="close"/></button></header>
      <div className="q-fields">{[['Payee',e.payee],['Payment account',e.account],['Payment date',day(e.date)],['Payment method',e.method],['Ref no.',e.reference]].map(([name,value])=>
        <label key={name}>{name}<input readOnly value={value}/></label>)}</div>
    </div>
    <div className="q-body">
      <details open><summary>Category details</summary>
        <div className="q-scroll"><table><thead><tr><th>#</th><th>Category</th><th>Description</th><th className="q-num">Amount</th><th/></tr></thead>
          <tbody><tr><td>1</td><td><Category full expense={e} value={category} change={c=>{change(c);setStatus('')}} disabled={busy}/></td>
            <td>{e.description}</td><td className="q-num">{money(e.amount)}</td><td>
              <button aria-label="Line audit history" title="Audit history" onClick={()=>go('expenses/'+e.id+'/audit')}><Glyph name="clock"/></button></td></tr></tbody>
        </table></div>
        <div className="q-total">Total <strong>{money(e.amount)}</strong></div>
      </details>
      <div className="q-bottom"><label>Memo<textarea readOnly rows={4} value={e.memo}/></label>
        <section>
          <strong>Attachments</strong>
          {e.attachment ? <>
            <Attachments store={store} ids={[e.attachment]}/>
            <div className="q-receipt-meta">
              {e.receiptSource && <span className="q-receipt attached">Matched from {e.receiptSource}</span>}
              {!readOnly && <button type="button" className="q-link" disabled={busy} onClick={()=>attachReceipt('')}>Remove</button>}
            </div>
          </> : <div className="q-attach-box">
            <p className="q-muted">No receipt attached</p>
            {!readOnly && <div className="q-attach-form">
              <input aria-label="Receipt filename" placeholder="Receipt filename or document ID (e.g. Receipt.pdf)"
                value={receiptFile} disabled={busy} onChange={ev=>setReceiptFile(ev.target.value)}/>
              <select aria-label="Receipt source" value={receiptSource} disabled={busy} onChange={ev=>setReceiptSource(ev.target.value)}>
                <option value="Work Webmail">Work Webmail</option>
                <option value="Document Vault">Document Vault</option>
                <option value="Uploaded file">Uploaded file</option>
              </select>
              <button type="button" className="q-outline" disabled={busy || !receiptFile.trim()}
                onClick={()=>attachReceipt(receiptFile.trim(), receiptSource)}>Attach receipt</button>
            </div>}
          </div>}
        </section></div>
      {status && <p role="status">{status}</p>}
    </div>
    <footer><button className="q-outline" onClick={close}>Cancel</button>
      <div><button onClick={()=>window.print()}>Print</button> |
        <Menu label="More" side="up">
          <button onClick={()=>go('expenses/'+e.id+'/audit')}>Audit history</button>
          <button onClick={()=>show(true)}>Transaction journal</button>
        </Menu></div>
      <div>{!readOnly && <><button disabled={busy} onClick={()=>submit(false)}>Save</button>
        <button className="q-primary" disabled={busy} onClick={()=>submit(true)}>Save and close</button></>}</div>
    </footer>
    {journal && <div className="fin-site q-dialog"><Sheet title="Transaction journal" close={()=>show(false)}>
      <p>{e.reference} · {day(e.date)}</p><dl><dt>Debit · {category}</dt><dd>{money(e.amount)}</dd>
        <dt>Credit · {e.account}</dt><dd>{money(e.amount)}</dd></dl>
    </Sheet></div>}
  </main>
}

export function Audit({store,expense,go,journal}:Page & {expense?:Expense,journal:boolean}) {
  const [compare,toggle] = useState(false)
  const rawEvents = store.audits.filter(a=>(!expense||a.expenseId===expense.id)&&(!compare||a.event==='Edited'||a.event==='Deleted'))
  const events = expense ? rawEvents : [...rawEvents].reverse()
  if (journal) return <><div className="q-title"><h1>Transaction journal</h1></div>
    <section className="q-card q-scroll"><table><thead><tr><th>Reference</th><th>Debit</th><th>Credit</th><th>Amount</th></tr></thead>
      <tbody>{store.journalEntries?.map(row=><tr key={row.id}><td>{row.reference} · {day(row.date)} · {row.kind} {row.contact} {row.memo}</td>
        <td>{row.debit}</td><td>{row.credit}</td><td>{money(row.amount)}</td></tr>)}
        {store.expenses.map(e=><tr key={e.id}><td><button className="q-link" onClick={()=>go('expenses/'+e.id)}>{e.reference}</button></td>
        <td>{e.category}</td><td>{e.account}</td><td>{money(e.amount)}</td></tr>)}</tbody></table></section></>
  return <>
    <div className="q-title"><h1>{expense ? 'Audit History' : 'Audit Log'}</h1>
      {expense && <><span>Expense · {expense.reference}</span><button className="q-link" onClick={()=>go('expenses/'+expense.id)}>← Back to Expense</button></>}
    </div>
    <section className="q-card">
      <nav className="q-tabs">{['Show all','Compare changes'].map((name,i)=>
        <button key={name} aria-current={compare===!!i?'page':undefined} onClick={()=>toggle(!!i)}>{name}</button>)}</nav>
      <div className="q-scroll"><table className="q-audit"><thead><tr>
        {['Date Changed','User','Event','Name','Date','Amount','Before → After'].map(t=><th key={t}>{t}</th>)}
      </tr></thead><tbody>{events.map(a=>{
        if (a.billId) {
          return <tr key={a.id}><td>{a.timestamp}</td><td>{a.user}</td><td><span className={'q-status '+a.event}>{a.event}</span></td>
            <td>{a.payee}<br/><button className="q-link" onClick={()=>go('bills/'+a.billId)}>{a.reference ?? a.billId}</button></td>
            <td>{a.date ? day(a.date) : '—'}</td><td className="q-num">{a.amount != null ? money(a.amount) : '—'}</td>
            <td>{a.before && <><del>{a.before}</del> → </>}<ins>{a.after}</ins></td></tr>
        }
        const e = store.expenses.find(e=>e.id===a.expenseId)!
        return <tr key={a.id}><td>{a.timestamp}</td><td>{a.user}</td><td><b>{a.event}</b></td>
          <td>{e.payee}<br/><button className="q-link" onClick={()=>go('expenses/'+e.id)}>{e.reference}</button></td>
          <td>{day(e.date)}</td><td className="q-num">{money(e.amount)}</td>
          <td>{a.field ?? 'Category'}: {a.before && <><del>{a.before}</del> → </>}<ins>{a.after}</ins></td></tr>
      })}</tbody></table></div>
      {!events.length && <p className="q-empty">No changes to compare</p>}
    </section>
  </>
}
