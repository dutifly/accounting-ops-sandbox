import { useState } from 'react'
import { Icon } from '../../office/Icons'
import { openDocument } from '../pdf'
import { link } from '../common'
import type { AppProps, SourceFile } from '../types'
import { PdfIcon } from './Common'

type FileProps = Pick<AppProps,'books'|'client'> & {file:SourceFile}

export function DocumentButton({file, books, client, download, label}:FileProps & {download?:boolean;label?:string}) {
  const [error,setError] = useState(false)
  return <>
    <button type="button" className="oak-document" title={(download ? 'Download ' : 'Open ') + file.name}
      onClick={() => {
        setError(false)
        openDocument(client,books,file.id,download).catch(() => setError(true))
      }}>
      {download ? <Icon name="download" size={16}/> : <PdfIcon/>}
      {label || (download ? 'Download PDF' : file.name)}
    </button>
    {error && <small role="alert">Couldn’t open {file.name}. Try again.</small>}
  </>
}

export function Attachment(props:FileProps) {
  return <div className="oak-attachment">
    <DocumentButton {...props}/>
    <div><DocumentButton {...props} download/>
      <a href={link(props.client.id,'drive','file',props.file.id)}>Show in Document Vault</a></div>
  </div>
}
