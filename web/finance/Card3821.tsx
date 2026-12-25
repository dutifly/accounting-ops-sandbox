import { useState } from 'react'
import type { Action, CardCategory, CardCharge } from '../../contract'
import { readOnly, type Page } from './controls'
import { day, Icon, money, Sheet } from './shared'
import './contractors.css'
import './card3821.css'

const categories:CardCategory[] = [
  'Ask My Accountant',
  'Repairs & Maintenance',
  "Equity: Owner's Draw",
  'Packaging / Shipping Supplies',
  'Shipping & Delivery',
  'Software & Subscriptions',
  'Utilities',
  'Office Supplies',
  'Advertising & Marketing',
]

type FilterKey = 'all' | 'suspense' | 'draw' | 'categorized'

function Badge({category}:{category:CardCategory}) {
  if (category === 'Ask My Accountant') return <span className="card-badge suspense">Ask My Accountant · Suspense</span>
  if (category === "Equity: Owner's Draw") return <span className="card-badge draw">Non-Deductible · Owner&apos;s Draw</span>
  return <span className="card-badge deductible">Deductible Expense (P&amp;L)</span>
}

function Details({store,save,go,charge,auditView}:Page & {charge?:CardCharge,auditView:boolean}) {
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [category,setCategory] = useState<CardCategory>(charge?.category ?? 'Ask My Accountant')
  const [note,setNote] = useState(charge?.resolutionNote ?? '')
  const close = () => go('card-3821')

  async function update(action:Action) {
    setBusy(true)
    setError('')
    try {
      await save(action)
      if (action.type === 'card.reclassify') {
        setCategory(action.category)
        setNote(action.category === 'Ask My Accountant' && !action.note.trim() ? '' : action.note)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save classification.')
    } finally {
      setBusy(false)
    }
  }

  if (auditView || !charge) {
    const audits = [...store.cardAudits].reverse()
    return <div className="fin-site q-dialog tax-detail">
      <Sheet title="Business Card ••3821 audit history" close={close} busy={busy}>
        <h2>Clearbend Business Card ••3821</h2>
        <p>Account-level classification &amp; suspense closeout audit trail</p>
        {!audits.length && <p>No classification changes recorded yet in this stage.</p>}
        {audits.map(entry => <section key={entry.id}>
          <strong>{entry.chargeId} · {entry.merchant}<span>{money(entry.amount)}</span></strong>
          <p>{entry.timestamp} · Edited by {entry.user}</p>
          <p><b>{entry.before}</b> → <b>{entry.after}</b></p>
          <small>{entry.treatment}</small>
          {entry.note && <div className="card-audit-note">{entry.note}</div>}
          <button type="button" className="q-link" onClick={() => go('card-3821#' + entry.chargeId)}>Open {entry.chargeId}</button>
        </section>)}
        <footer><button type="button" className="q-outline" onClick={close}>Done</button></footer>
      </Sheet>
    </div>
  }

  const chargeAudits = [...store.cardAudits.filter(a => a.chargeId === charge.id)].reverse()
  return <div className="fin-site q-dialog tax-detail">
    <Sheet title="Reclassify business card charge" close={close} busy={busy}>
      <h2>{charge.merchant}</h2>
      <p>{charge.id} · {day(charge.date)} · {charge.account}</p>
      <dl>
        <dt>Charge amount</dt><dd><strong>{money(charge.amount)}</strong></dd>
        <dt>Bank feed memo</dt><dd>{charge.bankMemo}</dd>
        <dt>Current account</dt><dd>{charge.accountCode} · {charge.category}</dd>
        <dt>Tax treatment</dt><dd>{charge.taxTreatment}</dd>
      </dl>
      <div className="tax-status" aria-live="polite"><Badge category={charge.category}/></div>
      {!readOnly && <form className="tax-fields" onSubmit={event => {
        event.preventDefault()
        void update({type:'card.reclassify', id:charge.id, category, note})
      }}>
        <label>Accounting category
          <select name="category" aria-label="Accounting category" value={category}
            onChange={e => setCategory(e.target.value as CardCategory)}>
            {categories.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label>Resolution / audit note
          <textarea name="note" aria-label="Resolution / audit note" rows={3}
            placeholder="Document business purpose, receipt reference, or owner draw basis"
            value={note} onChange={e => setNote(e.target.value)}/>
        </label>
        <button className="q-primary" disabled={busy}>Save classification</button>
        {charge.category !== 'Ask My Accountant' && <button type="button" className="q-outline" disabled={busy}
          onClick={() => void update({type:'card.reclassify', id:charge.id, category:'Ask My Accountant', note:''})}>
          Reset to Ask My Accountant
        </button>}
        <button type="button" className="q-link" disabled={busy} onClick={close}>Cancel</button>
      </form>}
      {error && <p role="alert">{error}</p>}
      <h3>Audit history ({chargeAudits.length})</h3>
      {!chargeAudits.length && <p>Original bank feed posting ({day(charge.date)}) · {charge.initialCategory}.</p>}
      {chargeAudits.map(entry => <section key={entry.id}>
        <strong>{entry.timestamp}<span>{entry.user}</span></strong>
        <p><b>{entry.before}</b> → <b>{entry.after}</b></p>
        <small>{entry.treatment}</small>
        {entry.note && <div className="card-audit-note">{entry.note}</div>}
      </section>)}
      <footer><button type="button" className="q-outline" disabled={busy} onClick={close}>Done</button></footer>
    </Sheet>
  </div>
}

export default function Card3821({store,save,go,selected}:Page & {selected:string}) {
  const [filter,setFilter] = useState<FilterKey>('all')
  const [query,setQuery] = useState('')
  const charges = store.cardCharges
  const suspenseCharges = charges.filter(c => c.category === 'Ask My Accountant')
  const drawCharges = charges.filter(c => c.category === "Equity: Owner's Draw")
  const businessCharges = charges.filter(c => c.category !== 'Ask My Accountant' && c.category !== "Equity: Owner's Draw")

  const sum = (rows:CardCharge[]) => rows.reduce((acc, row) => acc + row.amount, 0)
  const suspenseTotal = sum(suspenseCharges)
  const drawTotal = sum(drawCharges)
  const businessTotal = sum(businessCharges)
  const totalSpend = sum(charges)

  const pool = filter === 'suspense'
    ? suspenseCharges
    : filter === 'draw'
      ? drawCharges
      : filter === 'categorized'
        ? businessCharges
        : charges

  const term = query.trim().toLowerCase()
  const visible = pool.filter(c => !term || [
    c.id, c.date, day(c.date), c.merchant, c.bankMemo, c.category, c.accountCode,
    c.taxTreatment, c.resolutionNote, money(c.amount), (c.amount / 100).toFixed(2),
  ].some(v => v.toLowerCase().includes(term)))

  const current = charges.find(c => c.id === selected)
  const auditView = selected === 'audit'

  const tabs:[FilterKey,string,number][] = [
    ['all', 'All Card ••3821 Charges', charges.length],
    ['suspense', 'Ask My Accountant', suspenseCharges.length],
    ['draw', "Owner's Draw", drawCharges.length],
    ['categorized', 'Categorized', businessCharges.length],
  ]

  return <div className="q-tax card-3821">
    <div className="q-title">
      <h1>Business Card ••3821</h1>
      <span>Clearbend Business Card · December 2026 Year-End Close</span>
      <button className="q-link" onClick={() => go('accounts')}>Chart of accounts</button>
      <button className="q-outline" onClick={() => go('card-3821#audit')}>Audit history ({store.cardAudits.length})</button>
    </div>
    <div className="tax-deadline">
      <b>Year-end suspense closeout cutoff: Dec 10, 2026</b>
      <span>Clear Ask My Accountant (6990) before delivering 2026 books to tax CPA</span>
    </div>
    <div className="tax-cards">
      <div className={'q-card' + (suspenseTotal === 0 ? ' card-cleared' : '')}>
        Ask My Accountant (6990)
        <strong>{money(suspenseTotal)}</strong>
        <small>{suspenseCharges.length} {suspenseCharges.length === 1 ? 'uncategorized charge' : 'uncategorized charges'}</small>
      </div>
      <div className="q-card">
        Equity: Owner&apos;s Draw (3100)
        <strong>{money(drawTotal)}</strong>
        <small>{drawCharges.length} personal / unsubstantiated {drawCharges.length === 1 ? 'charge' : 'charges'} · Non-deductible (IRC §262)</small>
      </div>
      <div className="q-card">
        Deductible Business Charges (Dec 2026)
        <strong>{money(businessTotal)}</strong>
        <small>{businessCharges.length} categorized {businessCharges.length === 1 ? 'charge' : 'charges'}</small>
      </div>
      <div className="q-card">
        December 2026 Card ••3821 Total
        <strong>{money(totalSpend)}</strong>
        <small>{charges.length} posted transactions · Statement closes Dec 31, 2026</small>
      </div>
    </div>
    <section className="q-card">
      <nav className="q-tabs card-filters" aria-label="Card charge filter">
        {tabs.map(([key,label,count]) => <button key={key}
          aria-current={filter === key ? 'page' : undefined}
          onClick={() => setFilter(key)}>{label} ({count})</button>)}
      </nav>
      <div className="q-tools">
        <label className="q-find">
          <Icon name="search"/>
          <input type="search" aria-label="Find a card charge"
            placeholder="Find by Txn ID, merchant, category, memo, or amount"
            value={query} onChange={e => setQuery(e.target.value)}/>
        </label>
        <span>Clearbend Business Card ••3821 · Accrual basis</span>
      </div>
      <div className="q-scroll">
        <table aria-label="Business Card 3821 transactions">
          <thead>
            <tr>
              <th>Date</th>
              <th>Txn ID</th>
              <th>Merchant &amp; Bank Feed Memo</th>
              <th>Category &amp; Account</th>
              <th>Tax Treatment</th>
              <th className="q-num">Amount</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(charge => {
              const open = () => go('card-3821#' + charge.id)
              return <tr className="q-click" key={charge.id} onClick={open}>
                <td>{day(charge.date)}</td>
                <td><span className="card-code">{charge.id}</span></td>
                <td>
                  <button className="q-payee">{charge.merchant}</button>
                  <small>{charge.bankMemo}</small>
                  {charge.resolutionNote && <small>Note: {charge.resolutionNote}</small>}
                </td>
                <td>
                  <strong>{charge.category}</strong>
                  <small>Acct {charge.accountCode}</small>
                </td>
                <td><Badge category={charge.category}/></td>
                <td className="q-num">{money(charge.amount)}</td>
                <td>
                  <button className="q-link" aria-label={'Reclassify ' + charge.id}>
                    {charge.category === 'Ask My Accountant' ? 'Reclassify' : 'Review'}
                  </button>
                </td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
      {!visible.length && <p className="q-empty">No matching Business Card ••3821 charges</p>}
      <div className="q-foot">
        {visible.length} of {charges.length} card charges
        <span>Personal or unsubstantiated retail charges past the Dec 10 cutoff post to 3100 Equity: Owner&apos;s Draw.</span>
      </div>
    </section>
    {(current || auditView) && <Details key={selected} charge={current} auditView={auditView} store={store} save={save} go={go}/>}
  </div>
}
