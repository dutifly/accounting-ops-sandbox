import { lazy, Suspense, useEffect, useState } from 'react'
import { Icon } from '../../office/Icons'
import { deleteFile, listDownloads, renameFile, saveDownload, subscribe, type DesktopFile, type SavedFile } from './storage'
import { CsvPreview } from './CsvPreview'
import './files.css'

export { saveDownload, type DesktopFile }

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeStyle: 'short' })
function size(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  return bytes < 1048576 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB'
}

function FileIcon({ name }: { name: string }) {
  const pdf = /\.pdf$/i.test(name)
  return <svg aria-hidden="true" width="22" height="24" viewBox="0 0 22 24">
    <path fill="white" stroke="#8493a1" d="M4.5 22.5v-21h10l5 5v16z"/>
    <path fill="#d2dce6" d="M14 2v5h5z"/>
    <rect y="9" width="18" height="11" rx="1.5" fill={pdf ? '#c73526' : '#16744a'}/>
    <text x="9" y="17" fill="white" fontSize="7" textAnchor="middle" fontWeight="bold">{pdf ? 'PDF' : 'CSV'}</text>
  </svg>
}

export function FileColumns({ file }: { file: SavedFile }) {
  return <>
    <span title={file.name}><FileIcon name={file.name}/><span>{file.name}</span></span>
    <span>{date.format(file.savedAt)}</span><span>{/\.pdf$/i.test(file.name) ? 'PDF document' : 'CSV spreadsheet'}</span>
    <span>{size(file.blob.size)}</span>
  </>
}

