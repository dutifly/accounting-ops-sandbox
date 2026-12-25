import { SiteIcon } from '../SiteIcon'
import { useEffect, useRef, useState } from 'react'
import type { AppProps, Order, Payout, PurchaseOrder, Refund, ShippingAddress, Store } from '../../contract'
import { account, asOf } from '../finance/shared'
import './shopify.css'

function formatAddr(addr: ShippingAddress) {
  return [addr.address1, addr.address2, `${addr.city}, ${addr.state} ${addr.zip}`].filter(Boolean).join(', ')
}

const sections = {
  orders: { label: 'Orders', icon: 'M4 12 7 4h10l3 8v7H4z M4 12h5l1 3h4l1-3h5' },
  returns: { label: 'Returns', icon: 'M8 5 3 10l5 5 M4 10h11a5 5 0 0 1 0 10h-4' },
  refunds: { label: 'Refunds', icon: 'M4 14V6h16v12h-6 M4 10h16 M10 17H3m3-3-3 3 3 3' },
  payouts: { label: 'Payouts', icon: 'M3 9l9-6 9 6H3z M4 20h16M6 12v5m6-5v5m6-5v5' },
  'purchase-orders': { label: 'Purchase orders', icon: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2Z M9 12h6 M9 16h4' },
}
type Section = keyof typeof sections
type StandardSection = Exclude<Section, 'purchase-orders'>
// The list, record and related record share filters, including after a refresh.
function route() {
  const [path, query] = (location.hash.slice(1) || location.pathname.slice('/shopify/'.length)).split('?')
  const [name, id, related] = path.split('/')
  const section: Section = Object.hasOwn(sections, name) ? name as Section : 'orders'
  return { section, id, related, params: new URLSearchParams(query) }
}
function suffix(params: URLSearchParams) {
  return params.size ? '?' + params.toString() : ''
}
type FilterProps = {params: URLSearchParams, change: (values: Record<string, string>) => void}
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = (cents: number) => dollars.format(cents / 100)
const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const ids = new Intl.Collator('en-US', { numeric: true })
const date = (iso: string) => dates.format(new Date(iso))
const fieldName = {orders: 'Payment', returns: 'Return status', refunds: 'Refund status', payouts: 'Status'}
const monday = new Date(asOf)
monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7)

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
}
function Badge({ value }: { value: string }) {
  return <span className="sp-badge" data-value={value}>{value}</span>
}

