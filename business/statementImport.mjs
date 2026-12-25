// The same validation runs on the preview and on the original CSV at commit time.
// Clearbend references identify the account even when two statement totals match.
export const headings = ['*Date','*Amount','Payee','Description','Reference']
export const categories = [
  '4000 — Sales', '4010 — Wholesale Sales', '5200 — Freight', '5310 — Warehouse Supplies',
  '5340 — Facilities & Maintenance Supplies', '6000 — Rent', '6100 — Office Supplies',
  '6120 — Utilities', '6200 — Payroll', '6210 — Fuel', '6240 — Software Subscriptions', '6300 — Bank Fees',
]
const formats = [headings, ['Date','Description','Amount'], ['Date','Description','Amount','Reference']]

function fields(line) {
  const values = []
  const field = /("(?:[^"]|"")*"|[^",]*)(,|$)/y
  do {
    const match = field.exec(line)
    if (!match || values.length === headings.length) throw Error('Check CSV quoting and columns.')
    const value = match[1]
    values.push((value.startsWith('"') ? value.slice(1,-1).replaceAll('""','"') : value).trim())
    if (!match[2]) return values
  } while (true)
}

function postingDate(value, manual) {
  if (manual) {
    const iso = value.replaceAll('/','-')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(Date.parse(iso)) || !new Date(iso).toISOString().startsWith(iso)) {
      throw Error('Enter a valid posting date (YYYY-MM-DD or YYYY/MM/DD).')
    }
    return iso
  }
  const iso = /^2026([-\/])11\1(28|29|30)$/.exec(value)
  const us = /^11\/(28|29|30)\/2026$/.exec(value)
  const day = iso?.[2] ?? us?.[1]
  if (!day) throw Error('Only import missing days Nov 28 – Nov 30, 2026. Earlier transactions are already synced.')
  return '2026-11-' + day
}

export function parseStatement(account, csv) {
  if (!account.disconnected || typeof csv !== 'string' || new TextEncoder().encode(csv).length > 32768) {
    throw Error('Choose a statement in UTF-8 CSV format (up to 32 KB).')
  }
  const [header,...records] = csv.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'').split(/\r\n?|\n/)
  if ([header,...records].some(row => /[\p{C}\p{Zl}\p{Zp}\uFFFD]/u.test(row))) throw Error('Use printable text only.')
  const columns = fields(header)
  const format = formats.find(f => f.length === columns.length && f.every((name,i) => columns[i] === name))
  if (!format || !records.length) throw Error('Choose a supported CSV with a header and transaction rows.')
  const manual = account.id.startsWith('BA-') || account.id.startsWith('DA-') || account.id === 'checking' || account.id === 'savings'
  if (manual && records.length > 200) throw Error('Choose a file with 1 to 200 lines.')
  const seen = new Set()
  const lines = records.map((record,i) => {
    const values = fields(record)
    if (values.length !== columns.length) throw Error('Check the number of columns on line '+(i+1)+'.')
    const [rawDate,amount,payee,description,ref] = format === headings ? values : [values[0],values[2],'',values[1],values[3]]
    const date = postingDate(rawDate, manual)
    const clearbend = /^CB(\d{2})-\d{4}$/i.exec(ref ?? '')
    if (!manual && clearbend && account.id !== 'CB-'+clearbend[1]) {
      throw Error('Reference '+ref+' belongs to CB-'+clearbend[1]+'. Choose a statement for '+account.id+'.')
    }
    if (!/^[+-]?\d{1,7}(?:\.\d{1,2})?$/.test(amount) || !Number(amount) ||
        !description || description.length > 250 || payee.length > 120 || ref?.length > 120) {
      throw Error('Check the amount, payee, description or reference on line '+(i+1)+'.')
    }
    const cents = Math.round(Number(amount)*100)
    const key = ref ? 'ref:'+ref : JSON.stringify([date,cents,payee,description])
    if (seen.has(key)) throw Error('Duplicate transaction or reference on line '+(i+1)+'.')
    seen.add(key)
    return { date, amount:cents, payee, description, reference:ref || '' }
  })
  // Missing references get stable local keys without colliding with supplied ones.
  let next = 1
  for (const line of lines) if (!line.reference) {
    while (seen.has('ref:Line '+next)) next++
    line.reference = 'Line '+next++
  }
  const net = lines.reduce((sum,row) => sum+row.amount,0)
  if (!manual && account.syncedBalance+net !== account.closing) throw Error('The calculated closing balance does not match the bank statement.')
  return { lines, net, columns }
}

export { fields as statementFields }
