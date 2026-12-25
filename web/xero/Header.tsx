import { SiteIcon } from '../SiteIcon'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clientName } from '../../business/statementAccounts.mjs'
import { Glyph, type Bank } from './Controls'
import { accountPath, demoName, homePath, isPine, organizationInitials, organizationName, path, reportPages, xeroQuery } from './common'
import './header.css'

const tools = [
  ['Search','search'],['Help and support','help'],
  ['Notifications','bell'],
] as const

type Item = { label:string, href:string, shortcut?:string }
type Group = { heading?:string, items:Item[] }
type Section = { label:string, active:boolean, groups:Group[] }
const item = (label:string,href:string):Item=>({label,href})
const group = (...items:Item[]):Group=>({items})

function sections(page:string):Section[] {
  return [
    {label:'Sales',active:['sales-overview','invoices','statements','quotes'].includes(page),groups:[
      group(item('Sales overview',path('sales-overview')),item('Invoices',path('invoices')),
        item('Quotes',path('quotes')),item('Statements',path('statements'))),
      group(item('Customers',path('contacts')+xeroQuery('customers')),item('Money received',path('business')+xeroQuery('sales')))
    ]},
    {label:'Purchases',active:['purchases-overview','bills','purchase-orders'].includes(page),groups:[
      group(item('Purchases overview',path('purchases-overview')),item('Bills',path('bills')),item('Purchase orders',path('purchase-orders'))),
      group(item('Suppliers',path('contacts')+xeroQuery('suppliers')),item('Money spent',path('business')+xeroQuery('purchases')))
    ]},
    {label:'Reporting',active:page==='reports'||page==='business'||reportPages.includes(page),groups:[
      group(item('All reports',path('all-reports'))),
      {heading:'Favorite reports',items:[item('Account Transactions',path('account-transactions')),
        item('Accounts Payable Aging Summary',path('payables-aging')),item('Accounts Receivable Aging Summary',path('receivables-aging')),
        item('Income Statement (Profit and Loss)',path('reports')+xeroQuery('income-statement'))]},
      group(item('Bank reconciliation summary',path('reports')),item('Cash summary',path('business'))),
      group(item('Short-term cash flow',path('cash-flow')),item('Business snapshot',path('business-snapshot')))
    ]},
    {label:'Accounting',active:['bank-accounts','bank-rules','chart-of-accounts'].includes(page),groups:[
      group(item('Bank accounts',path()),item('Bank rules',path('bank-rules')),item('Chart of accounts',path('chart-of-accounts')))
    ]},
    {label:'Contacts',active:page==='contacts',groups:[
      group(item('All contacts',path('contacts')),item('Customers',path('contacts')+xeroQuery('customers')),item('Suppliers',path('contacts')+xeroQuery('suppliers'))),
      {heading:'Groups',items:[item('Contractors',path('contacts')+xeroQuery('contractors')),item('Training',path('contacts')+xeroQuery('training'))]}
    ]}
  ]
}

function creationLinks():Item[] {
  return [
    {label:'Invoice',shortcut:'I',href:path('invoices')+xeroQuery('new')},
    {label:'Bill',shortcut:'B',href:path('bills')+xeroQuery('new')},
    {label:'Contact',shortcut:'C',href:path('contacts')+xeroQuery('new')},
    {label:'Quote',shortcut:'Q',href:path('quotes')+xeroQuery('new')},
    {label:'Purchase order',shortcut:'O',href:path('purchase-orders')+xeroQuery('new')}
  ]
}

const drawerIcons:Record<string,string>={
  Home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
  Sales:'M3 19V5m0 14h18M6 14l5-5 4 3 6-7m-6 0h6v6',
  Purchases:'M2 4h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m9 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  Reporting:'M3 21h18M5 18v-7h3v7m3 0V4h3v14m3 0V8h3v10',
  Accounting:'M2 8l10-5 10 5H2zm3 3v6m5-6v6m4-6v6m5-6v6M3 20h18',
  Contacts:'M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21a8 7 0 0 1 16 0M18 5a4 4 0 0 1 0 7m1 3q3 1 3 6',
}
function DrawerIcon({name}:{name:string}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={drawerIcons[name]}/>
  </svg>
}