export default function App({ store, save }: AppProps) {
  const [{ section, id, related, params }, setRoute] = useState(route)
  const returnToSearch = useRef(false)
  function focusSearch() {
    const input = document.querySelector<HTMLInputElement>('.sp-search input')
    if (input) input.focus()
    else {
      returnToSearch.current = true
      location.hash = route().section
    }
  }
  useEffect(() => {
    if (returnToSearch.current && !id) {
      returnToSearch.current = false
      document.querySelector<HTMLInputElement>('.sp-search input')?.focus()
    }
  }, [id])
  useEffect(() => {
    function onNavigate() {
      setRoute(route())
      window.scrollTo(0, 0)
    }
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        focusSearch()
      }
    }
    window.addEventListener('hashchange', onNavigate)
    window.addEventListener('keydown', onShortcut)
    return () => {
      window.removeEventListener('hashchange', onNavigate)
      window.removeEventListener('keydown', onShortcut)
    }
  }, [])
  function change(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const path = [section, id, related].filter(Boolean).join('/')
    history.replaceState(history.state, '', '#' + path + suffix(next))
    setRoute(route())
  }
  const isPurchaseOrders = section === 'purchase-orders'
  const fromPayouts = section === 'payouts'
  const record = related || id
  const showPayout = !isPurchaseOrders && (related ? !fromPayouts : fromPayouts)
  const payout = showPayout ? store.payouts.find(row => row.id === record) : undefined
  const order = !isPurchaseOrders && !showPayout ? store.orders.find(row => row.id === '#' + record) : undefined
  const purchaseOrder = isPurchaseOrders && id && !related
    ? (store.purchaseOrders ?? []).find(po => po.poNumber === id || po.id === id)
    : undefined
  const parentParams = new URLSearchParams(params)
  if (!related || showPayout) parentParams.delete('tx')
  const parent = '#' + section + (related ? '/' + id : '') + suffix(parentParams)
  const parentLabel = related ? (fromPayouts ? id : '#' + id) : sections[section].label
  function crossLink(target: string) {
    if (related && target === id) return parent
    if (related) return (showPayout ? '#payouts/' : '#orders/') + related + '/' + target
    return '#' + section + '/' + id + '/' + target + suffix(params)
  }
  const unfulfilledCount = store.orders.filter(o => o.fulfillment === 'Unfulfilled').length
  const openPoCount = (store.purchaseOrders ?? []).filter(po => po.status !== 'Received').length
  return <div className="sp-admin">
    <header className="sp-header">
      <span className="sp-brand">
        <SiteIcon id="shopify" size={30}/>Store Admin
      </span>
      <button type="button" className="sp-topbar-search" onClick={focusSearch}>
        <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6"/>
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>
      <span className="sp-shop">
        <span className="sp-bell" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.7 21a2 2 0 0 1-3.4 0"/>
          </svg>
        </span>
        <b>PT</b>
        <span>Pine &amp; Trail</span>
      </span>
    </header>
    <div className="sp-layout">
      <nav aria-label="Store Admin">
        {(Object.keys(sections) as Section[]).map(name =>
          <a key={name} href={'#' + name} aria-current={section === name ? 'page' : undefined}>
            <Icon path={sections[name].icon}/>
            <span>{sections[name].label}</span>
            {name === 'orders' && unfulfilledCount > 0 && <small className="sp-nav-pill">{unfulfilledCount}</small>}
            {name === 'purchase-orders' && openPoCount > 0 && <small className="sp-nav-pill">{openPoCount}</small>}
          </a>)}
        <div className="sp-nav-group" aria-hidden="true">
          <span>Sales channels</span>
          <div><i className="sp-dot sp-dot--green"/>Online Store</div>
        </div>
        <div className="sp-nav-group" aria-hidden="true">
          <span>Apps</span>
          <div><i className="sp-dot sp-dot--teal"/>Shipping Desk</div>
        </div>
      </nav>
      <main>
        {id ? <>
          <a className="sp-back" href={parent}><Icon path="M15 5l-7 7 7 7"/>{parentLabel}</a>
          {purchaseOrder ? <PurchaseOrderDetails key={purchaseOrder.poNumber} po={purchaseOrder} save={save}/> :
            order ? <OrderDetails key={order.id} {...{ order, store, save, crossLink }}/> :
              payout ? <PayoutDetails {...{ payout, crossLink, params, change }}/> : <p>Record not found.</p>}
        </> : isPurchaseOrders
          ? <PurchaseOrdersList store={store} params={params} change={change}/>
          : <Records {...{ section: section as StandardSection, store, params, change }}/>}
      </main>
    </div>
  </div>
}

type Row = {
  id: string
  target: string
  date: string
  status: string
  text: string[]
  terms: string[]
  amount: number
  fulfillment?: string
}

