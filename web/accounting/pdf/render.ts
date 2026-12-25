import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { Client, Movement, SourceFile } from '../types'
import { money } from '../common'

const ink = rgb(.09, .15, .21)
const gray = rgb(.31, .37, .43)
const white = rgb(1, 1, 1)
const border = rgb(.81, .84, .86)
const fog = rgb(.95, .96, .97)
const blue = rgb(.06, .21, .37)
const accents = [rgb(.04, .34, .29), blue, rgb(.53, .23, .09), rgb(.25, .23, .44)]
const dateLabel = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' })
const date = (iso: string) => dateLabel.format(new Date(iso + 'T00:00:00Z'))
const clean = (s: string) => s.replace(/[–—‑−]/g, '-').replace(/[\r\n\t]/g, ' ')
const mask = (digits: string) => '•••• ' + digits

type Fonts = { body: PDFFont; bold: PDFFont; serif: PDFFont; mono: PDFFont }

// Coordinates are measured from the top of the paper in points.
function canvas(page: PDFPage, fonts: Fonts) {
  const {width, height} = page.getSize()
  function text(content: string, x: number, y: number, size: number, style: keyof Fonts = 'body',
                color = ink, max = width - x, align: 'left'|'right'|'center' = 'left') {
    const font = fonts[style]
    const str = clean(content)
    const natural = font.widthOfTextAtSize(str, size)
    const scale = natural > max ? max / natural : 1
    const offset = align === 'left' ? 0 : natural * scale / (align === 'right' ? 1 : 2)
    page.drawText(str, { x:x-offset, y:height-y, size:size*scale, font, color })
  }
  function right(str: string, x: number, y: number, size=10, style: keyof Fonts='body', color=ink, max=120) {
    text(str, x, y, size, style, color, max, 'right')
  }
  function rect(x:number, top:number, w:number, h:number, color=border) {
    page.drawRectangle({x, y:height-top-h, width:w, height:h, color})
  }
  function rule(y:number, x=40, end=width-40) {
    rect(x, y, end-x, .65)
  }
  function label(str:string, x:number, y:number) {
    text(str.toUpperCase(), x, y, 8, 'bold', gray)
  }
  return {text, right, rect, rule, label}
}

function itemized(pdf: PDFDocument, fonts: Fonts, client: Client, file: SourceFile) {
  const credit = file.kind === 'credit'
  const vendor = file.kind === 'bill'
  const seller = vendor ? file.party : client.name
  const recipient = vendor ? client.name : file.party
  const theme = [...seller].reduce((n,c) => n + c.charCodeAt(0), 0)
  const accent = credit ? accents[3] : accents[theme % accents.length]
  const initials = seller.split(/\s+/).filter(w => /[a-z]/i.test(w)).slice(0,2).map(w => w[0]).join('').toUpperCase()
  const lines = file.lines?.length ? file.lines : [{ description:file.memo, qty:1, rate:file.amount }]
  const rows = 9
  for (let start=0; start<lines.length; start+=rows) {
    const {text, rect, right, rule, label} = canvas(pdf.addPage([612,792]), fonts)
    rect(0,0,612,7,accent)
    rect(40,43,39,39,accent)
    text(initials,59.5,68,14,'bold',white,33,'center')
    text(seller,91,60,17,theme%2 ? 'serif' : 'bold',accent,270)
    text(vendor ? 'Accounts receivable' : client.address,91,77,9,'body',gray,270)
    right(credit ? 'Credit memo' : 'Invoice',572,61,27,'bold',ink,189)
    right(file.ref,572,80,12,'bold',accent,189)
    rule(105)
    label(credit ? 'Issued to' : 'Bill to',40,138)
    text(recipient,40,161,14,'bold',ink,260)
    if (vendor) {
      text(client.address,40,180,10,'body',ink,260)
      text(client.email,40,196,10,'body',gray,260)
    }
    label('Issue date',330,137)
    right(date(file.date),572,137,11)
    if (file.due) {
      label('Due date',330,161)
      right(date(file.due),572,161,11)
    }
    if (file.version) {
      label('Version',330,185)
      right(String(file.version),572,185,11)
    }
    rect(40,222,532,30,accent)
    text('Description',52,241,10,'bold',white)
    right('Qty',353,241,10,'bold',white)
    right('Unit price',454,241,10,'bold',white)
    right('Amount',560,241,10,'bold',white)
    let y=252
    for (const line of lines.slice(start,start+rows)) {
      text(line.description,52,y+22,10,'body',ink,258)
      right(String(line.qty),353,y+22,10,'body',ink,32)
      right(money(line.rate),454,y+22,10,'body',ink,90)
      right(money(Math.round(line.rate*line.qty)),560,y+22,10,'bold',ink,92)
      rule(y+37)
      y+=37
    }
    if (start+rows < lines.length) {
      right('Continued on next page',572,y+32,10,'body',gray)
      continue
    }
    rect(310,y+18,262,48,fog)
    text(credit ? 'Credit (USD)' : 'Total (USD)',323,y+48,12,'bold',ink)
    right(money(file.amount),560,y+49,18,'bold',accent,131)
    if (file.memo && file.memo !== lines[0].description) {
      label('Memo',40,y+96)
      text(file.memo,40,y+117,11,'body',ink,526)
    }
  }
}

