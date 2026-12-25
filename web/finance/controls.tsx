import { useEffect, useRef, type ReactNode } from 'react'
import type { AppProps, Entry, Expense } from '../../contract'
import { money } from './shared'

export const readOnly = document.documentElement.dataset.readOnly === 'true'
export type Go = (path:string)=>void
export type Page = AppProps & {go:Go}
export const reportPath = 'reports/profit-loss'
export function matches(row:Expense|Entry, query:string) {
  const text = query.toLowerCase().trim()
  return [row.id,row.reference,row.account,row.memo,money(row.amount),(row.amount/100).toFixed(2),
    ...('payee' in row ? [row.payee,row.category,row.description] : [])].some(v=>v.toLowerCase().includes(text))
}

const paths = {
  menu:'M3 5h18M3 12h18M3 19h18',
  dashboard:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  bill:'M3 4h18v16H3zM7 9h10M7 13h4m3 3h3',
  expense:'M5 2h14v20l-3.5-2-3.5 2-3.5-2L5 22zM9 7h6M9 11h6M9 15h3',
  vendors:'M16 20v-2a6 5 0 0 0-12 0v2zm-6-9a4 4 0 1 0 0-8 4 4 0 1 0 0 8M17 4q6 3 0 7m1 3q4 1 3 6',
  reports:'M3 3v18h18M8 16v-5m5 5V4m5 12V8',
  bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0M12 2v1',
  clock:'M3 12a9 9 0 1 0 2-5L2 10m0-5v5h5m5-3v6l3 2',
  print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM18 11h1',
  gear:'M9.6 3.9 10.4 2h3.2l.8 1.9 2 .9 2-.7 2.3 2.3-.8 2 .9 2 1.2.4v3l-1.9.7-.9 2 .7 2-2.3 2.3-2-.8-2 .8-.5 1.2h-3l-.8-1.9-2-.8-2 .7-2.3-2.3.8-2-.8-2L2 13v-3l1.9-.7.8-2-.7-2L6.3 3l1.7.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
}
export function Glyph({name}:{name:keyof typeof paths}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}

export function Menu({label,title,children,side='',style=''}:{
  label:ReactNode,title?:string,children:ReactNode,side?:string,style?:string
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(()=>{
    const close = (e:Event) => {
      if (ref.current && (e instanceof KeyboardEvent ? e.key==='Escape' : !ref.current.contains(e.target as Node))) ref.current.open=false
    }
    document.addEventListener('pointerdown',close)
    document.addEventListener('keydown',close)
    return ()=>{document.removeEventListener('pointerdown',close); document.removeEventListener('keydown',close)}
  },[])
  return <details ref={ref} className={'q-menu '+side}>
    <summary className={style} aria-label={title} title={title}>{label}</summary>
    <div className="q-pop" onClick={e=>{if ((e.target as Element).closest('button')) ref.current!.open=false}}>{children}</div>
  </details>
}

export function NewMenu({go,sidebar=false}:{go:Go,sidebar?:boolean}) {
  const groups = {
    Customers:[['Sales receipt','audit#new-receipt']],
    Vendors:[['Expense','expenses#new-expense'],['Check','expenses#new-check'],['Bill','bills#new-bill']],
    Team:[['Team expense','expenses#new-team']],
    Other:[['Bank deposit','deposits#new'],['Journal entry','audit#new-journal']],
  }
  return <Menu label={sidebar?'+ New':'New transaction  ▾'} side={sidebar?'mega':'new'} style={sidebar?'q-add':'q-primary'}>
    {Object.entries(groups).map(([name,items])=><section key={name}><strong>{name}</strong>
      {items.map(([label,path])=><button key={label} onClick={()=>go(path)}>{label}</button>)}</section>)}
  </Menu>
}
