import { useEffect, useState } from 'react'
import { defaultBankRules, type StatementAccount } from '../../business/statementAccounts.mjs'
import type { StatementBatch } from '../../contract'
import { listDownloads, subscribe, type SavedFile } from '../desktop/files/storage'

export const statementReadOnly = !!document.documentElement.dataset.readOnly

export function useStatementDownloads() {
  const [files, setFiles] = useState<SavedFile[]>([])
  useEffect(() => {
    if (statementReadOnly) return
    let current = true
    const refresh = () => {
      listDownloads()
        .then(items => { if (current) setFiles(items.filter(item => /\.csv$/i.test(item.name))) })
        .catch(() => { if (current) setFiles([]) })
    }
    refresh()
    const stop = subscribe(refresh)
    return () => { current = false; stop() }
  }, [])
  return files
}

export async function fetchStatement(download: SavedFile | undefined, url: string, options?: RequestInit) {
  if (download) return download.blob
  const response = await fetch(url,options)
  const source = await response.blob()
  if (!response.ok) throw Error('Could not open this statement.')
  return source
}

export const remaining = (batch?:StatementBatch) => batch?.lines.filter(line=>!line.coding).length ?? 0
export const bookBalance = (account:StatementAccount,batch?:StatementBatch) =>
  account.syncedBalance + (batch?.lines.reduce((sum,line)=>sum+(line.coding ? line.amount : 0),0) ?? 0)
export const posted = (account:StatementAccount,batch?:StatementBatch) =>
  [...account.synced,...(batch?.lines.filter(line=>line.coding) ?? [])]

// Suggestions depend only on the description the user uploaded.
export const rules = defaultBankRules
export const suggest = (description:string) => rules.find(r=>r.terms.some(term=>description.toUpperCase().includes(term.toUpperCase())))