function receipt(pdf: PDFDocument, fonts: Fonts, client: Client, file: SourceFile) {
  const lines = file.lines?.length ? file.lines : [{ description:file.memo, qty:1, rate:file.amount }]
  const height = 386 + 37 * lines.length
  const {text, right, rect, rule} = canvas(pdf.addPage([348,height]),fonts)
  const center = (s:string, y:number, size:number, style:keyof Fonts='mono', color=ink) =>
    text(s,174,y,size,style,color,294,'center')
  center(file.party,44,19,'bold')
  center('PURCHASE RECEIPT',65,10)
  center(date(file.date),84,10)
  for (let x=23; x<325; x+=6) rect(x,104,3,.8,gray)
  const customerName = file.location?.startsWith('Summit Ridge') ? 'Summit Ridge Contracting LLC' : client.name
  const customerEmail = file.from === 'Derek Morales' ? 'derek@summitridge.example' : client.email
  text('Receipt',24,130,10,'mono')
  right(file.ref,324,130,10,'mono',ink,214)
  text('Customer',24,150,10,'mono')
  right(customerName,324,150,10,'mono',ink,216)
  rule(168,24,324)
  let y=190
  for (const line of lines) {
    text(line.description,24,y,11,'bold',ink,210)
    right(money(Math.round(line.qty*line.rate)),324,y,11,'mono',ink,85)
    text(line.qty+' x '+money(line.rate),24,y+14,9,'mono',gray)
    y+=37
  }
  rule(y,24,324)
  text('PAID (USD)',24,y+29,13,'bold')
  right(money(file.amount),324,y+29,17,'bold',ink,146)
  if (file.memo !== lines[0].description) center(file.memo,y+55,10,'body')
  center('Thank you for your business.',y+95,10)
  center(customerEmail,y+113,9,'mono',gray)
}