function list(section: StandardSection, store: Store): { columns: string[], rows: Row[] } {
  const orders = new Map(store.orders.map(order => [order.id, order]))
  const link = (id: string) => '#' + section + '/' + id.replace(/^#/, '')
  switch (section) {
    case 'orders': return {
      columns: ['Customer', 'Shipping address', 'Items'],
      rows: store.orders.map(o => ({
        ...o, target: link(o.id), status: o.payment, text: [o.customer, formatAddr(o.shippingAddress), String(o.qty)],
        terms: [o.email, o.item, o.sku, o.transactionId, o.customerId, o.payoutId ?? '', o.shippingAddress.name,
          o.shippingAddress.address1, o.shippingAddress.address2, o.shippingAddress.city,
          o.shippingAddress.state, o.shippingAddress.zip],
        amount: o.total,
      })),
    }
    case 'returns': return {
      columns: ['Order', 'Customer', 'Reason'],
      rows: store.returns.map(r => {
        const o = orders.get(r.orderId)
        return { ...r, target: link(r.orderId), text: [r.orderId, o?.customer ?? '', r.reason],
          terms: [o?.email ?? '', o?.sku ?? ''], amount: 0 }
      }),
    }
    case 'refunds': return {
      columns: ['Order', 'Customer', 'Method'],
      rows: store.refunds.map(r => ({
        ...r, target: link(r.orderId), text: [r.orderId, orders.get(r.orderId)?.customer ?? '', r.method],
        terms: [r.note, r.payoutId ?? ''],
      })),
    }
    case 'payouts': return {
      columns: ['Gross', 'Fees', 'Refunds'],
      rows: store.payouts.map(p => ({
        ...p, target: link(p.id), text: [money(p.gross), money(p.fees), money(p.refunds)],
        terms: p.transactions.flatMap(tx => [tx.id, tx.orderId]), amount: p.net,
      })),
    }
  }
}

const pageSize = 25
function Records({ section, store, params, change }: FilterProps & { section: StandardSection, store: Store }) {
  const search = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const page = Math.max(0, (Number.parseInt(params.get('page') ?? '', 10) || 1) - 1)
  const filter = (values: Record<string, string>) => change({ ...values, page: '' })
  const { columns, rows } = list(section, store)
  const statuses = [...new Set(rows.map(row => row.status))]
  const keyword = search.trim().toLowerCase().replaceAll(',', '')
  const matches = rows.filter(row => {
    if ((from && row.date < from) || (to && row.date > to)) return false
    if (status && status !== row.status && status !== row.fulfillment) return false
    if (!keyword) return true
    const terms = [row.id, ...row.text, ...row.terms, row.status, row.fulfillment, row.date]
    if (section !== 'returns') terms.push(money(row.amount))
    return terms.join(' ').toLowerCase().replaceAll(',', '').includes(keyword)
  }).sort((a,b) => b.date.localeCompare(a.date) || ids.compare(b.id, a.id))
  const start = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1)) * pageSize
  const end = Math.min(matches.length, start + pageSize)
  const isPayout = section === 'payouts'
  const isOrders = section === 'orders'
  const unfulfilledTotal = isOrders ? store.orders.filter(o => o.fulfillment === 'Unfulfilled').length : 0
  return <>
    <h1><Icon path={sections[section].icon}/>{sections[section].label}</h1>
    {isPayout && <div className="sp-totals">
      <span>Store Payments</span>
      <strong>{money(matches.reduce((sum, row) => sum + row.amount, 0))}</strong>
      <span>Net · {matches.length} {matches.length === 1 ? 'payout' : 'payouts'} in view</span>
    </div>}
    <div className="sp-panel">
      {isOrders && <div className="sp-view-tabs" role="group" aria-label="Order views">
        <button type="button" aria-pressed={!status} onClick={() => filter({ status: '' })}>All</button>
        <button type="button" aria-pressed={status === 'Unfulfilled'} onClick={() => filter({ status: 'Unfulfilled' })}>
          Unfulfilled <small>{unfulfilledTotal}</small>
        </button>
        <button type="button" aria-pressed={status === 'Fulfilled'} onClick={() => filter({ status: 'Fulfilled' })}>Fulfilled</button>
      </div>}
      <div className="sp-filters">
        <label className="sp-search">
          <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6"/>
          <input type="search" aria-label={'Search ' + section} placeholder={'Search ' + section}
            value={search} onChange={event => filter({q: event.target.value})}/>
        </label>
        {(statuses.length > 1 || section === 'orders') && <select aria-label="Status"
          value={status} onChange={event => filter({status: event.target.value})}>
          <option value="">All statuses</option>
          {statuses.map(value => <option key={value}>{value}</option>)}
          {section === 'orders' && <><option>Fulfilled</option><option>Unfulfilled</option></>}
        </select>}
        <label>From<input type="date" value={from} onChange={event => filter({from: event.target.value})}/></label>
        <label>To<input type="date" value={to} onChange={event => filter({to: event.target.value})}/></label>
        <button onClick={() => filter({from: monday.toISOString().slice(0, 10), to: asOf})}>This week</button>
        {(search || from || to || status) && <button onClick={() => filter({q: '', from: '', to: '', status: ''})}>Clear</button>}
      </div>
      <div className="sp-scroll">
        <table aria-label={sections[section].label}>
          <thead><tr>
            <th>{({ orders: 'Order', payouts: 'Payout', returns: 'Return', refunds: 'Refund' })[section]}</th>
            <th>Date</th>
            {columns.map(label => <th key={label} className={isPayout ? 'sp-money' : ''}>{label}</th>)}
            <th>{fieldName[section]}</th>
            {section === 'orders' && <th>Fulfillment</th>}
            {section !== 'returns' && <th className="sp-money">{isPayout ? 'Net' : 'Amount'}</th>}
          </tr></thead>
          <tbody>
            {matches.slice(start, end).map(row =>
              <tr key={row.id} onClick={event => {
                if (!(event.target as Element).closest('a')) location.hash = row.target + suffix(params)
              }}>
                <td><a href={row.target + suffix(params)}>{row.id}</a></td>
                <td>{date(row.date)}</td>
                {row.text.map((text, i) => <td key={i} className={isPayout ? 'sp-money' : ''}>{text}</td>)}
                <td><Badge value={row.status}/></td>
                {row.fulfillment && <td><Badge value={row.fulfillment}/></td>}
                {section !== 'returns' && <td className="sp-money">{money(row.amount)}</td>}
              </tr>)}
          </tbody>
        </table>
      </div>
      {!matches.length && <p className="sp-empty">
        {from && to && from > to ? 'Choose an end date on or after the start date.' : 'No ' + section + ' match your filters.'}
      </p>}
      {!!matches.length && <footer>
        <span>{start + 1}–{end} of {matches.length}</span>
        <button disabled={!start} onClick={() => change({page: String(start / pageSize)})}>Previous</button>
        <button disabled={end >= matches.length} onClick={() => change({page: String(start / pageSize + 2)})}>Next</button>
      </footer>}
    </div>
  </>
}