function Search({banks,entries}:{banks:Bank[],entries:Section[]}) {
  const [text,setText]=useState('')
  const query=text.trim().toLowerCase()
  const accounts=banks.flatMap(({account:a,batch})=>{
    const name=a.name+' · '+a.id+' · '+a.last4
    return [item(name,accountPath(a.id,'transactions')),
      item(name+' · Bank statements',accountPath(a.id,'statements')),
      item(name+' · Reconcile',accountPath(a.id,'reconcile')),
      ...(a.disconnected && (!batch || a.bank)?[item(name+' · Import bank statement',accountPath(a.id,'import'))]:[])]
  })
  const links=entries.flatMap(section=>section.groups.flatMap(group=>group.items))
  const results=new Map<string,string>()
  for (const {href,label} of [
    item('Home',homePath()),item('Bank reconciliation summary',path('reports')),item('Cash summary',path('business')),
    item('Contacts',path('contacts')),item('Bank Summary',path('reports')+xeroQuery('bank-summary')),...links,
    item('Awaiting payment invoices',path('invoices')+xeroQuery('awaiting')),...accounts
  ]) {
    if (href && !results.has(href) && label.toLowerCase().includes(query)) results.set(href,label)
  }
  return <div className="xnh-group">
    <input type="search" autoFocus aria-label="Search in Business Books" placeholder="Search in Business Books" value={text} onChange={e=>setText(e.target.value)}
      onKeyDown={e=>{
        const first=results.keys().next().value
        if (e.key==='Enter' && query && results.size===1 && first && !e.nativeEvent.isComposing) location.assign(first)
      }}/>
    {Array.from(results,([href,label])=><a key={href} href={href}>{label}</a>)}
    {!results.size && <p role="status">No results found</p>}
  </div>
}

