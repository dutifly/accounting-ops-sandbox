import { applyLedgerEdit, type LedgerEdit } from './edits'
import { generate } from './data'
import { clients, type Books, type Client } from './types'

type Snapshot = { books: Books; revision: number; generation: number }
export type Portfolio = Record<string, Snapshot>

const namespace = 'accounting-ops-oakridge-2026-v1'
const changes = typeof BroadcastChannel === 'function' ? new BroadcastChannel(namespace) : null
let connection: Promise<IDBDatabase> | undefined

function database() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(namespace, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('clients')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Close other Oakridge tabs and try again.'))
    }).catch(error => {
      connection = undefined
      throw error
    })
  }
  return connection
}

function read(snapshot: Snapshot | undefined, client: Client): Snapshot {
  // Seed data stays out of storage until this client has its first edit.
  return snapshot ?? { books: generate(client), revision: 0, generation: 0 }
}

export async function loadPortfolio(previous?: Portfolio, changedId?: string): Promise<Portfolio> {
  const portfolio: Portfolio = { ...previous }
  const selected = clients.filter(client => !previous || !changedId || client.id === changedId)
  const db = await database()
  const store = db.transaction('clients').objectStore('clients')
  await Promise.all(selected.map(client => {
    return new Promise<void>((resolve, reject) => {
      const request = store.get(client.id)
      request.onsuccess = () => {
        try {
          const old = previous?.[client.id]
          const value = request.result as Snapshot | undefined
          if (!old || (value?.revision ?? 0) !== old.revision || (value?.generation ?? 0) !== old.generation) portfolio[client.id] = read(value, client)
          resolve()
        } catch (error) {
          reject(error)
        }
      }
      request.onerror = () => reject(request.error)
    })
  }))
  return portfolio
}

// Read the latest committed copy inside the same transaction as the write.
export async function write(client: Client, generation: number, revision: number, change: LedgerEdit): Promise<Snapshot> {
  if (document.documentElement.dataset.readOnly === 'true') throw new Error('Read only.')
  const db = await database()
  const next = await new Promise<Snapshot>((resolve, reject) => {
    const tx = db.transaction('clients', 'readwrite')
    const store = tx.objectStore('clients')
    const current = store.get(client.id)
    let value: Snapshot
    current.onsuccess = () => {
      try {
        value = read(current.result, client)
        if (generation !== value.generation || revision !== value.revision) throw new Error('These records changed in another tab. Refresh before editing.')
        applyLedgerEdit(value.books, change)
        value.revision++
        store.put(value, client.id)
      } catch (error) {
        tx.abort()
        reject(error)
      }
    }
    tx.onabort = () => reject(tx.error ?? new Error('The browser could not save your changes.'))
    tx.oncomplete = () => resolve(value)
  })
  changes?.postMessage(client.id)
  return next
}

export function watchPortfolio(refresh: (clientId?: string) => void) {
  const onChange = (event: MessageEvent) => refresh(event.data)
  const reload = () => refresh()
  changes?.addEventListener('message', onChange)
  window.addEventListener('focus', reload)
  window.addEventListener('pageshow', reload)
  return () => {
    changes?.removeEventListener('message', onChange)
    window.removeEventListener('focus', reload)
    window.removeEventListener('pageshow', reload)
  }
}

// Replace all five snapshots atomically. Incrementing the generation also
// invalidates edits opened in other tabs before the reset.
export async function resetPortfolio() {
  if (document.documentElement.dataset.readOnly === 'true') throw new Error('Read only.')
  const seeds = clients.map(client => [client.id, generate(client)] as const)
  const db = await database()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('clients', 'readwrite')
    const store = tx.objectStore('clients')
    for (const [id, books] of seeds) {
      const request = store.get(id)
      request.onsuccess = () => {
        const generation = (request.result?.generation ?? 0) + 1
        store.put({ books, revision: 0, generation }, id)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Could not reset client records.'))
  })
  changes?.postMessage(null)
}
