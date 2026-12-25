import { clientName, statementAccounts, statementFilenames } from '../business/statementAccounts.mjs'
import { headings } from '../business/statementImport.mjs'
import { csv } from './csv.mjs'
import { InputError } from './store.mjs'

export function statementFile(path) {
  return statementFilenames.find(name => path === '/api/bank-statements/' + name)
}

// The draft for the first two accounts has the right totals but misaligned
// descriptions. Compare each reference with the issued monthly statement.
function monthEnd(account, draft) {
  const second = account.id === 'CB-02'
  const mixup = draft && account.id !== 'CB-03'
  const supplies = second ? 'FACILITY SUPPLY *IND SUPP' : 'BOX SUPPLY *SHIPPING SUPP'
  const software = second ? 'MEETING DESK *TEAM PLAN' : 'DESIGN DESK *DESIGN SUITE'
  const detail = second ? 'VIDEO TEAM PLAN' : 'CREATIVE TEAM PLAN'
  return [
    [28, second ? 183950 : 164000, 'STORE ADMIN *TRANSFER 884' + account.id.at(-1)],
    [28, second ? -73540 : -48000, mixup ? software : supplies],
    [29, second ? -3200 : -5999, mixup ? detail : software],
    [29, -18950, 'PARCEL EXPRESS *BILLING CTR 4409'],
    [30, -6050, 'METRO FIBER *BUS FIBER 9912'],
    [30, -1500, 'SVC CHG COMML CHK'],
  ].map(([day, amount, description], i) => ({
    date: '2026-11-' + day, amount, description, reference: account.id.replace('-', '') + '-00' + (11 + i),
  }))
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = cents => usd.format(cents / 100)

async function statementPdf(account, lines, redacted) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const pdf = await PDFDocument.create({ updateMetadata: false })
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  pdf.setTitle('Clearbend Bank | ' + account.id + ' | November 2026')
  const navy = rgb(.06, .2, .32)
  const teal = rgb(.04, .42, .4)
  const faint = rgb(.94, .97, .97)
  let balance = account.opening
  for (const [index, transactions] of [account.synced, lines].entries()) {
    const page = pdf.addPage([612, 792])
    const label = (x, y, text, size = 10, font = regular, right = false, color = navy) => {
      if (right) x -= font.widthOfTextAtSize(text, size)
      page.drawText(text, { x, y, size, font, color })
    }
    label(34, 739, 'Clearbend Bank', 23, bold)
    label(578, 747, 'COMMERCIAL CHECKING  /  USD', 10, bold, true, teal)
    label(578, 729, 'November 1 - 30, 2026', 11, regular, true)
    label(34, 698, redacted ? 'Pine & Trail [REDACTED]' : clientName, 12, bold)
    label(578, 698, account.id + '   /   Account ending ' + account.last4, 11, bold, true)
    label(34, 678, redacted ? 'Redacted copy' : account.name)
    const header = index === 0 ? 'November 1 - 27' : 'November 28 - 30'
    label(34, 632, header, 15, bold)
    label(578, 632, 'Opening balance   ' + money(balance), 12, bold, true)
    for (const [x, title] of [[40, 'DATE'], [114, 'DESCRIPTION'], [308, 'REFERENCE'], [480, 'AMOUNT'], [572, 'BALANCE']]) {
      label(x, 595, title, 9, bold, x >= 480, teal)
    }
    let y = 562
    for (const [i, row] of transactions.entries()) {
      balance += row.amount
      if (i % 2 === 0) page.drawRectangle({ x: 34, y: y - 12, width: 544, height: 33, color: faint })
      label(40, y, row.date, 9)
      label(114, y, row.description, 9)
      label(308, y, row.reference, 9)
      label(480, y, money(row.amount), 10, regular, true)
      label(572, y, money(balance), 10, regular, true)
      y -= 38
    }
    page.drawLine({ start: { x: 34, y: y + 12 }, end: { x: 578, y: y + 12 }, color: teal })
    label(34, y - 14, index === 0 ? 'Balance through November 27' : 'Closing balance, November 30', 12, bold)
    label(572, y - 14, money(balance), 12, bold, true)
    label(34, 38, 'Synthetic statement   /   Training use only', 10, regular, false, teal)
    label(578, 38, 'Page ' + (index + 1) + ' of 2', 10, regular, true)
  }
  if (balance !== account.closing) throw new Error('Statement does not balance for ' + account.id)
  return pdf.save()
}

export async function serveStatement(req, res, name) {
  if (req.method !== 'GET') throw new InputError('Read-only statement.', 405)
  if (!statementFilenames.includes(name)) throw new InputError('Statement not found.', 404)
  const account = statementAccounts.find(a => name.startsWith(a.id + '-'))
  const lines = monthEnd(account, name.endsWith('-Import-Draft.csv'))
  const isPdf = name.endsWith('.pdf')
  const bytes = isPdf
    ? await statementPdf(account, lines, name.endsWith('-Redacted.pdf'))
    : csv([headings, ...lines.map(row => [row.date.replaceAll('-', '/'), row.amount, '', row.description, row.reference])])
  res.setHeader('Content-Type', isPdf ? 'application/pdf' : 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', 'inline; filename="' + name + '"')
  res.end(bytes)
}
