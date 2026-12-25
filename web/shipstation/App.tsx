import { SiteIcon } from '../SiteIcon'
import { useEffect, useState } from 'react'
import type { AppProps, Shipment, ShippingAddress, Store } from '../../contract'
import './shipstation.css'

const sections = {
  labels: { label: 'Recent Labels', group: 'Shipments', icon: 'M6 9V3h12v6 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v7H6z' },
  shipped: { label: 'Shipped', group: 'Shipments', icon: 'M1 3h15v13H1z M16 8h4l3 3v5h-7V8z M5.5 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18.5 18.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z' },
  awaiting: { label: 'Awaiting Shipment', group: 'Orders', icon: 'M3 7l9-4 9 4-9 4-9-4z M3 7v10l9 4 9-4V7 M12 11v10' },
  settings: { label: 'Store Import Settings', group: 'Selling Channels', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z' },
}
type Section = keyof typeof sections

function formatAddr(addr: ShippingAddress) {
  return [addr.address1, addr.address2, `${addr.city}, ${addr.state} ${addr.zip}`].filter(Boolean).join(', ')
}

function syncTime(settings: Store['shipsettings'][number]) {
  return settings.lastSyncAt.split(', ').at(-1)
}

function route() {
  const [path, query] = (location.hash.slice(1) || location.pathname.slice('/shipstation/'.length)).split('?')
  const [name, id] = path.split('/')
  const section: Section = Object.hasOwn(sections, name) ? name as Section : 'labels'
  return { section, id, params: new URLSearchParams(query) }
}

function suffix(params: URLSearchParams) {
  return params.size ? '?' + params.toString() : ''
}

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
}

function CarrierBadge({ carrier, service }: { carrier: string; service: string }) {
  return <span className="ss-carrier">
    <span className="ss-carrier-name" aria-hidden="true">{carrier}</span>
    <span>{service}</span>
  </span>
}

function Badge({ value }: { value: string }) {
  return <span className="ss-badge" data-value={value}>{value}</span>
}

function inSection(section: Section, shipment: Shipment) {
  if (section === 'labels') return shipment.status === 'Label Printed' || shipment.status === 'Voided'
  if (section === 'awaiting') return shipment.status === 'Awaiting Shipment'
  if (section === 'shipped') return shipment.status === 'Shipped'
  return false
}