type Related = {crossLink: (target: string) => string}
function PayoutDetails({ payout, crossLink, params, change }: FilterProps & Related & { payout: Payout }) {
  const search = params.get('tx') ?? ''
  const query = search.trim().toLowerCase()
  const transactions = payout.transactions.filter(tx =>
    [tx.id, tx.orderId, tx.type, tx.date, money(tx.amount)].some(term => term.toLowerCase().includes(query))
  )
  const total = transactions.reduce((sum, tx) => sum + tx.amount, 0)
  return <>
    <h1>{payout.id} <Badge value={payout.status}/></h1>
    <section className="sp-panel sp-card">
      <h2>Store Payments</h2>
      <p>{date(payout.date)} · {account} · USD</p>
      <dl>
        <dt>Gross amount</dt><dd>{money(payout.gross)}</dd>
        <dt>Fees</dt><dd>{money(-payout.fees || 0)}</dd>
        <dt>Refunds</dt><dd>{money(-payout.refunds || 0)}</dd>
        <dt><strong>Net payout</strong></dt><dd><strong>{money(payout.net)}</strong></dd>
      </dl>
    </section>
    <section className="sp-panel">
      <div className="sp-filters">
        <h2>Transactions ({transactions.length})</h2>
        <label className="sp-search">
          <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6"/>
          <input type="search" value={search} aria-label="Search transactions"
            placeholder="Search transactions or orders" onChange={event => change({tx: event.target.value})}/>
        </label>
      </div>
      <div className="sp-scroll">
        <table aria-label="Payout transactions">
          <thead><tr>
            <th>Order</th><th>Processed</th><th>Transaction</th><th>Type</th><th className="sp-money">Amount</th>
          </tr></thead>
          <tbody>
            {transactions.map(tx => {
              const href = crossLink(tx.orderId.slice(1))
              return <tr key={tx.id} onClick={event => {
                if (!(event.target as Element).closest('a')) location.hash = href
              }}>
                <td><a className="sp-link" href={href}>{tx.orderId}</a></td>
                <td>{date(tx.date)}</td>
                <td>{tx.id}</td>
                <td>{tx.type}</td>
                <td className="sp-money">{money(tx.amount)}</td>
              </tr>
            })}
          </tbody>
          <tfoot>
            <tr><th colSpan={4}>{query ? 'Filtered subtotal' : 'Subtotal before fees'}</th>
              <td className="sp-money">{money(total)}</td></tr>
            {!query && <>
              <tr><th colSpan={4}>Processing fees</th><td className="sp-money">{money(-payout.fees || 0)}</td></tr>
              <tr><th colSpan={4}>Net payout</th><td className="sp-money">{money(total - payout.fees)}</td></tr>
            </>}
          </tfoot>
        </table>
      </div>
      {!transactions.length && <p className="sp-empty">No transactions match your search.</p>}
    </section>
  </>
}

function initials(actor: string) {
  const words = actor.replace(/\(.*?\)/g, '').trim().split(/\s+/)
  return words.slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || 'SY'
}

