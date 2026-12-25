import { useState } from 'react'
import { SiteIcon as Icon } from '../../SiteIcon'
import { Search } from '../../office/Icons'
import { Sheet } from '../../finance/shared'
import type { AppProps } from '../types'
import { link, money } from '../common'
import { day, months, monthName, PdfIcon } from './Common'
import { DocumentButton } from './Documents'

const categories = {
  bill:'Bills', invoice:'Invoices', receipt:'Receipts', credit:'Credit memos', statement:'Statements',
}

export default function Drive({books,client,id,section}:AppProps) {
  const [query,setQuery] = useState('')
  const [period,setPeriod] = useState('')
  const [category,setCategory] = useState('')
  const [sort,setSort] = useState('Newest')
  const search = query.toLowerCase().trim()
  const current = books.files.find(f => f.id === id)
  const files = books.files.filter(f => (!category || f.kind === category)
    && f.date.startsWith(period)
    && [f.name,f.kind,f.folder || '',f.location || '',f.from || '',f.party,f.id,f.ref,f.memo,money(f.amount),(f.amount/100).toFixed(2),...(f.lines?.map(l => l.description) || [])]
      .some(v => v.toLowerCase().includes(search)))
    .sort((a,b) => sort === 'Name' ? a.name.localeCompare(b.name) : sort === 'Oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date))
  const attached = books.mail.filter(m => m.attachments.includes(id))
  const home = link(client.id,'drive')
  return <div className="pt-office oak-drive">
    <header className="gm-header">
      <div className="gm-brand">
        <Icon id="drive" size={40}/>Document Vault
      </div>
      <Search label="Search in Document Vault" value={query} change={setQuery}/>
      <span className="gm-account">OA</span>
    </header>
    <main>
      <h1>Shared drives <span>/</span> {client.name}</h1>
      <nav aria-label="Document folders">
        {Object.entries(categories).map(([kind,label]) => <button key={kind}
          onClick={() => setCategory(category === kind ? '' : kind)} aria-pressed={category === kind}>
          <svg width="21" height="20" viewBox="0 0 24 20" aria-hidden="true"><path fill="currentColor" d="M1 3q0-2 2-2h6l3 3h9q2 0 2 2v11q0 2-2 2H3q-2 0-2-2Z"/></svg>
          {label}<small>{books.files.filter(f => f.kind === kind).length}</small>
        </button>)}
      </nav>
      <div className="oak-filters">
        <label>Month<select value={period} onChange={e => setPeriod(e.target.value)}>
          <option value="">All months</option>{months.map(m => <option value={m} key={m}>{monthName(m)}</option>)}
        </select></label>
        <label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}>
          <option>Newest</option><option>Oldest</option><option>Name</option>
        </select></label>
        {(category || query || period) && <button onClick={() => {setCategory(''); setPeriod(''); setQuery('')}}>Clear filters</button>}
        <span>{files.length} files</span>
      </div>
      <div className="oak-table">
        <table aria-label="Files">
          <thead><tr><th>Name</th><th>Reference</th><th>From</th><th>Date</th><th>Download</th></tr></thead>
          <tbody>{files.map(f => <tr key={f.id}>
            <td><a href={link(client.id,'drive','file',f.id)}><PdfIcon/>{f.name}</a></td>
            <td>{f.ref}</td><td>{f.party}</td><td>{day(f.date)}</td>
            <td><DocumentButton client={client} books={books} file={f} download/></td>
          </tr>)}</tbody>
        </table>
        {!files.length && <p>No files match the current filters.</p>}
      </div>
    </main>
    {current && section === 'file' && <div className="fin-site">
      <Sheet title="File details" close={() => { location.hash = home }}>
        <h2>{current.name}</h2>
        <dl>
          <dt>Location</dt><dd>{current.location || `${client.name} / ${categories[current.kind]}${current.folder ? ' / ' + current.folder : ''}`}</dd>
          <dt>Date</dt><dd>{day(current.date)}</dd>
          <dt>From</dt><dd>{current.from || current.party}</dd>
          {current.from && current.party && current.from !== current.party && <><dt>Vendor</dt><dd>{current.party}</dd></>}
          <dt>Reference</dt><dd>{current.ref}</dd>
          {current.version && <><dt>Version</dt><dd>{current.version}</dd></>}
          <dt>File ID</dt><dd>{current.id}</dd>
          <dt>Description</dt><dd>{current.memo}</dd>
        </dl>
        <div className="oak-doc-actions">
          <DocumentButton file={current} books={books} client={client} label="Open PDF"/>
          <DocumentButton file={current} books={books} client={client} download/>
        </div>
        {attached.length > 0 && <h3>Attached in Work Webmail</h3>}
        {attached.map(m => <p key={m.id}><a href={link(client.id,'mail','inbox',m.id)}>{m.subject}</a></p>)}
        {current.account && <p><a href={link(client.id,'bank',current.account)}>View account in Clearbend Bank</a></p>}
      </Sheet>
    </div>}
  </div>
}
