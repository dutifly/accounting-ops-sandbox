import { build, createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const config = {
  configFile: false,
  root,
  publicDir: false,
  envFile: false,
  esbuild: { jsx: 'automatic' },
}

export async function startDev(httpServer) {
  const vite = await createServer({
    ...config,
    server: {
      middlewareMode: true,
      hmr: { server: httpServer },
      cors: false,
      fs: {
        strict: true,
        allow: [
          join(root, 'web'), join(root, 'contract.ts'), join(root, 'business'),
          join(root, 'server/pages.mjs'), join(root, 'index.html'), join(root, 'node_modules'),
        ],
      },
    },
  })
  return vite.middlewares
}

// Keep hashed chunks available to open tabs. Switch the entry point only after
// the entire new graph is on disk, including modules loaded on the first PDF click.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { output } = await build({ ...config, build: { write: false } })
  const dist = join(root, 'dist')
  const entry = output.find(file => file.fileName === 'index.html')
  if (!entry) throw new Error('Missing sandbox entry point')
  await mkdir(join(dist, 'assets'), { recursive: true })
  for (const file of [...output.filter(file => file !== entry), entry]) {
    const target = join(dist, file.fileName)
    const pending = target + '.' + process.pid + '.tmp'
    try {
      await writeFile(pending, file.type === 'chunk' ? file.code : file.source)
      await rename(pending, target)
    } finally {
      await rm(pending, { force: true })
    }
  }
}
