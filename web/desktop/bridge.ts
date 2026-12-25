import { resolveSite, type Site } from './sites'
import type { DesktopFile } from './files'

type Receiver = {
  focus: () => void
  navigate: (site: Site, replace: boolean) => void
  file: (file: DesktopFile, preview: boolean) => Promise<void>
}

export function readFrame(frame: HTMLIFrameElement) {
  try {
    const url = frame.contentWindow?.location.href
    if (!url) return
    const site = resolveSite(url)
    if (site && location.origin + site.url === url) return site
  } catch {
    // Cross-origin frames are never accepted.
  }
}

function validFile(name: unknown, blob: unknown): boolean {
  if (typeof name !== 'string' || !name.trim() || name.length > 255 || /[\x00-\x1f/\\]/.test(name)) return false
  if (!(blob instanceof Blob) || !blob.size || blob.size > 10 * 1024 * 1024) return false
  const mime = blob.type.split(';')[0]
  return (mime === 'application/pdf' && /\.pdf$/i.test(name)) ||
    (mime === 'text/csv' && /\.csv$/i.test(name))
}

export function connect(frame: HTMLIFrameElement, receiver: Receiver) {
  async function receive(event: MessageEvent) {
    if (event.origin !== location.origin || !event.source || event.source !== frame.contentWindow) return
    const site = readFrame(frame)
    const message = event.data
    if (message?.type === 'sandbox:file') {
      const { name, blob, preview } = message
      let ok = false
      if (site && typeof preview === 'boolean' && validFile(name, blob)) {
        try {
          await receiver.file({ name, blob }, preview)
          ok = true
        } catch (error) {
          console.error('Desktop file transfer failed', error)
        }
      }
      event.ports[0]?.postMessage({ ok })
      event.ports[0]?.close()
    } else if (site && message?.type === 'sandbox:navigation' && message.href === location.origin + site.url) {
      receiver.navigate(site, message.replace === true)
    } else if (site && message?.type === 'sandbox:focus' && !frame.hidden) {
      receiver.focus()
    }
  }
  window.addEventListener('message', receive)
  return () => window.removeEventListener('message', receive)
}
