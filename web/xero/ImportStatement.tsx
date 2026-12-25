import { useRef, useState } from 'react'
import { headings, parseStatement, statementFields } from '../../business/statementImport.mjs'
import { xeroApiBase } from '../../server/pages.mjs'
import { statementFilenames } from '../../business/statementAccounts.mjs'
import { downloadCsv } from '../desktopTransfer'
import { day, money } from '../finance/shared'
import { fetchStatement, useStatementDownloads } from '../finance/statement'
import { accountPath, demoId, path, readOnly, type Context } from './common'
import './import.css'

const targets = ['Transaction Date','Transaction Amount','Payee','Description','Reference']
type Upload = { filename:string, csv:string, columns:string[], rows:string[][] }
type Preview = ReturnType<typeof parseStatement> & { filename:string, csv:string }
type Step = 'Upload' | 'Assign columns' | 'Review'

function guessField(heading:string) {
  const name = heading.trim().replace(/^\*/,'').toLowerCase()
  return targets.find(t=>t.toLowerCase()===name || t.toLowerCase().replace(/^transaction /,'')===name) ?? ''
}

function mappedCsv(upload:Upload, fields:string[], manual:boolean) {
  // Clearbend's control file must be submitted unmodified.
  if (!manual) {
    const mismatch = fields.findIndex((field,i)=>field!==guessField(upload.columns[i]))
    if (mismatch!==-1) throw Error('Assign '+upload.columns[mismatch]+' to '+guessField(upload.columns[mismatch])+' to match the bank’s CSV template.')
    return upload.csv
  }
  const positions = targets.map(target=>{
    const index = fields.indexOf(target)
    if (index<0 && target!=='Payee') throw Error('Assign a column to '+target+'.')
    if (index!==fields.lastIndexOf(target)) throw Error('Assign only one column to '+target+'.')
    return index
  })
  function cell(value:string) {
    return /[",]/.test(value) ? '"'+value.replaceAll('"','""')+'"' : value
  }
  return [headings.join(','), ...upload.rows.map(row=>positions.map(i=>cell(row[i]??'')).join(','))].join('\n')
}

function Mapping({upload, fields, onChange}:{
  upload:Upload, fields:string[], onChange:(fields:string[])=>void
}) {
  const [row,setRow] = useState(0)
  const sample = upload.rows[row]
  return <>
    <h2>Assign columns to statement fields</h2>
    <p>Match the columns in {upload.filename} to the fields in Business Books.</p>
    <div className="xi-preview">
      <button disabled={!row} aria-label="Previous line" onClick={()=>setRow(row-1)}>‹</button>
      <span>Statement line {row+1} of {upload.rows.length}</span>
      <button disabled={row===upload.rows.length-1} aria-label="Next line" onClick={()=>setRow(row+1)}>›</button>
    </div>
    <div className="xi-fields">{upload.columns.map((heading,index)=>
      <div className="xi-assignment" key={index}>
        <div>Column heading from CSV file
          <div className="xi-sample">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path stroke="currentColor" strokeWidth="2" d="M3 5h2m2 0h10M3 10h2m2 0h10M3 15h2m2 0h10"/></svg>
            <span title={heading}>{heading}</span>
          </div>
        </div>
        <div>Preview from CSV file
          <div className="xi-sample">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M0 10Q10-4 20 10 10 24 0 10M6 10a4 4 0 1 0 8 0 4 4 0 1 0-8 0M8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0"/></svg>
            <span title={sample[index]}>{sample[index]}</span>
          </div>
        </div>
        <label>Assign to field in Business Books
          <select aria-label={'Assign '+heading+' to field in Business Books'} value={fields[index]}
            onChange={e=>onChange(fields.map((field,i)=>i===index ? e.target.value : field))}>
            <option value="">Unassigned</option>
            {targets.map(target=><option key={target}>{target}</option>)}
          </select>
        </label>
      </div>
    )}</div>
  </>
}

function Review({account, batch, preview, excluded, setExcluded, busy}:{
  account:Context['account'], batch?:Context['batch'], preview:Preview, excluded:string[], setExcluded:(refs:string[])=>void, busy:boolean
}) {
  const [ascending,setAscending] = useState(true)
  const rows = [...preview.lines].sort((a,b)=>(ascending ? 1 : -1)*a.date.localeCompare(b.date))
  const selected = rows.filter(line=>!excluded.includes(line.reference))
  const balance = batch?.closing ?? (demoId(account.id)?account.opening:account.syncedBalance)
  const net = selected.reduce((sum,line)=>sum+line.amount,0)
  return <>
    <h2>Review transactions</h2>
    <p>{preview.filename}</p>
    <div className="xi-summary" role="status">
      <strong>{selected.length} ready to import</strong>
      <span>{batch?'Previous balance':account.bank?'Opening balance':'Nov 27 synced balance'} {money(balance)}</span>
      <span>Net {money(net)}</span>
      <span>Calculated ending balance <b>{money(balance+net)}</b></span>
    </div>
    {!account.bank && !excluded.length && <p>The calculated ending balance matches the bank statement.</p>}
    {!selected.length ? <p role="alert" className="xi-alert">Select at least one transaction to import.</p>
    : !!excluded.length && account.id.startsWith('CB-') && <p role="alert" className="xi-alert">
      Select all {rows.length} transactions to import the complete November statement. The expected closing balance is {money(account.closing)}.
    </p>}
    <div className="xi-scroll"><table>
      <thead><tr>
        <th><input type="checkbox" aria-label="Select all transactions" disabled={busy} checked={!excluded.length}
          ref={input=>{ if (input) input.indeterminate = !!excluded.length && !!selected.length }}
          onChange={e=>setExcluded(e.target.checked ? [] : rows.map(line=>line.reference))}/></th>
        <th aria-sort={ascending?'ascending':'descending'}><button onClick={()=>setAscending(!ascending)}>Date {ascending?'↑':'↓'}</button></th>
        <th>Payee</th><th>Description</th><th>Reference</th><th>Transaction type</th><th>Transaction amount</th>
      </tr></thead>
      <tbody>{rows.map(line=><tr key={line.reference}>
        <td><input type="checkbox" aria-label={'Import '+line.reference} disabled={busy} checked={!excluded.includes(line.reference)}
          onChange={e=>setExcluded(e.target.checked ? excluded.filter(ref=>ref!==line.reference) : [...excluded,line.reference])}/></td>
        <td>{day(line.date)}</td><td>{line.payee}</td><td>{line.description}</td><td>{line.reference}</td>
        <td>{line.amount<0?'Debit':'Credit'}</td><td>{(line.amount/100).toFixed(2)}</td>
      </tr>)}</tbody>
    </table></div>
  </>
}

export default function ImportStatement({account,batch,save}:Context) {
  const [step,setStep] = useState<Step>('Upload')
  const [upload,setUpload] = useState<Upload>()
  const [preview,setPreview] = useState<Preview>()
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [selected,setSelected] = useState('')
  const [dragging,setDragging] = useState(false)
  const [fields,setFields] = useState(targets)
  const [excluded,setExcluded] = useState<string[]>([])
  const local = useRef<HTMLInputElement>(null)
  const exports = useStatementDownloads()
  const choices = Array.from(new Set(statementFilenames.filter(name=>name.startsWith(account.id) && name.endsWith('.csv')).concat(exports.map(item=>item.name))))
  const manual = account.id.startsWith('BA-') || demoId(account.id)
  const cannotImport = readOnly || !preview || (manual ? excluded.length===preview.lines.length : excluded.length>0)

  async function load(filename:string,file?:File) {
    if (busy) return
    setUpload(undefined)
    setPreview(undefined)
    setError('')
    setSelected(file ? '' : filename)
    setExcluded([])
    if (local.current) local.current.value=''
    if (!filename) return
    setBusy(true)
    try {
      const exported = exports.find(item=>item.name===filename)
      const source = file ?? await fetchStatement(exported,xeroApiBase('pth')+'/api/bank-statements/'+filename,
        {headers:{'X-Xero-Organization':'pth'}})
      if (source.size>32768 || !/\.csv$/i.test(filename)) throw Error('Choose a CSV up to 32 KB.')
      const csv = await source.text()
      if (!manual) parseStatement(account,csv)
      const [columns,...rows] = csv.replace(/^\uFEFF/,'').trimEnd().split(/\r\n?|\n/).map(statementFields)
      if (!rows.length || rows.length>200) throw Error('Choose a file with 1 to 200 lines.')
      if (rows.some(row=>row.length!==columns.length)) throw Error('Check the number of columns in the CSV.')
      setFields(columns.map(guessField))
      setUpload({filename,csv,columns,rows})
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open this statement.')
    } finally { setBusy(false) }
  }

  function go(next:Step) {
    setStep(next)
    setError('')
    window.scrollTo(0,0)
  }

  async function next() {
    if (!upload || busy) return
    if (step==='Upload') return go('Assign columns')
    if (step==='Assign columns') {
      try {
        const csv = mappedCsv(upload,fields,manual)
        setPreview({ filename:upload.filename, csv, ...parseStatement(account,csv) })
        go('Review')
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Check the column assignments.')
      }
      return
    }
    if (!preview || cannotImport) return
    setBusy(true)
    try {
      // Keep the original row order even if the review table was sorted.
      const csv = excluded.length ? preview.csv.trimEnd().split(/\r\n?|\n/)
        .filter((_,i)=>!i || !excluded.includes(preview.lines[i-1].reference)).join('\n') : preview.csv
      await save({type:'statement.import', accountId:account.id, filename:preview.filename, csv})
      location.assign(accountPath(account.id,'reconcile'))
    } catch (cause) {
      setBusy(false)
      setError(cause instanceof Error ? cause.message : 'Could not confirm the import. Check Bank statements before trying again.')
    }
  }

  return <section className={'xi-import'+(step==='Review'?' xi-wide':'')} aria-label="Import statement">
    <div className="xi-content">
      {step==='Upload' && <>
        <h2>File to upload</h2>
        <p>Choose a CSV file from your bank or <button onClick={()=>downloadCsv('BankStatement',headings.join(','))}>download the Business Books CSV template</button>.</p>
        <div className="xi-drop" data-dragging={dragging}
          onDragOver={e=>{e.preventDefault(); setDragging(true)}}
          onDragLeave={()=>setDragging(false)}
          onDrop={e=>{
            e.preventDefault()
            setDragging(false)
            if (busy) return
            const files = e.dataTransfer.files
            if (files.length===1) void load(files[0].name,files[0])
            else { void load(''); setError('Choose one CSV file at a time.') }
          }}>
          <input hidden ref={local} type="file" aria-label="Upload from this device" accept=".csv,text/csv" disabled={busy}
            onChange={e=>{const file=e.target.files?.[0]; if(file) void load(file.name,file)}}/>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {upload ? <path d="M5 2h9l5 5v15H5zM14 2v6h5M8 14l3 3 5-6"/> : <path d="M3 15v5h18v-5M12 16V3M6 9l6-6 6 6"/>}
          </svg>
          {upload ? <>
            <strong>{upload.filename}</strong>
            <button disabled={busy} onClick={()=>load('')}>Remove file</button>
          </> : <>
            <span>{busy?'Checking file…':'Drag and drop your file here or'}</span>
            <button className="xi-secondary" disabled={busy} onClick={()=>local.current?.click()}>Select file</button>
          </>}
        </div>
        {manual && <p>Use YYYY-MM-DD or YYYY/MM/DD dates, signed amounts and unique transaction references.</p>}
        {!!choices.length && <label className="xi-downloads">Choose from Downloads
          <select value={selected} disabled={busy} onChange={e=>load(e.target.value)}>
            <option value="">Select a statement…</option>{choices.map(name=><option key={name}>{name}</option>)}
          </select>
        </label>}
      </>}
      {step==='Assign columns' && upload && <Mapping upload={upload} fields={fields}
        onChange={value=>{setFields(value); setExcluded([]); setError('')}}/>}
      {step==='Review' && preview && <Review account={account} batch={batch} preview={preview} busy={busy}
        excluded={excluded} setExcluded={setExcluded}/>}
      {error && <p className="xi-alert" role="alert">{error}</p>}
    </div>
    <footer>
      {step!=='Upload' && <button className="xi-secondary" disabled={busy} onClick={()=>go(step==='Review'?'Assign columns':'Upload')}>Back</button>}
      <span/>
      <a href={busy?undefined:path()}>Cancel</a>
      <button className="xr-primary" disabled={busy || !upload || (step==='Review' && cannotImport)}
        onClick={next}>{step==='Review' ? busy?'Importing…':'Complete import' : 'Next'}</button>
    </footer>
  </section>
}
