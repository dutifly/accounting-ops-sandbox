import { SiteIcon } from '../../SiteIcon'
import { useState, useRef } from 'react'
import type { AppProps, Worksheet } from '../types'
import { link } from '../common'
import { Icon, Search } from '../../office/Icons'
import { CSV } from './Common'

type Position = {row:number; col:number}
const column = (c:number) => String.fromCharCode(65+c)
const coordinate = ({row,col}:Position) => column(col)+(row+2)

function Grid({sheet,save,readOnly}: {sheet:Worksheet} & Pick<AppProps,'save'|'readOnly'>) {
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('')
  const [cell,setCell] = useState<(Position & {value:string; original:string})>()
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const editor = useRef<HTMLInputElement>(null)
  const search = query.trim().toLowerCase()
  const status = sheet.columns.indexOf('Status')
  const options = [...new Set(sheet.rows.map(row => row[status]))]
  const visible = sheet.rows.map((data,index) => ({data,index})).filter(({data}) =>
    (!filter || data[status] === filter) && data.some(value => value.toLowerCase().includes(search)))
  const canChange = () => !busy && (!cell || cell.value === cell.original || confirm('Discard the unsaved cell edit?'))
  function select(row:number,col:number,edit=false) {
    if (readOnly || !canChange()) return
    const original = sheet.rows[row][col]
    setCell({row,col,original,value:original})
    setMessage('')
    if (edit) requestAnimationFrame(() => editor.current?.select())
  }
  async function commit() {
    if (!cell || busy) return
    const {row,col,original,value} = cell
    setBusy(true)
    try {
      await save({ kind: 'cell', id: sheet.id, row, col, original, value })
      setMessage('Saved ' + coordinate(cell))
      setCell(undefined)
      if (filter && col === status && value !== filter) setFilter('')
    } catch { /* The firm shell presents write failures. */ }
    finally {setBusy(false)}
  }
  return <>
    <div className="gs-tools">
      <h2>{sheet.name}</h2>
      <CSV name={sheet.name} headers={sheet.columns} rows={sheet.rows}/>
      <Search label="Search this sheet" value={query} change={q => {if (canChange()) {setQuery(q); setCell(undefined); setMessage('')}}}/>
      {status >= 0 && <select aria-label="Filter by status" value={filter} onChange={e => {
        if (canChange()) {setFilter(e.target.value); setCell(undefined); setMessage('')}
      }}>
        <option value="">All statuses</option>
        {options.filter(Boolean).map(v => <option key={v}>{v}</option>)}
      </select>}
      <span>{visible.length} rows</span>
    </div>
    <form className="gs-edit" onSubmit={e => {e.preventDefault(); void commit()}}>
      <span>{cell ? coordinate(cell) : '—'}</span><i>fx</i>
      {cell ? <>
        <input aria-label="Cell value" list={cell.col === status ? 'oak-status' : undefined} ref={editor}
          value={cell.value} disabled={busy} maxLength={2000} onChange={e=>setCell({...cell,value:e.target.value})}
          onKeyDown={e=>{if(e.key === 'Escape') setCell(undefined)}}/>
        <datalist id="oak-status">{options.map(v => <option key={v}>{v}</option>)}</datalist>
        <button type="button" disabled={busy} onClick={()=>setCell(undefined)}>Cancel</button>
        <button disabled={busy}><Icon name="check" size={15}/>{busy?'Saving…':'Save'}</button>
      </> : <small role="status">{readOnly ? 'Read only' : message || 'Select a cell or double-click to edit'}</small>}
    </form>
    <div className="gs-grid">
      <table aria-label={sheet.name}>
        <thead>
          <tr><th/>{sheet.columns.map((name,c)=><th key={name}>{column(c)}</th>)}</tr>
          <tr><th>1</th>{sheet.columns.map(name=><th key={name} scope="col">{name}</th>)}</tr>
        </thead>
        <tbody>{visible.map(({data,index:row},offset) => <tr key={row}>
          <th scope="row">{row+2}</th>
          {data.map((value,col) => <td key={col} className={search && value.toLowerCase().includes(search)?'gs-hit':''}>
            <button aria-pressed={cell?.row === row && cell.col === col} disabled={readOnly || busy}
              title={coordinate({row,col}) + ' · ' + sheet.columns[col]}
              onClick={() => select(row,col)} onDoubleClick={() => select(row,col,true)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); select(row,col,true); return }
                const dr = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
                const dc = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
                if (!dr && !dc) return
                e.preventDefault()
                const dest = visible[offset+dr]
                if (dest && col+dc >= 0 && col+dc < data.length) {
                  const grid = e.currentTarget.closest('table')
                  select(dest.index,col+dc)
                  requestAnimationFrame(() => grid?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus())
                }
              }}>
              {col === status && value ? <span className="oak-tag" data-status={value}>{value}</span> : value}
            </button>
          </td>)}
        </tr>)}</tbody>
      </table>
      {!visible.length && <p>No matching rows in this sheet.</p>}
    </div>
  </>
}

export default function Sheets({books,client,section,save,readOnly}:AppProps) {
  const sheet = books.sheets.find(s=>s.id === section) || books.sheets[0]
  return <div className="pt-office pt-sheets">
    <header>
      <SiteIcon id="sheets" size={38}/>
      <div><h1>{client.name} · Fall 2026</h1><span>Work Sheets · Oakridge</span></div>
      <span className="gm-account">OA</span>
    </header>
    {sheet && <Grid key={sheet.id} sheet={sheet} save={save} readOnly={readOnly}/>}
    <nav aria-label="Worksheets">{books.sheets.map(s => <button key={s.id} onClick={() => {location.hash = link(client.id,'sheets',s.id)}}
      aria-pressed={s === sheet}><Icon name="sheet" size={16}/>{s.name}</button>)}</nav>
  </div>
}
