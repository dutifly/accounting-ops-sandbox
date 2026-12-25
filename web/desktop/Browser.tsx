import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { SiteIcon as Icon } from '../SiteIcon'
import { address, books, clients, resolveSite, stores, type Site } from './sites'
import { connect, readFrame } from './bridge'
import { saveDownload, type DesktopFile } from './files'
import './browser.css'

type Props = {
  initialSite?: string
  onFocus: () => void
  onOpenFile: (file: DesktopFile) => void
  onDownloads: () => void
  onTitleChange?: (title: string) => void
}
type Tab = {
  id: number
  history: (Site | undefined)[]
  cursor: number
  revision: number
  src?: string
}
const newTab = (id: number, site?: Site): Tab =>
  ({ id, history: [site], cursor: 0, revision: 0, src: site?.url })
const page = (tab: Tab) => tab.history[tab.cursor]
const title = (tab: Tab) => page(tab)?.title ?? 'New tab'

// Keep history per tab. Calling window.history.back() inside a frame could also
// traverse another tab's session history or leave the desktop altogether.
function move(tab: Tab, cursor: number): Tab {
  return { ...tab, cursor, src: tab.history[cursor]?.url, revision: tab.revision + 1 }
}
function visit(tab: Tab, site?: Site, action: 'open' | 'push' | 'replace' = 'open'): Tab {
  if (page(tab)?.url === site?.url) return action === 'open' ? move(tab, tab.cursor) : tab
  const cursor = action === 'replace' ? tab.cursor : tab.cursor + 1
  const history = action === 'replace' ? [...tab.history] : tab.history.slice(0, cursor)
  history[cursor] = site
  // A message from the live site updates the address without resetting its UI.
  const next = { ...tab, cursor, history }
  return action === 'open' ? move(next, cursor) : next
}

