import { useRef, useState } from 'react'
import { statementFilenames, type StatementAccount } from '../../business/statementAccounts.mjs'
import { parseStatement } from '../../business/statementImport.mjs'
import { money } from './shared'
import { fetchStatement, useStatementDownloads } from './statement'
import './statementFile.css'

export type Preview = ReturnType<typeof parseStatement> & { filename:string, csv:string }
type Props = { account:StatementAccount, disabled:boolean, onChange:(preview?:Preview)=>void }

export function StatementFile({account,disabled,onChange}:Props) {
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [selected,setSelected] = useState('')
  const exports = useStatementDownloads()
  const local = useRef<HTMLInputElement>(null)
  const choices = statementFilenames.filter(name=>name.startsWith(account.id) && name.endsWith('.csv'))
  async function load(filename:string,file?:File) {
    onChange()
    setError('')
    setSelected(file ? '' : filename)
    if (!file && local.current) local.current.value=''
    if (!filename) return
    setBusy(true)
    try {
      const exported = exports.find(item=>item.name===filename)
      const source = file ?? await fetchStatement(exported,'/api/bank-statements/'+filename)
      if (source.size>32768 || !/\.csv$/i.test(filename)) throw Error('Choose a CSV up to 32 KB.')
      const csv = await source.text()
      onChange({ filename,csv,...parseStatement(account,csv) })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open this statement.')
    } finally { setBusy(false) }
  }
  return <>
    <div className="statement-files">
      <label>Upload from this device<input ref={local} type="file" accept=".csv,text/csv" disabled={disabled || busy}
        onChange={e=>{const file=e.target.files?.[0]; if(file) void load(file.name,file)}}/></label>
      <b>or</b>
      <label>Choose a sample or downloaded file<select value={selected} disabled={disabled || busy} onChange={e=>load(e.target.value)}>
        <option value="">Select a statement…</option>
        {Array.from(new Set([...choices,...exports.map(item=>item.name)])).map(name=><option key={name}>{name}</option>)}
      </select></label>
    </div>
    {error && <p role="alert">{error}</p>}
  </>
}

const labels:Record<string,string> = { '*Date':'Date', '*Amount':'Amount' }
export function Mapping({preview}:{preview:Preview}) {
  const targets = preview.columns.map(name=>labels[name] ?? name)
  return <table>
    <thead><tr>{preview.columns.map(name=><th key={name}>{name}</th>)}</tr></thead>
    <tbody><tr>{targets.map(name=><td key={name}><strong>→ {name}</strong></td>)}</tr>
      {preview.lines.slice(0,3).map(line=>{
        const values:Record<string,string> = { Date:line.date, Amount:money(line.amount), Payee:line.payee || '—',
          Description:line.description, Reference:line.reference }
        return <tr key={line.reference}>{targets.map(key=><td key={key}>{values[key]}</td>)}</tr>
      })}
    </tbody>
  </table>
}
