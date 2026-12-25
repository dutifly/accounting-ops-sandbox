// Quoting alone does not stop a spreadsheet from evaluating a pasted formula.
function field(value) {
  if (typeof value === 'number') return (value / 100).toFixed(2)
  const text = /^(?:[\t\r\n]|\s*[=+@-])/.test(value) ? "'" + value : value
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

// Numbers in both exports are USD cents; dates, IDs and references stay text.
export function csv(rows) {
  return rows.map(row => row.map(field).join(',') + '\r\n').join('')
}

export function depositReport(entries) {
  const columns = ['id', 'date', 'reference', 'account', 'amount', 'memo']
  return csv([columns, ...entries.map(entry => columns.map(key => entry[key]))])
}
