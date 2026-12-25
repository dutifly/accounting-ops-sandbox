import type { Store, StoreDocument } from '../../contract'
import { desktopHost, postFile } from '../desktopTransfer'
import type { LiveReport } from './storePdf'
import './documents.css'

export async function transfer(store:Store, doc:StoreDocument|LiveReport, preview=false) {
  const host = desktopHost()
  const tab = preview && !host ? window.open('about:blank','_blank') : null
  if (tab) tab.opener = null
  try {
    let blob:Blob
    const client = new URLSearchParams(location.search).get('client')
    const qs = client ? '?client=' + encodeURIComponent(client) : ''
    if (doc.kind === 'w9' || doc.kind === 'statement') {
      const prefix = doc.kind === 'statement' ? '/api/bank-statements/' : '/api/documents/'
      const response = await fetch(prefix + encodeURIComponent(doc.name) + (doc.kind === 'statement' ? '' : qs))
      if (!response.ok) throw new Error('Document unavailable')
      blob = await response.blob()
    } else {
      const { renderStoreDocument } = await import('./storePdf')
      blob = await renderStoreDocument(store,doc)
    }
    if (host) return postFile(host,doc.name,blob,preview)
    const url = URL.createObjectURL(blob)
    setTimeout(()=>URL.revokeObjectURL(url),120000)
    if (tab) tab.location.replace(url)
    else {
      const link = document.createElement('a')
      link.href = url
      link.download = doc.name
      link.click()
    }
  } catch {
    tab?.close()
    window.alert('Unable to open ' + doc.name)
  }
}

export function Attachments({store,ids}:{store:Store,ids:string[]}) {
  if (!ids.length) return null
  return <div className="store-docs">{store.documents.filter(d=>ids.includes(d.id)).map(doc=>
    <div key={doc.id}>
      <b>PDF</b><span title={doc.name}>{doc.name}</span>
      <button onClick={()=>transfer(store,doc,true)}>Preview</button>
      <button onClick={()=>transfer(store,doc)}>Download</button>
    </div>)}</div>
}