const paths = {
  back: 'M20 12H4m7-7-7 7 7 7', forward: 'M4 12h16m-7-7 7 7-7 7',
  reload: 'M20 4v6h-6m6 0a8 8 0 1 0 0 5',
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  new: 'M5 12h14M12 5v14', close: 'M6 6l12 12M6 18 18 6',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18',
  star: 'm12 2 3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 7-1Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
}
function Glyph({ name, filled }: { name: keyof typeof paths; filled?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
function Mark({ site }: { site?: Site }) {
  return site ? <Icon id={site.icon}/> : <Glyph name="globe"/>
}

const bookmarkKey = 'accounting-ops:desktop:bookmarks'
function readBookmarks(): Site[] {
  try {
    const values = JSON.parse(localStorage.getItem(bookmarkKey) || '[]')
    if (Array.isArray(values)) return values.flatMap(value => typeof value === 'string' ? resolveSite(value) ?? [] : [])
  } catch { /* Private browsing may restrict storage. */ }
  return []
}
function useBookmarks() {
  const [saved, setSaved] = useState(readBookmarks)
  useEffect(() => {
    const refresh = () => setSaved(readBookmarks())
    window.addEventListener(bookmarkKey, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(bookmarkKey, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  function toggle(site: Site) {
    const next = saved.some(item => item.url === site.url) ?
      saved.filter(item => item.url !== site.url) : [site, ...saved]
    setSaved(next)
    try {
      localStorage.setItem(bookmarkKey, JSON.stringify(next.map(item => item.url)))
      window.dispatchEvent(new Event(bookmarkKey))
    } catch { /* Keep this window's copy in memory. */ }
  }
  return { saved, toggle }
}

type Open = (site: Site, separate: boolean) => void
function Shortcut({ site, open, saved }: { site: Site; open: Open; saved?: boolean }) {
  function click(event: MouseEvent) {
    if (event.button === 2) return
    event.preventDefault()
    open(site, event.ctrlKey || event.metaKey || event.button === 1)
  }
  return <button type="button" title={site.title + ' — ' + address(site)} aria-label={saved ? site.title : site.name}
    onClick={click} onAuxClick={click}>
    <Mark site={site}/><span>{saved ? site.title : site.name}</span>
    {saved && <small>{new URL(site.url, location.origin).hash.slice(1) || site.name}</small>}
  </button>
}

function Start({ client, setClient, open, saved }: {
  client: string; setClient: (id: string) => void; open: Open; saved: Site[]
}) {
  return <main className="wb-start">
    <section>
      <h1>Bookmarks</h1>
      <div className="wb-heading">
        <h2>Oakridge Accounting · November close</h2>
        <select value={client} onChange={event => setClient(event.target.value)} aria-label="Accounting client">
          {clients.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </div>
      <div className="wb-shortcuts">
        {books.filter(site => site.scope === client).map(site => <Shortcut key={site.key} site={site} open={open}/>)}
      </div>
      <h2>Pine &amp; Trail Store</h2>
      <div className="wb-shortcuts">
        {stores.map(site => <Shortcut key={site.key} site={site} open={open}/>)}
      </div>
      {saved.length > 0 && <>
        <h2>Saved pages</h2>
        <div className="wb-shortcuts wb-saved">
          {saved.map(site => <Shortcut key={site.url} site={site} open={open} saved/>)}
        </div>
      </>}
    </section>
  </main>
}

function SiteFrame({ tab, active, focus, navigate, file, block }: {
  tab: Tab; active: boolean; focus: () => void
  navigate: (site: Site, replace: boolean) => void
  file: (file: DesktopFile, preview: boolean) => Promise<void>; block: () => void
}) {
  const ref = useRef<HTMLIFrameElement>(null)
  useLayoutEffect(() => connect(ref.current!, { focus, navigate, file }), [focus, navigate, file])
  return <iframe ref={ref} hidden={!active} title={title(tab)} src={tab.src}
    sandbox="allow-scripts allow-same-origin allow-modals allow-forms"
    onLoad={e => { if (!readFrame(e.currentTarget)) block() }}/>
}

type Notice = { message: string; file?: DesktopFile }
export default function Browser({ initialSite, onFocus, onOpenFile, onDownloads, onTitleChange }: Props) {
  const [tabs, setTabs] = useState(() => [newTab(1, resolveSite(initialSite ?? ''))])
  const [active, setActive] = useState(1)
  const sequence = useRef(1)
  const current = tabs.find(tab => tab.id === active)!
  const site = page(current)
  const [client, setClient] = useState(clients[0].id)
  const [notice, setNotice] = useState<Notice>()
  const [input, setInput] = useState<string>()
  const { saved, toggle } = useBookmarks()
  const marked = saved.some(item => item.url === site?.url)
  const label = marked ? 'Remove bookmark' : 'Bookmark this page'
  const activeTab = useRef<HTMLDivElement>(null)
  const currentTitle = title(current)
  const lastTitle = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (onTitleChange && lastTitle.current !== currentTitle) {
      lastTitle.current = currentTitle
      onTitleChange(currentTitle)
    }
  }, [currentTitle, onTitleChange])
  useEffect(() => {
    activeTab.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
    setInput(undefined)
    if (site && site.scope !== 'store') setClient(site.scope)
  }, [active, site])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(undefined), 6000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function update(id: number, change: (tab: Tab) => Tab) {
    setTabs(list => list.map(tab => tab.id === id ? change(tab) : tab))
  }
  function add(target?: Site) {
    const tab = newTab(++sequence.current, target)
    setTabs(list => [...list, tab])
    setActive(tab.id)
  }
  function close(id: number) {
    const remaining = tabs.filter(tab => tab.id !== id)
    if (!remaining.length) remaining.push(newTab(++sequence.current))
    if (id === active) setActive(remaining[Math.min(tabs.indexOf(current), remaining.length - 1)].id)
    setTabs(remaining)
  }
  function go(cursor: number) { update(active, tab => move(tab, cursor)) }
  function open(target?: Site, separate = false) {
    setInput(undefined)
    if (separate) add(target)
    else update(active, tab => visit(tab, target))
  }
  async function receive(file: DesktopFile, preview: boolean) {
    if (preview) return onOpenFile(file)
    try {
      const savedFile = await saveDownload(file)
      setNotice({ message: savedFile.name, file: savedFile })
    } catch (error) {
      setNotice({ message: 'Could not save ' + file.name + ' to Downloads.' })
      throw error
    }
  }

  return <div className="wb-browser">
    <div className="wb-strip">
      <div className="wb-tabs" role="group" aria-label="Browser tabs">
        {tabs.map(tab => <div key={tab.id} className="wb-tab" ref={tab.id === active ? activeTab : undefined}>
          <button type="button" title={title(tab)} aria-pressed={tab.id === active} onClick={() => setActive(tab.id)}>
            <Mark site={page(tab)}/><span>{title(tab)}</span>
          </button>
          <button type="button" aria-label={'Close ' + title(tab)} onClick={() => close(tab.id)}><Glyph name="close"/></button>
        </div>)}
      </div>
      <button type="button" title="New tab" aria-label="New tab" onClick={() => add()}><Glyph name="new"/></button>
    </div>
    <div className="wb-toolbar">
      <button title="Back" aria-label="Back" disabled={!current.cursor} onClick={() => go(current.cursor - 1)}><Glyph name="back"/></button>
      <button title="Forward" aria-label="Forward" disabled={current.cursor === current.history.length - 1}
        onClick={() => go(current.cursor + 1)}><Glyph name="forward"/></button>
      <button title="Reload" aria-label="Reload" onClick={() => go(current.cursor)}><Glyph name="reload"/></button>
      <button title="Bookmarks" aria-label="Bookmarks" onClick={() => open()}><Glyph name="home"/></button>
      <form onSubmit={event => {
        event.preventDefault()
        const target = resolveSite(input ?? address(site))
        if (target) open(target)
        else setNotice({ message: 'Enter a workspace address, such as /store or pine/books.' })
      }}>
        <Glyph name="globe"/>
        <input aria-label="Address" placeholder="Enter a site address" spellCheck={false} autoComplete="off"
          value={input ?? address(site)} onChange={event => setInput(event.target.value)}
          onFocus={event => event.target.select()} onBlur={() => setInput(undefined)}
          onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.blur() }}/>
        {site && <button type="button" aria-label={label} title={label} aria-pressed={marked}
          onClick={() => toggle(site)}><Glyph name="star" filled={marked}/></button>}
      </form>
      <button title="Downloads" aria-label="Downloads" onClick={onDownloads}><Glyph name="download"/></button>
    </div>
    {site && <nav className="wb-links" aria-label="Workspace bookmarks">
      <select aria-label="Workspace" value={site.scope} onChange={event => {
        const group = [...books, ...stores].filter(item => item.scope === event.target.value)
        open(group.find(item => item.icon === site.icon) ?? group[0])
      }}>
        <optgroup label="Oakridge Accounting">
          {clients.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </optgroup>
        <option value="store">Pine &amp; Trail Store</option>
      </select>
      {[...books, ...stores].filter(item => item.scope === site.scope).map(item =>
        <Shortcut key={item.key} site={item} open={open}/>)}
    </nav>}
    {tabs.map(tab => tab.src && <SiteFrame key={tab.id + ':' + tab.revision} tab={tab} active={tab.id === active}
      focus={onFocus} file={receive}
      navigate={(next, replace) => update(tab.id, previous => visit(previous, next, replace ? 'replace' : 'push'))}
      block={() => {
        update(tab.id, () => newTab(tab.id))
        setNotice({ message: 'This address is unavailable.' })
      }}/>)}
    {!site && <Start client={client} setClient={setClient} saved={saved} open={open}/>}
    {notice && <div className="wb-notice" role="status">
      {notice.file ? <>
        <button title="Open file" onClick={() => onOpenFile(notice.file!)}><Glyph name="download"/><span>{notice.message}</span></button>
        <button onClick={onDownloads}>Downloads</button>
      </> : <span>{notice.message}</span>}
      <button aria-label="Dismiss" onClick={() => setNotice(undefined)}><Glyph name="close"/></button>
    </div>}
  </div>
}