function OrderDetails({ order, store, save, crossLink }: AppProps & Related & { order: Order }) {
  const returns = store.returns.filter(r => r.orderId === order.id)
  const refunds = store.refunds.filter(r => r.orderId === order.id)
  const unitPrice = Math.round(order.total / order.qty)
  const deliveryNote = order.timeline.map(event => event.message.match(/^Added order note: "(.+)"/)?.[1]).filter(Boolean).at(-1)
  return <>
    <div className="sp-order-head">
      <h1>{order.id} <Badge value={order.payment}/> <Badge value={order.fulfillment}/></h1>
      <p className="sp-order-sub">{order.createdAt || date(order.date)} · Online Store</p>
    </div>
    <div className="sp-detail">
      <div>
        <section className="sp-panel sp-card">
          <div className="sp-card-head">
            <h2><Badge value={order.fulfillment}/> <span>({order.qty})</span></h2>
            <span className="sp-loc-tag">Austin Warehouse</span>
          </div>
          <div className="sp-line-item">
            <span className="sp-thumb" aria-hidden="true">
              <Icon path="M4 12 7 4h10l3 8v7H4z M4 12h5l1 3h4l1-3h5"/>
            </span>
            <div className="sp-line-meta">
              <strong>{order.item}</strong>
              <span>SKU: {order.sku}</span>
            </div>
            <div className="sp-line-price">
              <span>{money(unitPrice)} × {order.qty}</span>
              <strong>{money(order.total)}</strong>
            </div>
          </div>
        </section>
        <section className="sp-panel sp-card">
          <h2><Badge value={order.payment}/></h2>
          <dl>
            <dt>Subtotal ({order.qty} {order.qty === 1 ? 'item' : 'items'})</dt><dd>{money(order.total)}</dd>
            <dt>Transaction</dt><dd>{order.transactionId}</dd>
            <dt>Payment method</dt><dd>{order.method}</dd>
            <dt><strong>Total</strong></dt><dd><strong>{money(order.total)}</strong></dd>
            <dt>Payout</dt><dd>{order.payoutId ?
              <a className="sp-link" href={crossLink(order.payoutId)}>{order.payoutId}</a> : 'Not yet paid out'}</dd>
          </dl>
        </section>
        {order.timeline?.length > 0 && <section className="sp-panel sp-card">
          <h2>Timeline</h2>
          <ol className="sp-timeline">
            {order.timeline.map(event => <li key={event.id}>
              <span className="sp-avatar" aria-hidden="true">{initials(event.actor)}</span>
              <div className="sp-timeline-body">
                <div className="sp-timeline-head">
                  <strong>{event.actor}</strong>
                  <time>{event.timestamp}</time>
                </div>
                <p>{event.message}</p>
              </div>
            </li>)}
          </ol>
        </section>}
        {returns.map(r => <section className="sp-panel sp-card" key={r.id}>
          <h2>Return {r.id} <Badge value={r.status}/></h2>
          <p>{date(r.date)}</p>
          <dl>
            <dt>Quantity</dt><dd>{r.qty}</dd>
            <dt>Reason</dt><dd>{r.reason}</dd>
          </dl>
        </section>)}
        {refunds.map(refund => <Transaction key={refund.id} refund={refund} crossLink={crossLink}/>)}
      </div>
      <div>
        <section className="sp-panel sp-card">
          <h2>Notes</h2>
          <p>{deliveryNote || 'No order notes'}</p>
        </section>
        <section className="sp-panel sp-card">
          <h2>Customer</h2>
          <p className="sp-cust-name">{order.customer}</p>
          <span className="sp-cust-id">{order.customerId}</span>
          <div className="sp-subblock">
            <h3>Contact information</h3>
            <span>{order.email}</span>
          </div>
          <ShippingAddressBlock key={order.id + order.shippingAddress.name + formatAddr(order.shippingAddress)} order={order} save={save}/>
        </section>
      </div>
    </div>
  </>
}

function ShippingAddressBlock({ order, save }: { order: Order; save: AppProps['save'] }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<ShippingAddress>(order.shippingAddress)
  const [saving, setSaving] = useState(false)
  const canEdit = order.fulfillment === 'Unfulfilled' && !document.documentElement.dataset.readOnly
  const addr = order.shippingAddress
  return <div className="sp-subblock">
    <div className="sp-card-head">
      <h3>Shipping address</h3>
      {canEdit && !editing && <button type="button" className="sp-edit-btn" onClick={() => { setDraft(addr); setEditing(true) }}>Edit</button>}
    </div>
    {!editing ? <address className="sp-address">
      <strong>{addr.name}</strong>
      <span>{addr.address1}</span>
      {addr.address2 && <span>{addr.address2}</span>}
      <span>{addr.city}, {addr.state} {addr.zip}</span>
      <span>{addr.country}</span>
    </address> : <form className="sp-address-form" onSubmit={async event => {
      event.preventDefault()
      if (saving) return
      setSaving(true)
      try {
        await save({ type: 'order.address', id: order.id, shippingAddress: draft })
        setEditing(false)
      } catch {
        // Shared shell banner displays validation errors.
      } finally {
        setSaving(false)
      }
    }}>
      <label>Recipient<input value={draft.name} disabled={saving} required maxLength={80}
        onChange={e => setDraft({ ...draft, name: e.target.value })}/></label>
      <label>Street address<input value={draft.address1} disabled={saving} required maxLength={80}
        onChange={e => setDraft({ ...draft, address1: e.target.value })}/></label>
      <label>Apt, suite, etc. (optional)<input value={draft.address2} disabled={saving} maxLength={40}
        placeholder="e.g. Apt 4B" onChange={e => setDraft({ ...draft, address2: e.target.value })}/></label>
      <div className="sp-address-row">
        <label>City<input value={draft.city} disabled={saving} required maxLength={50}
          onChange={e => setDraft({ ...draft, city: e.target.value })}/></label>
        <label>State<input value={draft.state} disabled={saving} required maxLength={2}
          onChange={e => setDraft({ ...draft, state: e.target.value.toUpperCase() })}/></label>
        <label>ZIP<input value={draft.zip} disabled={saving} required maxLength={10}
          onChange={e => setDraft({ ...draft, zip: e.target.value })}/></label>
      </div>
      <div className="sp-form-actions">
        <button type="button" disabled={saving} onClick={() => setEditing(false)}>Cancel</button>
        <button disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </form>}
  </div>
}

