import { useEffect, useState } from 'react'

// The websites export UTF-8 CSV with a header. Keep text (including leading
// zeroes, embedded line breaks and formula escaping) exactly as exported.
function parse(text: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let count = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (char === ',' || char === '\n' || char === '\r')) {
      if (++count > 500_000 || row.length > 500) throw new Error('Too many cells for preview.')
      row.push(cell)
      cell = ''
      if (char !== ',') {
        if (char === '\r' && text[i + 1] === '\n') i++
        rows.push(row)
        row = []
      }
    } else cell += char
  }
  if (quoted) throw new Error('Incomplete quoted field.')
  if (cell || row.length || text.endsWith('"')) rows.push([...row, cell])
  return rows
}

const pageSize = 100
export function CsvPreview({ blob }: { blob: Blob }) {
  const [rows, setRows] = useState<string[][]>()
  const [page, setPage] = useState(0)
  const [error, setError] = useState(false)
  useEffect(() => {
    let current = true
    setRows(undefined)
    setPage(0)
    setError(false)
    blob.text().then(text => {
      if (current) setRows(parse(text))
    }).catch(() => { if (current) setError(true) })
    return () => { current = false }
  }, [blob])

  if (error) return <div className="df-empty">Cannot preview this CSV. Export to device to view the file.</div>
  if (!rows?.length) return <div className="df-empty">{rows ? 'Empty file.' : 'Loading…'}</div>
  const start = page * pageSize + 1
  const count = rows.length - 1
  return <>
    <div className="df-cells" key={page}>
      <table aria-label="CSV preview">
        <thead><tr><th scope="col">#</th>{rows[0].map((label, i) => <th key={i} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.slice(start, start + pageSize).map((row, i) => <tr key={i}>
          <th scope="row">{start + i}</th>
          {row.map((cell, j) => <td key={j}>{cell}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="df-status">
      <span>{count > pageSize && start + '–' + Math.min(count, start + pageSize - 1) + ' of '}{count} {count === 1 ? 'row' : 'rows'}</span>
      {count > pageSize && <>
        <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
        <button disabled={start + pageSize > count} onClick={() => setPage(page + 1)}>Next</button>
      </>}
    </div>
  </>
}