export default function Header({page,banks}:{page:string,banks:Bank[]}) {
  const pine=isPine()
  const createItems=creationLinks()
  const org=organizationName()
  const entries=sections(page)
  const disconnected=banks.filter(b=>b.account.disconnected)
  const available=disconnected.filter(b=>!b.batch)
  const [open,setOpen]=useState('')
  const nav=useRef<HTMLElement>(null)

  useEffect(()=>{
    const bar=nav.current
    if (open!=='Primary navigation' || !bar) return
    bar.style.setProperty('--drawer-top',bar.getBoundingClientRect().bottom+'px')
  },[open])

  useEffect(()=>{
    function closeOutside(e:Event) {
      if (e.target instanceof Node && !nav.current?.contains(e.target)) setOpen('')
    }
    function key(e:KeyboardEvent) {
      if (e.key==='Escape' && open) {
        nav.current?.querySelector<HTMLButtonElement>('button[aria-expanded=true]')?.focus()
        setOpen('')
      }
      if (!e.ctrlKey || !e.altKey || e.metaKey || e.shiftKey || e.repeat || document.querySelector('dialog[open]')) return
      const target=createItems.find(entry=>'Key'+entry.shortcut===e.code)
      if (target?.href) {
        e.preventDefault()
        location.assign(target.href)
      }
    }
    document.addEventListener('pointerdown',closeOutside)
    document.addEventListener('focusin',closeOutside)
    document.addEventListener('keydown',key)
    return ()=>{
      document.removeEventListener('pointerdown',closeOutside)
      document.removeEventListener('focusin',closeOutside)
      document.removeEventListener('keydown',key)
    }
  },[open])

  function menu(name:string,label:ReactNode,content:ReactNode,style='',active=false) {
    const expanded=open===name
    const id='xnh-'+name.replace(/[^a-zA-Z0-9]+/g,'-')
    return <div key={name} className={'xnh-item '+style+(active?' xnh-current':'')}>
      <button type="button" className="xnh-trigger" aria-label={name} aria-expanded={expanded} aria-controls={expanded?id:undefined}
        title={typeof label==='string'?undefined:name} onClick={()=>setOpen(expanded?'':name)}>{label}</button>
      {expanded && <div id={id} className="xnh-panel" onClick={e=>{
        if (name==='Primary navigation' && e.target===e.currentTarget) setOpen('')
        else if (e.target instanceof Element && e.target.closest('a')) setOpen('')
      }}>{content}</div>}
    </div>
  }
  function renderGroups(groups:Group[]) {
    return groups.map(({heading,items},index)=><div key={index} className="xnh-group">
      {heading && <h2>{heading}</h2>}
      {items.map(({label,href,shortcut})=><a key={label} href={href}>{label}
        {shortcut && <span className="xnh-keys"><kbd>Ctrl</kbd><kbd>Opt</kbd><kbd>{shortcut}</kbd></span>}
      </a>)}
    </div>)
  }
  function tool(name:string) {
    switch (name) {
      case 'Search':return <Search banks={banks} entries={entries}/>
      case 'Help and support':return <div className="xnh-group">
        <h2>Bank reconciliation</h2><p>Open a bank account to review its statement lines. Enter a contact and account on the Create tab, then click OK to reconcile.</p>
        <a href={path('bank-rules')}>Review bank rules</a>
      </div>
      case 'Notifications':return <div className="xnh-group">
        <h2>Notifications</h2>
        {pine && available.length?available.map(({account:a})=>
          <a key={a.id} href={accountPath(a.id,'statements')}>Bank feed disconnected · {a.name}</a>):<p>No new notifications</p>}
      </div>
    }
  }
  const organizations=<div className="xnh-group">
    <h2>Organizations</h2>
    <p aria-current="true">{org}<span aria-hidden="true">✓</span></p>
    <a href={homePath(!pine)}>{pine?demoName:clientName}</a>
  </div>
  const home=<a className="xnh-home" aria-label="Home" aria-current={page==='dashboard'?'page':undefined} href={homePath()}>Home</a>
  const create=renderGroups([{heading:'Create new',items:createItems},...(pine?[group(
    ...available.map(({account:a})=>item('Import a Statement · '+a.name,accountPath(a.id,'import'))),
    item('Create bank rule',path('bank-rules')+xeroQuery('new'))
  )]:[])])
  return <header className="xnh">
    <nav ref={nav} aria-label="Top navigation bar" className="xnh-nav">
      {menu('Primary navigation',<Glyph icon="menu"/>,<div className="xnh-drawer">
        <details className="xnh-company" name="xnh-primary">
          <summary><span aria-hidden="true">{organizationInitials()}</span>{org}</summary>
          {organizations}
        </details>
        <a href={homePath()} aria-label="Home" aria-current={page==='dashboard'?'page':undefined}>
          <DrawerIcon name="Home"/>Home
        </a>
        {entries.map(({label,groups})=>
          <details key={label} name="xnh-primary">
            <summary><DrawerIcon name={label}/>{label}</summary>{renderGroups(groups)}
          </details>)}
      </div>,'xnh-mobile')}
      <a className="xnh-logo" href={homePath()} aria-label="Business Books"><SiteIcon id="xero" size={32}/><strong>Books</strong></a>
      {menu('Toggle Organization menu '+org,<><span className="xnh-short">{organizationInitials()}</span><span className="xnh-long">{org}</span></>,organizations,'xnh-org')}
      <ul className="xnh-links" aria-label="Primary navigation items">
        <li>{home}</li>
        {entries.map(section=><li key={section.label} aria-label={section.label}>
          {menu(section.label,section.label,renderGroups(section.groups),'',section.active)}
        </li>)}
      </ul>
      <div className="xnh-tools">
        {menu('Create new',<Glyph icon="plus"/>,create)}
        <ul className="xnh-tool-list" aria-label="Tools">
          {tools.map(([name,icon])=><li className="xnh-wide" data-tool={icon} key={name} aria-label={name}>
            {menu(name,<Glyph icon={icon}/>,tool(name))}
          </li>)}
          <li className="xnh-overflow" aria-label="More tools">
            {menu('More tools',<Glyph icon="dots"/>,tools.map(([name,icon])=><details data-tool={icon} key={name}>
              <summary><Glyph icon={icon}/>{name}</summary>{tool(name)}
            </details>))}
          </li>
        </ul>
        {menu('User menu (Claire Lin)','CL',<div className="xnh-group"><h2>Claire Lin</h2><p>{org}</p></div>,'xnh-user')}
      </div>
    </nav>
  </header>
}