function Transaction({ refund, crossLink }: Related & { refund: Refund }) {
  return <section className="sp-panel sp-card">
    <h2>Refund {refund.id} <Badge value={refund.status}/></h2>
    <p>{date(refund.date)}</p>
    <dl>
      <dt>Amount</dt><dd>{money(refund.amount)}</dd>
      <dt>Payment method</dt><dd>{refund.method}</dd>
      <dt>Note</dt><dd>{refund.note}</dd>
      {refund.payoutId && <>
        <dt>Payout</dt><dd><a className="sp-link" href={crossLink(refund.payoutId)}>{refund.payoutId}</a></dd>
      </>}
    </dl>
  </section>
}

function poTotals(po: PurchaseOrder) {
  let ordered = 0, received = 0, rejected = 0, remaining = 0, orderedCost = 0, receivedCost = 0
  for (const line of po.lines) {
    ordered += line.ordered
    received += line.received
    rejected += line.rejected
    remaining += line.remaining
    orderedCost += line.ordered * line.unitCost
    receivedCost += line.received * line.unitCost
  }
  return { ordered, received, rejected, remaining, orderedCost, receivedCost }
}

function PurchaseOrdersList({ store, params, change }: FilterProps & { store: Store }) {
  const search = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const all = store.purchaseOrders ?? []
  const keyword = search.trim().toLowerCase().replaceAll(',', '')
  const filter = (values: Record<string, string>) => change({ ...values, page: '' })
  const countBy = (value: string) => all.filter(po => po.status === value).length
  const matches = all.filter(po => {
    if (status && po.status !== status) return false
    if (!keyword) return true
    const totals = poTotals(po)
    const terms = [
      po.poNumber, po.supplier, po.destination, po.status, po.orderedDate, po.expectedDate, po.notes,
      money(totals.orderedCost),
      ...po.lines.flatMap(l => [l.sku, l.product, l.variant]),
      ...po.receipts.flatMap(r => [r.id, r.packingSlip, r.sku, r.note]),
    ]
    return terms.join(' ').toLowerCase().replaceAll(',', '').includes(keyword)
  }).sort((a, b) => ids.compare(b.poNumber, a.poNumber))

  return <>
    <h1><Icon path={sections['purchase-orders'].icon}/>Purchase orders</h1>
    <div className="sp-panel">
      <div className="sp-view-tabs" role="group" aria-label="Purchase order views">
        <button type="button" aria-pressed={!status} onClick={() => filter({ status: '' })}>
          All <small>{all.length}</small>
        </button>
        {(['Partial', 'Received', 'Ordered'] as const).map(value =>
          <button key={value} type="button" aria-pressed={status === value} onClick={() => filter({ status: value })}>
            {value} <small>{countBy(value)}</small>
          </button>)}
      </div>
      <div className="sp-filters">
        <label className="sp-search">
          <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6"/>
          <input type="search" aria-label="Search purchase orders"
            placeholder="Search purchase orders, suppliers, SKUs, or products"
            value={search} onChange={event => filter({ q: event.target.value })}/>
        </label>
        <select aria-label="Status" value={status} onChange={event => filter({ status: event.target.value })}>
          <option value="">All statuses</option>
          <option>Partial</option>
          <option>Received</option>
          <option>Ordered</option>
        </select>
        {(search || status) && <button type="button" onClick={() => filter({ q: '', status: '' })}>Clear</button>}
      </div>
      <div className="sp-scroll">
        <table aria-label="Purchase orders">
          <thead><tr>
            <th>Purchase order</th>
            <th>Supplier</th>
            <th>Destination</th>
            <th>Status</th>
            <th>Received</th>
            <th className="sp-money">Total</th>
            <th>Expected arrival</th>
          </tr></thead>
          <tbody>
            {matches.map(po => {
              const totals = poTotals(po)
              const pct = totals.ordered ? Math.round((totals.received / totals.ordered) * 100) : 0
              const href = '#purchase-orders/' + po.poNumber + suffix(params)
              return <tr key={po.poNumber} onClick={event => {
                if (!(event.target as Element).closest('a')) location.hash = href
              }}>
                <td><a href={href}>{po.poNumber}</a></td>
                <td>{po.supplier}</td>
                <td>{po.destination}</td>
                <td><Badge value={po.status}/></td>
                <td>
                  <div className="sp-po-progress">
                    <span className="sp-po-bar" aria-hidden="true">
                      <i style={{ width: pct + '%' }} data-status={po.status}/>
                    </span>
                    <span>
                      {totals.received} of {totals.ordered}
                      {totals.rejected > 0 && <em className="sp-po-rejected"> ({totals.rejected} rejected)</em>}
                    </span>
                  </div>
                </td>
                <td className="sp-money">{money(totals.orderedCost)}</td>
                <td>{date(po.expectedDate)}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
      {!matches.length && <p className="sp-empty">No purchase orders match your filters.</p>}
      {!!matches.length && <footer>
        <span>{matches.length} {matches.length === 1 ? 'purchase order' : 'purchase orders'}</span>
      </footer>}
    </div>
  </>
}

function PurchaseOrderDetails({ po, save }: { po: PurchaseOrder; save: AppProps['save'] }) {
  const totals = poTotals(po)
  const pct = totals.ordered ? Math.round((totals.received / totals.ordered) * 100) : 0
  return <>
    <div className="sp-order-head">
      <h1>{po.poNumber} <Badge value={po.status}/></h1>
      <p className="sp-order-sub">
        {po.supplier} · {po.destination} · Ordered {date(po.orderedDate)} · Expected {date(po.expectedDate)}
      </p>
    </div>
    <div className="sp-po-detail">
      <div className="sp-po-main">
        <section className="sp-panel sp-po-section">
          <div className="sp-po-section-head">
            <h2>Ordered items</h2>
            <div className="sp-po-progress">
              <span className="sp-po-bar" aria-hidden="true">
                <i style={{ width: pct + '%' }} data-status={po.status}/>
              </span>
              <span>
                {totals.received} of {totals.ordered} accepted
                {totals.rejected > 0 && <em className="sp-po-rejected"> · {totals.rejected} rejected</em>}
                {totals.remaining > 0 && ` · ${totals.remaining} remaining`}
              </span>
            </div>
          </div>
          <div className="sp-scroll">
            <table aria-label="Ordered items" className="sp-po-table">
              <thead><tr>
                <th>Product</th>
                <th>SKU</th>
                <th className="sp-money">Ordered</th>
                <th className="sp-money">Received</th>
                <th className="sp-money">Rejected</th>
                <th className="sp-money">Remaining</th>
                <th className="sp-money">Unit cost</th>
                <th className="sp-money">Ordered total</th>
                <th className="sp-money">Received value</th>
              </tr></thead>
              <tbody>
                {po.lines.map(line => <tr key={line.id}>
                  <td>
                    <div className="sp-po-product">
                      <strong>{line.product}</strong>
                      {line.variant && <span>{line.variant}</span>}
                    </div>
                  </td>
                  <td><code className="sp-sku">{line.sku}</code></td>
                  <td className="sp-money">{line.ordered}</td>
                  <td className="sp-money">{line.received}</td>
                  <td className={'sp-money' + (line.rejected > 0 ? ' sp-po-rejected' : '')}>{line.rejected}</td>
                  <td className="sp-money">{line.remaining}</td>
                  <td className="sp-money">{money(line.unitCost)}</td>
                  <td className="sp-money">{money(line.ordered * line.unitCost)}</td>
                  <td className="sp-money">{money(line.received * line.unitCost)}</td>
                </tr>)}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={2}>Total</th>
                  <td className="sp-money"><strong>{totals.ordered}</strong></td>
                  <td className="sp-money"><strong>{totals.received}</strong></td>
                  <td className={'sp-money' + (totals.rejected > 0 ? ' sp-po-rejected' : '')}><strong>{totals.rejected}</strong></td>
                  <td className="sp-money"><strong>{totals.remaining}</strong></td>
                  <td/>
                  <td className="sp-money"><strong>{money(totals.orderedCost)}</strong></td>
                  <td className="sp-money"><strong>{money(totals.receivedCost)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="sp-panel sp-po-section">
          <div className="sp-po-section-head">
            <h2>Receiving history ({po.receipts.length})</h2>
            <span className="sp-loc-tag">{po.destination}</span>
          </div>
          {po.receipts.length > 0 ? <div className="sp-scroll">
            <table aria-label="Receiving history" className="sp-po-table">
              <thead><tr>
                <th>Date</th>
                <th>Delivery note</th>
                <th>Packing slip</th>
                <th>Item &amp; SKU</th>
                <th className="sp-money">Slip qty</th>
                <th className="sp-money">Accepted</th>
                <th className="sp-money">Rejected</th>
                <th>Receiving note</th>
              </tr></thead>
              <tbody>
                {po.receipts.map(receipt => <tr key={receipt.id}>
                  <td>{date(receipt.date)}</td>
                  <td><strong>{receipt.id}</strong></td>
                  <td>{receipt.packingSlip}</td>
                  <td>
                    <div className="sp-po-product">
                      <strong>{receipt.item}</strong>
                      <span>{receipt.sku}</span>
                    </div>
                  </td>
                  <td className="sp-money">{receipt.packingSlipQty}</td>
                  <td className="sp-money">{receipt.acceptedQty}</td>
                  <td className={'sp-money' + (receipt.rejectedQty > 0 ? ' sp-po-rejected' : '')}>{receipt.rejectedQty}</td>
                  <td className="sp-po-note-cell">{receipt.note}</td>
                </tr>)}
              </tbody>
            </table>
          </div> : <p className="sp-empty">No shipments received yet.</p>}
        </section>

        {po.timeline?.length > 0 && <section className="sp-panel sp-po-section sp-po-timeline-card">
          <h2>Timeline</h2>
          <ol className="sp-timeline">
            {po.timeline.map(event => <li key={event.id}>
              <span className="sp-avatar" aria-hidden="true">{initials(event.actor)}</span>
              <div className="sp-timeline-body">
                <div className="sp-timeline-head">
                  <strong>{event.actor}</strong>
                  <time>{event.timestamp}</time>
                </div>
                <p>{event.message}</p>
              </div>
            </li>)}
          </ol>
        </section>}
      </div>

      <aside className="sp-po-side">
        <section className="sp-panel sp-card">
          <h2>Purchase summary</h2>
          <dl>
            <dt>Supplier</dt><dd><strong>{po.supplier}</strong></dd>
            <dt>Destination</dt><dd>{po.destination}</dd>
            <dt>Ordered date</dt><dd>{date(po.orderedDate)}</dd>
            <dt>Expected arrival</dt><dd>{date(po.expectedDate)}</dd>
            <dt>Ordered total</dt><dd>{money(totals.orderedCost)}</dd>
            <dt>Received value</dt><dd><strong>{money(totals.receivedCost)}</strong></dd>
            <dt>Unreceived / rejected value</dt><dd>{money(totals.orderedCost - totals.receivedCost)}</dd>
          </dl>
        </section>
        <PurchaseOrderNoteBlock key={po.poNumber + ':' + po.notes} po={po} save={save}/>
      </aside>
    </div>
  </>
}

function PurchaseOrderNoteBlock({ po, save }: { po: PurchaseOrder; save: AppProps['save'] }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(po.notes)
  const [saving, setSaving] = useState(false)
  const canEdit = !document.documentElement.dataset.readOnly
  return <section className="sp-panel sp-card">
    <div className="sp-card-head">
      <h2>Internal notes</h2>
      {canEdit && !editing && <button type="button" className="sp-edit-btn" onClick={() => { setDraft(po.notes); setEditing(true) }}>
        {po.notes ? 'Edit' : 'Add note'}
      </button>}
    </div>
    {!editing ? <p>{po.notes || 'No internal notes'}</p> : <form className="sp-address-form" onSubmit={async event => {
      event.preventDefault()
      if (saving) return
      setSaving(true)
      try {
        await save({ type: 'po.note', poNumber: po.poNumber, note: draft })
        setEditing(false)
      } catch {
        // Shared shell banner displays validation errors.
      } finally {
        setSaving(false)
      }
    }}>
      <label>
        Internal note
        <textarea className="sp-po-textarea" rows={4} maxLength={2000} disabled={saving}
          value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add receiving or AP reconciliation note…"/>
      </label>
      <div className="sp-form-actions">
        <button type="button" disabled={saving} onClick={() => setEditing(false)}>Cancel</button>
        <button disabled={saving}>{saving ? 'Saving…' : 'Save note'}</button>
      </div>
    </form>}
  </section>
}
