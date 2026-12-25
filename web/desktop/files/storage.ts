export type DesktopFile = { name: string; blob: Blob; id?: string; savedAt?: number }
export type SavedFile = DesktopFile & { id: string; savedAt: number }

const database = 'accounting-ops-desktop'
const folder = 'downloads'
const changes = new EventTarget()
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(database + ':files') : null
const notify = () => changes.dispatchEvent(new Event('change'))
channel?.addEventListener('message', notify)

export function subscribe(refresh: () => void) {
  changes.addEventListener('change', refresh)
  window.addEventListener('focus', refresh)
  return () => {
    changes.removeEventListener('change', refresh)
    window.removeEventListener('focus', refresh)
  }
}

// Read the directory and apply the edit in one transaction. Concurrent exports,
// even from different tabs, must never reserve the same name or replace a file.
function directory<T>(mode: IDBTransactionMode, run: (files: SavedFile[], store: IDBObjectStore) => T) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(folder, { keyPath: 'id' })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction(folder, mode)
        const store = tx.objectStore(folder)
        const records = store.getAll()
        let result: T
        records.onsuccess = () => {
          try {
            result = run(records.result, store)
          } catch (error) {
            tx.abort()
            reject(error)
          }
        }
        tx.onabort = () => reject(tx.error)
        tx.oncomplete = () => {
          resolve(result)
          if (mode === 'readwrite') {
            notify()
            channel?.postMessage('change')
          }
        }
      } catch (error) {
        reject(error)
      } finally {
        db.close() // Existing transactions run to completion.
      }
    }
  })
}

export function listDownloads() {
  return directory('readonly', files => files.sort((a, b) => b.savedAt - a.savedAt))
}

const invalid = /[<>:"/\\|?*\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g
const canonical = (name: string) => name.normalize().toLowerCase()

export function saveDownload({ name, blob }: DesktopFile): Promise<DesktopFile> {
  return directory('readwrite', (files, store) => {
    const ext = name.slice(-4)
    const mime = blob.type.split(';')[0]
    if (!(mime === 'application/pdf' && /^\.pdf$/i.test(ext) || mime === 'text/csv' && /^\.csv$/i.test(ext))) {
      throw new Error('Only PDF and CSV files are supported.')
    }
    const stem = name.slice(0, -4).replace(invalid, '_').trim() || 'Download'
    const taken = new Set(files.map(file => canonical(file.name)))
    let candidate = stem + ext
    for (let i = 1; taken.has(canonical(candidate)); i++) candidate = stem + ' (' + i + ')' + ext
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const file = { name: candidate, blob, id, savedAt: Date.now() }
    store.add(file)
    return file
  })
}

export function renameFile(id: string, base: string) {
  return directory('readwrite', (files, store) => {
    const file = files.find(f => f.id === id)
    if (!file) throw new Error('This file is no longer available.')
    const stem = base.trim()
    if (!stem || stem.endsWith('.') || stem.match(invalid)) {
      throw new Error('Use a name without a trailing period or these characters: < > : " / \\ | ? *')
    }
    const name = stem + file.name.slice(-4)
    if (files.some(f => f.id !== id && canonical(f.name) === canonical(name))) {
      throw new Error('A file with this name already exists.')
    }
    store.put({ ...file, name })
  })
}

export function deleteFile(id: string) {
  return directory('readwrite', (_, store) => { store.delete(id) })
}
