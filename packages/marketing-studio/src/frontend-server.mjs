#!/usr/bin/env node
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = process.env.MARKETING_STUDIO_FRONTEND_ROOT ?? fileURLToPath(new URL('../runtime/frontend', import.meta.url))
const port = Number(process.argv[2] ?? process.env.MARKETING_STUDIO_WEB_PORT ?? 5177)
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' }

createServer(async (request, response) => {
  const requestPath = decodeURIComponent((request.url ?? '/').split('?')[0])
  const relative = normalize(requestPath === '/' ? '/index.html' : requestPath).replace(/^[/\\]+/, '')
  const file = join(root, relative)
  if (!file.startsWith(root)) { response.writeHead(403); response.end('Forbidden'); return }
  try {
    const body = await readFile(file)
    response.writeHead(200, { 'content-type': mime[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    response.end(body)
  } catch {
    try {
      const body = await readFile(join(root, 'index.html'))
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
      response.end(body)
    } catch { response.writeHead(404); response.end('Not found') }
  }
}).listen(port, '127.0.0.1', () => process.stdout.write(`marketing-studio-frontend-listening:${port}\n`))