function exportToDevice(file: DesktopFile) {
  const url = URL.createObjectURL(file.blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function ExportButton({ file }: { file?: DesktopFile }) {
  return <button disabled={!file} onClick={() => file && exportToDevice(file)}>
    <Icon name="download" size={17}/>Export to device
  </button>
}

export function Downloads({ onOpenFile }: { onOpenFile: (file: DesktopFile) => void }) {
  const [files, setFiles] = useState<SavedFile[]>()
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState('')
  const [action, setAction] = useState<'rename' | 'delete'>()
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [name, setName] = useState('')

  useEffect(() => subscribe(() => setRevision(i => i + 1)), [])
  useEffect(() => {
    let current = true
    listDownloads().then(value => {
      if (!current) return
      setFiles(value)
      setLoadError('')
    }, () => {
      if (!current) return
      setLoadError('Cannot access Downloads. Check browser storage permissions.')
    })
    return () => { current = false }
  }, [revision])

  const shown = files?.filter(file => file.name.toLowerCase().includes(query.toLowerCase().trim()))
  const selected = shown?.find(file => file.id === selection)
  const editable = !!selected
  function select(id: string) {
    setAction(undefined)
    setSelection(id)
    setError('')
  }
  function begin(file: SavedFile, next: typeof action) {
    select(file.id)
    setName(file.name.slice(0, -4))
    setAction(next)
  }
  async function confirm() {
    if (!selected || busy) return
    setBusy(true)
    try {
      if (action === 'delete') {
        await deleteFile(selected.id)
        select('')
      } else {
        await renameFile(selected.id, name)
        setQuery('')
        select(selected.id)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update Downloads.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="df-files" aria-label="Downloads">
    <div className="df-location">
      <div><Icon name="download" size={18}/><span>This PC　›</span> Downloads</div>
      <label>
        <input type="search" aria-label="Search Downloads" placeholder="Search Downloads" value={query}
          onChange={e => { select(''); setQuery(e.target.value) }} disabled={busy}/>
        <Icon name="search" size={16}/>
      </label>
    </div>
    {selected && action ? <form className="df-commands" onSubmit={e => { e.preventDefault(); void confirm() }}
      onKeyDown={e => { if (e.key === 'Escape') select(selected.id) }}>
      {action === 'rename' ? <label>
        <input aria-label="File name" value={name} onChange={e => setName(e.target.value)} autoFocus
          onFocus={e => e.target.select()} maxLength={240} disabled={busy}/>{selected.name.slice(-4)}
      </label> : <span>Delete “{selected.name}” from Downloads?</span>}
      <button type="button" onClick={() => select(selected.id)} disabled={busy}>Cancel</button>
      <button type="submit" className="df-primary" disabled={busy}>{action === 'delete' ? 'Delete' : 'Save'}</button>
    </form> : <div className="df-commands">
      <button disabled={!selected} onClick={() => selected && onOpenFile(selected)}><Icon name="draft" size={17}/>Open</button>
      <button disabled={!editable} onClick={() => selected && begin(selected, 'rename')}><Icon name="compose" size={17}/>Rename</button>
      <button disabled={!editable} onClick={() => selected && begin(selected, 'delete')}><Icon name="trash" size={17}/>Delete</button>
      <button disabled={!selected} onClick={() => selected && exportToDevice(selected)}>
        <Icon name="download" size={17}/>Export to device
      </button>
    </div>}
    {(loadError || error) && <div role="alert">{loadError || error} <button onClick={() => { setError(''); setRevision(i => i + 1) }}>Refresh</button></div>}
    <div className="df-directory" onClick={e => { if (e.target === e.currentTarget && !busy) select('') }}>
      <div className="df-columns df-columns-header"><span>Name</span><span>Date added ↓</span><span>Type</span><span>Size</span></div>
      {shown?.map(file => <button key={file.id} className="df-columns" aria-pressed={file.id === selection}
        disabled={busy} onClick={() => select(file.id)} onDoubleClick={() => onOpenFile(file)}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); onOpenFile(file) }
          if (e.key === 'F2') { e.preventDefault(); begin(file, 'rename') }
          if (e.key === 'Delete') { e.preventDefault(); begin(file, 'delete') }
          if (e.key === 'Escape') select('')
        }}>
        <FileColumns file={file}/>
      </button>)}
      {!shown?.length && !loadError && !error && <div className="df-empty">
        {!shown ? 'Loading…' : query ? 'No files match your search.' : <>
          <Icon name="download" size={33}/>
          <strong>This folder is empty.</strong>
          <span>Download a PDF or export a CSV from a work app.</span>
        </>}
      </div>}
    </div>
    <div className="df-status" role="status">{shown?.length ?? 0} {shown?.length === 1 ? 'item' : 'items'}
      {selected && <span>1 selected　{size(selected.blob.size)}</span>}
      <span>Stored in this browser</span>
    </div>
  </section>
}

const PdfPreview = lazy(() => import('./PdfPreview').catch(() => ({
  default: () => <div className="df-empty">PDF preview unavailable. Export to device to view the file.</div>,
})))

export function FileViewer({ file }: { file: DesktopFile }) {
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => setMessage(''), [file.blob])
  async function save() {
    setSaving(true)
    try {
      const saved = await saveDownload(file)
      setMessage('Saved ' + saved.name + ' to Downloads.')
    } catch {
      setMessage('Could not save to Downloads. Check available browser storage.')
    } finally {
      setSaving(false)
    }
  }
  const type = file.blob.type.split(';')[0]
  return <section className="df-files" aria-label="File preview">
    <div className="df-commands">
      <span title={file.name} className="df-filename"><FileIcon name={file.name}/><span>{file.name}</span></span>
      {!file.id && <button onClick={save} disabled={saving}><Icon name="download" size={17}/>Save to Downloads</button>}
      <ExportButton file={file}/>
    </div>
    {message && <div role="status" className="df-status">{message}</div>}
    {type === 'application/pdf' ? <Suspense fallback={<div className="df-empty">Loading PDF…</div>}>
      <PdfPreview file={file}/>
    </Suspense> : type === 'text/csv' ? <CsvPreview blob={file.blob}/> :
      <div className="df-empty">No preview available.</div>}
  </section>
}
