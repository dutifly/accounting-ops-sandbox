import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { forms } from '../../business/w9Forms.mjs'

// A synthetic record of the fields used in the exercise. No government template.
export async function renderW9(filename) {
  const form = forms.find(item => item.filename === filename)
  if (!form) throw new Error('Unknown W-9 record')
  const pdf = await PDFDocument.create({ updateMetadata: false })
  pdf.setTitle(filename)
  const page = pdf.addPage([612, 792])
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const blue = rgb(.05, .24, .38)
  const text = (value, y, size = 12, font = regular, x = 48) =>
    page.drawText(value, { x, y, size, font, color: blue })
  text('PINE & TRAIL    /    VENDOR RECORDS', 726, 11, bold)
  text('W-9 field summary', 674, 26, bold)
  text('Synthetic training data. Not a tax form. Do not file.', 644)
  const rows = [
    ['Legal name', form.name],
    ['Business name', form.business || '—'],
    ['Tax classification', form.classification === 'LLC' ? 'LLC (Partnership)' : form.classification],
    ['Mailing address', form.address],
    ['City, state and ZIP', form.city],
    ['Example EIN', form.ein],
    ['Signatory', form.signature],
    ['Date signed', form.date],
  ]
  rows.forEach(([label, value], index) => {
    const y = 575 - index * 56
    page.drawLine({ start: { x: 48, y: y + 30 }, end: { x: 564, y: y + 30 }, color: rgb(.8, .85, .88) })
    text(label, y, 12, bold)
    text(value, y, 12, regular, 210)
  })
  return new Blob([await pdf.save()], { type: 'application/pdf' })
}
