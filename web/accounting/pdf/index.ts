import type { Books, Client } from '../types'
import { desktopHost, postFile } from '../../desktopTransfer'

// Reserve the tab within the user's click, before fetching the optional PDF bundle.
export async function openDocument(client: Client, books: Books, id: string, download = false) {
  const source = books.files.find(file => file.id === id)
  if (!source) {
    window.alert('This file is unavailable for the selected client.')
    return
  }
  const host = desktopHost()
  const filename = source.name.replace(/\.pdf$/i, '') + '.pdf'
  const tab = download || host ? null : window.open('about:blank', '_blank')
  if (tab) {
    tab.opener = null
    tab.document.title = source.name
    tab.document.body.textContent = 'Preparing ' + source.name + '…'
  }

  try {
    const { render } = await import('./render')
    const pdf = await render(client, books.movements, source)
    if (host) return postFile(host, filename, pdf, !download)
    const url = URL.createObjectURL(pdf)
    // Give the browser viewer time to load all pages before releasing the source.
    window.setTimeout(() => URL.revokeObjectURL(url), 120_000)
    if (tab) {
      if (!tab.closed) tab.location.replace(url)
    } else {
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
    }
  } catch (error) {
    tab?.close()
    console.error('PDF export failed', error)
    window.alert('Could not create ' + source.name + '. Please try again.')
  }
}