function statement(pdf:PDFDocument, fonts:Fonts, client:Client, file:SourceFile, movements:Movement[]) {
  const { start, end, opening, closing, account } = file
  if (!start || !end || opening === undefined || closing === undefined || !account)
    throw new Error('Incomplete statement period')
  const rows = movements
    .filter(m => m.account === account && m.date >= start && m.date <= end)
    .sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const card = account === 'card'
  const factor = card ? -1 : 1
  let increases = 0, decreases = 0
  for (const tx of rows) {
    const delta = factor*tx.amount
    if (delta > 0) increases += delta
    else decreases += delta
  }
  if (factor * opening + increases + decreases !== factor * closing)
    throw new Error('Statement movements do not match the closing balance')
  const title = card ? 'Business credit card' : 'Business checking'
  const accent = card ? accents[3] : blue
  const period = date(start) + ' - ' + date(end)
  let cursor = 0
  let balance = factor*opening
  do {
    const {text, right, rect, rule, label} = canvas(pdf.addPage([612,792]),fonts)
    rect(0,0,612,8,accent)
    text('Clearbend Bank',40,52,24,'serif',accent)
    right('ACCOUNT STATEMENT',572,38,9,'bold',gray)
    right(period,572,56,11,'bold',ink,228)
    rule(73)
    text(client.name,40,100,13,'bold',ink,260)
    right(title+'   '+mask(client[account]),572,100,12,'bold',accent,250)
    text(client.address,40,117,10,'body',gray,295)
    right(file.ref,572,117,9,'body',gray,195)
    let y = 142
    if (cursor === 0) {
      const summary = [
        [card ? 'Previous balance' : 'Opening balance', opening * factor],
        [card ? 'Charges' : 'Deposits & credits', increases],
        [card ? 'Payments & credits' : 'Withdrawals', decreases],
        [card ? 'New balance' : 'Closing balance', closing * factor],
      ] as const
      rect(40,y,532,63,fog)
      summary.forEach(([name, value], index) => {
        const x = 40+index*133
        if (index === 3) rect(x,y,133,63,accent)
        text(name,x+11,y+20,9,'body',index===3 ? white : gray,115)
        text(money(value),x+11,y+44,14,'bold',index===3 ? white : ink,115)
      })
      text(card ? 'Charges increase the card balance. Payments reduce the balance.' :
        'Posted transactions only. Pending authorizations are excluded.',40,y+82,9,'body',gray)
      y+=102
    }
    label('Posted',40,y)
    label('Merchant / description',100,y)
    label('Reference',301,y)
    right('AMOUNT',479,y,8,'bold',gray)
    right('BALANCE',572,y,8,'bold',gray)
    y+=10
    rule(y)
    while (cursor < rows.length && y+31 <= 726) {
      const tx = rows[cursor++]
      const delta = factor*tx.amount
      balance += delta
      text(tx.date.slice(5).replace('-','/'),40,y+18,10)
      text(tx.party,100,y+13,10,'bold',ink,193)
      text(tx.memo,100,y+24,8,'body',gray,193)
      text(tx.ref,301,y+13,9,'body',ink,88)
      if (tx.ref !== tx.id) text(tx.id,301,y+24,8,'body',gray,88)
      right(money(delta),479,y+18,10,'body',ink,83)
      right(money(balance),572,y+18,10,'bold',ink,88)
      y+=31
      rule(y)
    }
    const more = cursor < rows.length
    right(more ? 'Balance carried forward' : 'End of statement',475,y+15,9,'bold',gray,165)
    right(money(balance),572,y+15,10,'bold',accent,88)
  } while (cursor < rows.length)
}

export async function render(client: Client, movements: Movement[], file: SourceFile) {
  const pdf = await PDFDocument.create({ updateMetadata:false })
  pdf.setTitle(file.name)
  pdf.setAuthor('Oakridge Accounting Services')
  pdf.setSubject('Business records for ' + client.name)
  pdf.setCreationDate(new Date(file.date+'T12:00:00Z'))
  const fonts:Fonts = {
    body: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    serif: await pdf.embedFont(StandardFonts.TimesRomanBold),
    mono: await pdf.embedFont(StandardFonts.Courier),
  }
  if (file.kind === 'statement') statement(pdf,fonts,client,file,movements)
  else if (file.kind === 'receipt') receipt(pdf,fonts,client,file)
  else itemized(pdf,fonts,client,file)

  const pages = pdf.getPages()
  pages.forEach((page,i) => {
    const {width,height} = page.getSize()
    const margin = width < 400 ? 24 : 40
    const {rule,text,right} = canvas(page,fonts)
    rule(height-44,margin,width-margin)
    text('OAKRIDGE ACCOUNTING SERVICES   /   USD', margin,height-27,8,'bold',gray)
    right('Page '+(i+1)+' of '+pages.length,width-margin,height-27,8,'body',gray)
  })
  const bytes = await pdf.save()
  return new Blob([new Uint8Array(bytes)], { type:'application/pdf' })
}