export default function App({ store, save }: AppProps) {
  const [{ section, id, params }, setRoute] = useState(route)
  useEffect(() => {
    function onNavigate() {
      setRoute(route())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [])

  function change(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const path = [section, id].filter(Boolean).join('/')
    history.replaceState(history.state, '', '#' + path + suffix(next))
    setRoute(route())
  }

  const shipment = id ? store.shipments.find(row => row.orderId === '#' + id || row.id === id) : undefined
  const counts: Record<Section, number | null> = {
    labels: store.shipments.filter(s => inSection('labels', s)).length,
    awaiting: store.shipments.filter(s => inSection('awaiting', s)).length,
    shipped: store.shipments.filter(s => inSection('shipped', s)).length,
    settings: null,
  }
  const settings = store.shipsettings[0]
  const navGroups: { title: string; items: Section[] }[] = [
    { title: 'Shipments', items: ['labels', 'shipped'] },
    { title: 'Orders', items: ['awaiting'] },
    { title: 'Selling Channels', items: ['settings'] },
  ]

  return <div className="ss-app">
    <header className="ss-header">
      <div className="ss-header-left">
        <a href="#labels" className="ss-brand">
          <SiteIcon id="shipstation" size={30}/>
          <span>Shipping Desk</span>
        </a>
        <div className="ss-top-tabs" role="navigation" aria-label="Primary modules">
          <a href="#labels" aria-current={section === 'labels' || section === 'shipped' ? 'page' : undefined}>Shipments</a>
          <a href="#awaiting" aria-current={section === 'awaiting' ? 'page' : undefined}>Orders</a>
          <a href="#settings" aria-current={section === 'settings' ? 'page' : undefined}>Settings</a>
        </div>
      </div>
      <div className="ss-meta">
        <span className="ss-sync-pill" title="Last Store Admin sync">
          <i className="ss-sync-dot"/>Synced {syncTime(settings)}
        </span>
        <span className="ss-store-pill"><SiteIcon id="shopify" size={17}/>{settings.storeName}</span>
        <b>PT</b>
      </div>
    </header>
    <div className="ss-layout">
      <nav aria-label="Shipping Desk navigation">
        {navGroups.map(group => <div key={group.title} className="ss-nav-group">
          <div className="ss-nav-heading">{group.title}</div>
          {group.items.map(name =>
            <a key={name} href={'#' + name} aria-current={section === name ? 'page' : undefined}>
              {name === 'settings' ? <SiteIcon id="shopify" size={17}/> : <Icon path={sections[name].icon}/>}
              <span>{sections[name].label}</span>
              {counts[name] !== null && <small>{counts[name]}</small>}
            </a>)}
        </div>)}
      </nav>
      <main>
        {section === 'settings' ? (
          <SettingsView settings={settings} save={save}/>
        ) : id ? <>
          <a className="ss-back" href={'#' + section + suffix(params)}>
            <Icon path="M15 5l-7 7 7 7"/>Back to {sections[section].label}
          </a>
          {shipment ? <ShipmentDetails key={shipment.id} shipment={shipment} storeName={settings.storeName} save={save}/> : <p>Shipment not found.</p>}
        </> : (
          <ShipmentList section={section} store={store} params={params} change={change}/>
        )}
      </main>
    </div>
  </div>
}

const pageSize = 25

function ShipmentList({ section, store, params, change }: {
  section: Section; store: Store; params: URLSearchParams; change: (values: Record<string, string>) => void
}) {
  const search = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const service = params.get('service') ?? ''
  const batch = params.get('batch') ?? ''
  const page = Math.max(0, (Number.parseInt(params.get('page') ?? '', 10) || 1) - 1)
  const filter = (values: Record<string, string>) => change({ ...values, page: '' })

  const rows = store.shipments.filter(s => inSection(section, s))
  const statuses = [...new Set(rows.map(r => r.status))]
  const services = [...new Set(rows.map(r => r.service))]
  const batches = [...new Set(rows.map(r => r.batchId).filter((b): b is string => Boolean(b)))]

  const keyword = search.trim().toLowerCase().replaceAll(',', '')
  const matches = rows.filter(row => {
    if (status && row.status !== status) return false
    if (service && row.service !== service) return false
    if (batch && row.batchId !== batch) return false
    if (!keyword) return true
    const addr = row.shippingAddress
    const haystack = [
      row.id, row.orderId, row.batchId ?? '', row.customer, row.email, row.sku, row.item,
      row.carrier, row.service, row.trackingNumber ?? '', ...row.voidedTracking, row.status,
      addr.name, addr.address1, addr.address2, addr.city, addr.state, addr.zip,
    ].join(' ').toLowerCase().replaceAll(',', '')
    return haystack.includes(keyword)
  })

  const start = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1)) * pageSize
  const end = Math.min(matches.length, start + pageSize)
  const settings = store.shipsettings[0]
  const printedCount = matches.filter(s => s.status === 'Label Printed').length
  const voidedCount = matches.filter(s => s.status === 'Voided').length
  const visibleBatches = new Set(matches.map(s => s.batchId).filter(Boolean))

  return <>
    <div className="ss-page-head">
      <h1><Icon path={sections[section].icon}/>{sections[section].label}</h1>
      {section === 'labels' && <span className="ss-batch-chip">{matches.length} labels in view</span>}
    </div>
    {section === 'labels' && <div className="ss-summary">
      <div>
        <span>Matching batches</span>
        <strong>{visibleBatches.size === 1 ? 'Batch #' + [...visibleBatches][0] : `${visibleBatches.size} batches`}</strong>
        <small>{printedCount} labels printed · {voidedCount} voided</small>
      </div>
      <div>
        <span>Scheduled carrier pickup</span>
        <strong>{settings.nextPickup}</strong>
        <small>{settings.storeName}</small>
      </div>
      <div>
        <span>Store Admin import delay</span>
        <strong>{settings.importDelayMinutes} min</strong>
        <small><a className="ss-link" href="#settings">Configure store sync</a> · Last sync {syncTime(settings)}</small>
      </div>
    </div>}
    <div className="ss-panel">
      <div className="ss-filters">
        <label className="ss-search">
          <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6"/>
          <input type="search" aria-label="Search shipments" placeholder="Search order #, recipient, street, unit, ZIP, tracking…"
            value={search} onChange={e => filter({ q: e.target.value })}/>
        </label>
        {statuses.length > 1 && <select aria-label="Status" value={status} onChange={e => filter({ status: e.target.value })}>
          <option value="">All statuses</option>
          {statuses.map(v => <option key={v}>{v}</option>)}
        </select>}
        {services.length > 1 && <select aria-label="Service" value={service} onChange={e => filter({ service: e.target.value })}>
          <option value="">All services</option>
          {services.map(v => <option key={v}>{v}</option>)}
        </select>}
        {batches.length > 1 && <select aria-label="Batch" value={batch} onChange={e => filter({ batch: e.target.value })}>
          <option value="">All batches</option>
          {batches.map(v => <option key={v}>{v}</option>)}
        </select>}
        {(search || status || service || batch) && <button onClick={() => filter({ q: '', status: '', service: '', batch: '' })}>Clear</button>}
      </div>
      <div className="ss-scroll">
        <table aria-label="Shipping Desk shipments">
          <thead><tr>
            <th>Order #</th>
            <th>Recipient</th>
            <th>Ship To</th>
            <th>Carrier / Service</th>
            <th>Tracking #</th>
            <th>Imported</th>
            <th>Status</th>
          </tr></thead>
          <tbody>
            {matches.slice(start, end).map(row => {
              const target = '#' + section + '/' + row.orderId.slice(1) + suffix(params)
              return <tr key={row.id} onClick={e => {
                if (!(e.target as Element).closest('a')) location.hash = target
              }}>
                <td>
                  <span className="ss-order-cell">
                    <SiteIcon id="shopify" size={17}/>
                    <a href={target}>{row.orderId}</a>
                  </span>
                </td>
                <td>{row.shippingAddress.name}</td>
                <td className="ss-addr-cell">{formatAddr(row.shippingAddress)}</td>
                <td><CarrierBadge carrier={row.carrier} service={row.service}/></td>
                <td className="ss-mono">{row.trackingNumber ?? '—'}</td>
                <td className="ss-mono">{row.importedAt}</td>
                <td><Badge value={row.status}/></td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
      {!matches.length && <p className="ss-empty">No shipments match your filters.</p>}
      {!!matches.length && <footer>
        <span>{start + 1}–{end} of {matches.length}</span>
        <button disabled={!start} onClick={() => change({ page: String(start / pageSize) })}>Previous</button>
        <button disabled={end >= matches.length} onClick={() => change({ page: String(start / pageSize + 2) })}>Next</button>
      </footer>}
    </div>
  </>
}

function ThermalLabelPreview({ shipment }: { shipment: Shipment }) {
  const addr = shipment.labelAddress ?? shipment.shippingAddress
  const voided = shipment.status === 'Voided'
  const unprinted = shipment.status === 'Awaiting Shipment'
  const tracking = shipment.trackingNumber ?? shipment.voidedTracking[shipment.voidedTracking.length - 1] ?? ''
  const routingCode = `${addr.state} ${addr.zip.slice(0, 3)} ${addr.zip.slice(3)}`
  const bars = [2, 1, 3, 1, 2, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2, 3, 1, 2]

  if (unprinted) {
    return <div className="ss-label-placeholder">
      <strong>No shipping label printed</strong>
      <span>Review the Ship To address before creating a {shipment.carrier} label.</span>
    </div>
  }

  return <div className={'ss-thermal' + (voided ? ' ss-thermal--voided' : '')} aria-label={shipment.carrier + ' shipping label preview'}>
    {voided && <div className="ss-void-stamp" aria-label="Voided label">VOIDED</div>}
    <div className="ss-thermal-from">
      <div>
        <strong>PINE &amp; TRAIL</strong>
        <span>1805 BARTON SPRINGS RD</span>
        <span>AUSTIN TX 78704</span>
      </div>
      <div className="ss-thermal-weight">
        <strong>1.4 LBS</strong>
        <span>1 OF 1</span>
      </div>
    </div>
    <div className="ss-thermal-to">
      <small>SHIP TO:</small>
      <strong>{addr.name.toUpperCase()}</strong>
      <span>{addr.address1.toUpperCase()}</span>
      {addr.address2 && <span className="ss-thermal-unit">{addr.address2.toUpperCase()}</span>}
      <span>{addr.city.toUpperCase()} {addr.state.toUpperCase()} {addr.zip}</span>
    </div>
    <div className="ss-thermal-routing">
      <div className="ss-thermal-maxi" aria-hidden="true"/>
      <div>
        <strong>{routingCode}</strong>
        <span>ORDER {shipment.orderId}{shipment.batchId ? ` · ${shipment.batchId}` : ''}</span>
      </div>
    </div>
    <div className="ss-thermal-service">
      <strong>{shipment.service.toUpperCase()}</strong>
      <span>TRACKING #: {tracking}</span>
    </div>
    <div className="ss-thermal-barcode" aria-hidden="true">
      {bars.map((w, i) => <i key={i} style={{ width: w * 2 + 'px', opacity: i % 2 === 0 ? 1 : 0 }}/>)}
    </div>
    <div className="ss-thermal-foot">
      <span>BILLING: P/P</span>
      <span>SKU: {shipment.sku} × {shipment.qty}</span>
    </div>
  </div>
}

function ShipmentDetails({ shipment, storeName, save }: { shipment: Shipment; storeName: string; save: AppProps['save'] }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<ShippingAddress>(shipment.shippingAddress)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const readOnly = document.documentElement.dataset.readOnly === 'true'
  const canEdit = !readOnly && shipment.status !== 'Shipped'
  const addr = shipment.shippingAddress
  const label = shipment.labelAddress
  const addressChanged = label && (label.name !== addr.name || formatAddr(label) !== formatAddr(addr))

  async function runAction(action: Parameters<AppProps['save']>[0], successText: string) {
    if (busy) return
    setBusy(true)
    setFeedback('')
    try {
      await save(action)
      setFeedback(successText)
      setEditing(false)
    } catch {
      // Shared shell banner displays errors.
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="ss-page-head">
      <h1><SiteIcon id="shopify" size={17}/> {shipment.orderId} <Badge value={shipment.status}/></h1>
      {shipment.batchId && <span className="ss-batch-chip">Batch #{shipment.batchId}</span>}
    </div>
    {feedback && <p className="ss-feedback" role="status">{feedback}</p>}
    <div className="ss-detail">
      <div>
        <section className="ss-panel ss-card">
          <h2>Order &amp; Import Summary</h2>
          <p>{shipment.id} · Store: {storeName}</p>
          <dl>
            <dt>Item</dt><dd>{shipment.item} × {shipment.qty}</dd>
            <dt>SKU</dt><dd className="ss-mono">{shipment.sku}</dd>
            <dt>Order placed (Store Admin)</dt><dd className="ss-mono">{shipment.orderCreatedAt}</dd>
            <dt>Imported to Shipping Desk</dt><dd className="ss-mono">{shipment.importedAt}</dd>
            <dt>Label created</dt><dd className="ss-mono">{shipment.labelPrintedAt ?? 'Not printed yet'}</dd>
            {shipment.voidedAt && <><dt>Last voided</dt><dd className="ss-mono">{shipment.voidedAt}</dd></>}
          </dl>
        </section>

        <section className="ss-panel ss-card">
          <div className="ss-card-head">
            <h2>Ship To (Shipping Desk Record)</h2>
            {canEdit && !editing && <button type="button" onClick={() => { setDraft(addr); setEditing(true) }}>Edit address</button>}
          </div>
          {!editing ? <address className="ss-address">
            <strong>{addr.name}</strong>
            <span>{addr.address1}</span>
            {addr.address2 && <span>{addr.address2}</span>}
            <span>{addr.city}, {addr.state} {addr.zip}</span>
            <span>{addr.country}</span>
          </address> : <form className="ss-address-form" onSubmit={e => {
            e.preventDefault()
            void runAction({ type: 'shipment.address', id: shipment.id, shippingAddress: draft },
              'Shipping Desk shipping address updated.')
          }}>
            <label>Recipient<input value={draft.name} disabled={busy} required maxLength={80}
              onChange={e => setDraft({ ...draft, name: e.target.value })}/></label>
            <label>Street address<input value={draft.address1} disabled={busy} required maxLength={80}
              onChange={e => setDraft({ ...draft, address1: e.target.value })}/></label>
            <label>Apartment, suite, unit<input value={draft.address2} disabled={busy} maxLength={40}
              placeholder="Optional (e.g. Apt 4B)" onChange={e => setDraft({ ...draft, address2: e.target.value })}/></label>
            <div className="ss-address-row">
              <label>City<input value={draft.city} disabled={busy} required maxLength={50}
                onChange={e => setDraft({ ...draft, city: e.target.value })}/></label>
              <label>State<input value={draft.state} disabled={busy} required maxLength={2}
                onChange={e => setDraft({ ...draft, state: e.target.value.toUpperCase() })}/></label>
              <label>ZIP<input value={draft.zip} disabled={busy} required maxLength={10}
                onChange={e => setDraft({ ...draft, zip: e.target.value })}/></label>
            </div>
            <div className="ss-form-actions">
              <button type="button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
              <button className="ss-primary" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
            </div>
          </form>}
          <p className="ss-hint">Shipping address edits made in Shipping Desk stay local to this shipment and do not push back to Store Admin.</p>
        </section>

        <section className="ss-panel ss-card">
          <h2>Carrier &amp; Label History</h2>
          <dl>
            <dt>Carrier / Service</dt><dd><CarrierBadge carrier={shipment.carrier} service={shipment.service}/></dd>
            <dt>Active tracking</dt><dd className="ss-mono">{shipment.trackingNumber ?? (shipment.status === 'Voided' ? 'None (voided)' : 'Not issued')}</dd>
            <dt>Label status</dt><dd><Badge value={shipment.status}/></dd>
            {shipment.voidedTracking.length > 0 && <>
              <dt>Voided tracking #</dt>
              <dd className="ss-mono">{shipment.voidedTracking.join(', ')}</dd>
            </>}
          </dl>
          {canEdit && !editing && <div className="ss-label-actions">
            {shipment.status === 'Label Printed' && <button type="button" className="ss-danger" disabled={busy}
              onClick={() => void runAction({ type: 'shipment.void', id: shipment.id }, 'Label voided. Update the Shipping Desk address if needed, then reprint a new label.')}>
              {busy ? 'Working…' : 'Void label'}
            </button>}
            {(shipment.status === 'Voided' || shipment.status === 'Awaiting Shipment') && <button type="button" className="ss-primary" disabled={busy}
              onClick={() => void runAction({ type: 'shipment.reprint', id: shipment.id }, 'New label generated with the current Shipping Desk address.')}>
              {busy ? 'Working…' : shipment.status === 'Voided' ? 'Reprint label' : 'Create label'}
            </button>}
          </div>}
        </section>
      </div>

      <div>
        <section className="ss-panel ss-card">
          <div className="ss-card-head">
            <h2>4×6 Thermal Label</h2>
            <span className="ss-mono">{shipment.carrier}</span>
          </div>
          {addressChanged && shipment.status === 'Label Printed' &&
            <p role="status">The printed label still shows the previous address. Void and reprint it to use the updated address.</p>}
          <ThermalLabelPreview shipment={shipment}/>
        </section>
      </div>
    </div>
  </>
}

const delayPresets = [1, 15, 30, 60]

function SettingsView({ settings, save }: { settings: Store['shipsettings'][number]; save: AppProps['save'] }) {
  const [minutes, setMinutes] = useState(String(settings.importDelayMinutes))
  const [custom, setCustom] = useState(!delayPresets.includes(settings.importDelayMinutes))
  const delay = minutes === '' ? NaN : Number(minutes)
  const valid = Number.isSafeInteger(delay) && delay >= 0
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const readOnly = document.documentElement.dataset.readOnly === 'true'

  useEffect(() => {
    setMinutes(String(settings.importDelayMinutes))
    setCustom(!delayPresets.includes(settings.importDelayMinutes))
  }, [settings.importDelayMinutes])

  return <>
    <h1><SiteIcon id="shopify" size={17}/> Store Import Settings</h1>
    {savedMsg && <p className="ss-feedback" role="status">{savedMsg}</p>}
    <section className="ss-panel ss-card ss-settings-card">
      <h2>Store Connection · {settings.storeName}</h2>
      <p>Store Setup → Selling Channels → Store Admin → Import Settings</p>
      <dl>
        <dt>Store ID</dt><dd className="ss-mono">{settings.id}</dd>
        <dt>Auto-import orders</dt><dd><Badge value={settings.autoImport ? 'Enabled' : 'Paused'}/></dd>
        <dt>Default carrier service</dt><dd>{settings.defaultCarrier}</dd>
        <dt>Scheduled pickup</dt><dd>{settings.nextPickup}</dd>
        <dt>Last store refresh</dt><dd className="ss-mono">{settings.lastSyncAt}</dd>
        <dt>Minimum order age before import</dt>
        <dd><strong>{settings.importDelayMinutes} {settings.importDelayMinutes === 1 ? 'minute' : 'minutes'}</strong></dd>
      </dl>

      {!readOnly && <form className="ss-settings-form" onSubmit={async e => {
        e.preventDefault()
        if (saving || !valid || delay === settings.importDelayMinutes) return
        setSaving(true)
        setSavedMsg('')
        try {
          await save({ type: 'shipstation.settings', importDelayMinutes: delay })
          setSavedMsg(`Minimum order age before order imports updated to ${delay} ${delay === 1 ? 'minute' : 'minutes'}.`)
        } catch {
          // Shared shell banner displays errors.
        } finally {
          setSaving(false)
        }
      }}>
        <label>
          Minimum order age in minutes before order imports
          <select value={custom ? 'custom' : minutes} disabled={saving} onChange={e => {
            setCustom(e.target.value === 'custom')
            setMinutes(e.target.value === 'custom' ? '' : e.target.value)
            setSavedMsg('')
          }}>
            {delayPresets.map(n => <option value={n} key={n}>{n === 1 ? '1 minute (blank / default)' : n + ' minutes'}</option>)}
            <option value="custom">Custom</option>
          </select>
        </label>
        {custom && <label>Custom delay (minutes)
          <input type="number" value={minutes} disabled={saving} required min="0" step="1"
            onChange={e => { setMinutes(e.target.value); setSavedMsg('') }}/>
        </label>}
        <button className="ss-primary" disabled={saving || !valid || delay === settings.importDelayMinutes}>
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </form>}
      <p className="ss-hint">
        This setting applies to future imports. Once Shipping Desk imports a Store Admin order,
        subsequent shipping address edits in Store Admin do not automatically overwrite the imported Shipping Desk record or printed labels.
      </p>
    </section>
  </>
}
