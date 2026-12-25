import { AS_OF, type Books, type Invoice, type Mail } from './types'
import { routeMail } from '../../business/mail.mjs'
import { adjustTotal } from './adjustments'
import { adjust, createDocument, recordPayment, type Register } from './books/posting'

export type LedgerEdit =
  | { kind: 'amount'; type: 'bill' | 'deposit'; id: string; amount: number }
  | { kind: 'create'; register: Register; input: Invoice }
  | { kind: 'payment'; register: Register; original: Invoice; date: string; amount: number }
  | { kind: 'journal'; date: string; ref: string; memo: string; debit: string; credit: string; amount: number }
  | { kind: 'clear'; changes: [string, boolean][] }
  | { kind: 'cell'; id: string; row: number; col: number; original: string; value: string }
  | { kind: 'read'; thread: string }
  | { kind: 'draft'; draft: Mail & {threadId?:string}; discard: boolean }

function text(value: string, max: number) {
  if (typeof value !== 'string' || value.length > max) throw new Error('Invalid text field.')
  return value
}

function day(value: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(text(value, 10))) throw new Error('Invalid date.')
  const date = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value) throw new Error('Invalid date.')
  return value
}

// Apply one operation to the latest books in the IndexedDB transaction.
export function applyLedgerEdit(books: Books, edit: LedgerEdit) {
  if ((edit.kind === 'create' || edit.kind === 'payment') && !['invoices', 'bills'].includes(edit.register)) {
    throw new Error('Unknown register.')
  }
  switch (edit.kind) {
    case 'amount':
      return adjustTotal(books, edit.type, edit.id, edit.amount)
    case 'create': {
      const row = edit.input
      if (row.documentId && !books.files.some(f => f.id === row.documentId && f.kind === (edit.register === 'bills' ? 'bill' : 'invoice'))) throw new Error('Unknown source file.')
      return createDocument(books, edit.register, {
        id: '', date: day(row.date), due: day(row.due), ref: text(row.ref, 90), party: text(row.party, 140),
        memo: text(row.memo, 500), documentId: row.documentId || undefined, paid: 0, credited: 0, total: row.total,
        lines: row.lines.map(line => ({ description: text(line.description, 220), qty: line.qty, rate: line.rate })),
      })
    }
    case 'payment':
      return recordPayment(books, edit.register, edit.original, day(edit.date), edit.amount)
    case 'journal':
      return adjust(books, day(edit.date), text(edit.ref, 90), text(edit.memo, 500), edit.debit, edit.credit, edit.amount)
    case 'clear': {
      const valid = new Set(books.journal.map(j => j.id))
      const state = new Set(books.cleared)
      for (const [id, marked] of edit.changes) {
        if (!valid.has(id) || typeof marked !== 'boolean') throw new Error('Invalid journal selection.')
        if (marked) state.add(id)
        else state.delete(id)
      }
      books.cleared = [...state]
      return
    }
    case 'cell': {
      const { id, row, col, original, value } = edit
      const target = books.sheets.find(s => s.id === id)
      if (!Number.isInteger(row) || !Number.isInteger(col) || typeof original !== 'string' ||
          !target || target.rows[row]?.[col] !== original) throw new Error('This cell has changed. Reopen it before editing.')
      target.rows[row][col] = text(value, 2000)
      return
    }
    case 'read':
      for (const m of books.mail) if (m.thread === edit.thread && m.folder === 'Inbox') m.read = true
      return
    case 'draft': {
      const { draft, discard } = edit
      const prior = books.mail.find(m => m.folder === 'Drafts' &&
        (m.id === draft.id || Boolean(draft.thread && m.thread === draft.thread)))
      if ((draft.id && !prior) || (prior && (prior.id !== draft.id || prior.time !== draft.time))) {
        throw new Error('This draft changed in another tab. Reopen the latest version.')
      }
      if (discard) {
        if (!prior) throw new Error('Unknown draft.')
        books.mail = books.mail.filter(m => m !== prior)
        return
      }
      // Stamp drafts after the latest item in the fixed business day.
      const last = books.mail.filter(m => m.date === AS_OF).map(m => m.time).sort().at(-1) || '17:00'
      const [h,min] = last.split(':').map(Number)
      const minutes = Math.min(1439, h*60+min+1)
      const time = String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
      const record = { date: AS_OF, time, to: text(draft.to, 500), subject: text(draft.subject, 500), body: text(draft.body, 12000) }
      text(draft.thread, 200)
      if (prior && prior.thread !== draft.thread) throw new Error('This draft changed in another tab.')
      const routing = routeMail(books.mail, draft, prior, () => 'T-'+crypto.randomUUID())
      const attachments = draft.attachments ?? prior?.attachments ?? []
      if (!Array.isArray(attachments) || !attachments.every(id => books.files.some(f => f.id === id))) {
        throw new Error('An attached document is no longer available.')
      }
      const saved: Mail = { ...record, ...routing, id: prior?.id ?? 'D-'+crypto.randomUUID(),
        folder: 'Drafts', from: 'team@oakridge.example', read: true, attachments }
      if (prior) books.mail[books.mail.indexOf(prior)] = saved
      else books.mail.unshift(saved)
      return
    }
    default: throw new Error('Unsupported ledger edit.')
  }
}
