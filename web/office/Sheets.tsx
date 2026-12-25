import { SiteIcon } from '../SiteIcon'
import { useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { AppProps, Sheet } from '../../contract'
import { downloadCsv } from '../desktopTransfer'
import { Icon, Search } from './Icons'
import './office.css'

const letter = (index:number) => String.fromCharCode(65 + index)
type Address = {row:number; col:number}
type Cell = Address & {text:string; inline:boolean}
const address = ({row,col}:Address) => letter(col) + (row + 2)

function exportSheet(sheet:Sheet) {
  // Quote all fields and keep user-entered formula strings literal on import.
  const field = (v:string) => '"' + (/^\s*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"','""') + '"'
  const csv = [sheet.columns, ...sheet.rows].map(row => row.map(field).join(',')).join('\r\n')
  downloadCsv(sheet.name, csv)
}

function Worksheet({sheet, save}: {sheet:Sheet; save:AppProps['save']}) {
  const [query,setQuery] = useState('')
  const [cell,setCell] = useState<Cell>()
  const [busy,setBusy] = useState(false)
  const [status,setStatus] = useState('')
  const grid = useRef<HTMLDivElement>(null)
  const readOnly = document.documentElement.dataset.readOnly === 'true'
  const statusColumn = sheet.columns.indexOf(sheet.id === 'close-questions' ? 'Resolution Status' : 'Status')
  const suggestions = sheet.id === 'tickets'
    ? ['Open', 'Pending', 'Closed']
    : sheet.id === 'close-questions'
      ? ['Open', 'Resolved — Repairs & Maintenance', "Resolved — Equity: Owner's Draw"]
      : ['Requested', 'In transit', 'Received']
  const statuses = new Set([...suggestions, ...sheet.rows.map(row => row[statusColumn])])
  const search = query.trim().toLowerCase()
  // The physical row, not the visible offset, identifies the record during edits.
  const rows = sheet.rows.map((data,index) => ({data,index}))
    .filter(({data}) => data.some(value => value.toLowerCase().includes(search)))

  function cancel() {
    setCell(undefined)
    setStatus('')
  }
  function select({row,col}:Address, inline = false, text = sheet.rows[row][col]) {
    if (readOnly) {
      setCell(undefined)
      setStatus('Read only')
      return
    }
    setCell({row,col,text,inline})
    setStatus('')
    if (!inline) requestAnimationFrame(() => {
      grid.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
    })
  }
  function adjacent(key:string, reverse = false) {
    if (!cell) return
    let pos = rows.findIndex(r => r.index === cell.row)
    let col = cell.col
    const last = sheet.columns.length - 1
    switch (key) {
      case 'ArrowDown': pos++; break
      case 'ArrowUp': pos--; break
      case 'ArrowLeft': col--; break
      case 'ArrowRight': col++; break
      case 'Enter': pos += reverse ? -1 : 1; break
      case 'Tab':
        col += reverse ? -1 : 1
        if (col > last) { col = 0; pos++ }
        if (col < 0) { col = last; pos-- }
        break
      default: return
    }
    if (rows[pos] && col >= 0 && col <= last) return {row:rows[pos].index,col}
  }
  async function saveCell(next?:Address) {
    if (!cell || busy) return
    const {row,col,text} = cell
    setBusy(true)
    try {
      await save({type:'sheet.cell',id:sheet.id,row,col,value:text})
      if (next && (next.row !== row || !search ||
        sheet.rows[row].some((v,c) => (col === c ? text : v).toLowerCase().includes(search)))) select(next)
      else setCell(undefined)
      setStatus('Saved ' + address(cell))
    } catch { /* The shared shell displays API failures. */ }
    finally { setBusy(false) }
  }
  function editKey(e:KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || !cell) return
    if (e.key === 'Escape') { e.preventDefault(); select(cell) }
    if (e.key === 'Enter' || (cell.inline && e.key === 'Tab')) {
      e.preventDefault()
      void saveCell(adjacent(e.key,e.shiftKey))
    }
  }
  function move(e:KeyboardEvent<HTMLButtonElement>, row:number, col:number) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return
    const current = {row,col}
    if (!cell || cell.row !== row || cell.col !== col) return
    const next = adjacent(e.key,e.shiftKey)
    if (e.key === 'Enter' || e.key === 'F2') select(current,true)
    else if (next) select(next)
    else if (e.key === 'Escape') cancel()
    else if (e.key.length === 1) select(current,true,e.key)
    else return
    e.preventDefault()
  }
  const input = cell && cell.col === statusColumn && !cell.inline ? <select aria-label="Status" disabled={busy} value={cell.text}
    onChange={e => setCell({...cell,text:e.target.value})}>
    {[...statuses].map(value => <option key={value}>{value}</option>)}
  </select> : cell && <input key={address(cell)} aria-label="Cell value" maxLength={2000}
    autoFocus={cell.inline} value={cell.text} disabled={busy} onKeyDown={editKey}
    onChange={e => setCell({...cell,text:e.target.value})}/>
  return <>
    <div className="gs-tools">
      <h2>{sheet.name}</h2>
      <button className="gs-download" title={'Download all rows in ' + sheet.name} onClick={() => exportSheet(sheet)}>
        <Icon name="download" size={17}/>Download CSV
      </button>
      <Search label="Search this sheet" value={query} change={q => {setQuery(q); cancel()}}/>
      <span>{rows.length} of {sheet.rows.length} rows</span>
    </div>
    <form className="gs-edit" onSubmit={e => {e.preventDefault();void saveCell()}}>
      <span>{cell ? address(cell) : '—'}</span><i>fx</i>
      {cell ? <>
        {cell.inline ? <output>{cell.text}</output> : input}
        <button type="button" disabled={busy} onClick={cancel}>Cancel</button>
        <button disabled={busy}><Icon name="check" size={16}/>{busy ? 'Saving…' : 'Save'}</button>
      </> : <small role="status">{status || (readOnly ? 'Read only' : 'Select a cell or double-click to enter any value')}</small>}
    </form>
    <div className="gs-grid" ref={grid}>
      <table aria-label={sheet.name}>
        <thead>
          <tr><th />{sheet.columns.map((name,c) => <th key={name}>{letter(c)}</th>)}</tr>
          <tr><th>1</th>{sheet.columns.map(name => <th scope="col" key={name}>{name}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(({data,index:r}) => <tr key={r}>
            <th scope="row">{r + 2}</th>
            {data.map((v,c) => {
              const selected = r === cell?.row && c === cell.col
              return <td key={c} className={search && v.toLowerCase().includes(search) ? 'gs-hit' : ''}>
                {selected && cell.inline ? input :
                  <button title={letter(c) + (r+2) + ' · ' + sheet.columns[c]} disabled={busy}
                    aria-pressed={selected} onKeyDown={e => move(e,r,c)}
                    onDoubleClick={() => select({row:r,col:c},true)}
                    onClick={() => {if (!selected) select({row:r,col:c})}}>{v}</button>}
              </td>
            })}
          </tr>)}
        </tbody>
      </table>
      {!rows.length && <p>No matching rows in this sheet.</p>}
    </div>
  </>
}

export default function Sheets({store,save}:AppProps) {
  const [tab,setTab] = useState(location.pathname.split('/')[2] ?? '')
  const sheet = store.sheets.find(s => s.id === tab) || store.sheets[0]
  return <div className="pt-office pt-sheets">
    <header>
      <SiteIcon id="sheets" size={38}/>
      <div><h1>Returns &amp; Support</h1><span>Work Sheets · Pine &amp; Trail</span></div>
      <span className="gm-account">PT</span>
    </header>
    {sheet && <Worksheet key={sheet.id} sheet={sheet} save={save}/>}
    <nav aria-label="Worksheets">{store.sheets.map(s => s.id === 'close-questions'
      ? <button key={s.id} role="tab" aria-selected={s === sheet} onClick={() => setTab(s.id)}><Icon name="sheet" size={16}/>{s.name}</button>
      : <button key={s.id} onClick={() => setTab(s.id)} aria-pressed={s === sheet}><Icon name="sheet" size={16}/>{s.name}</button>)}</nav>
  </div>
}
