// oxlint-disable-next-line rules/no-node-imports -- Listen for the Node HTTP server's startup event before the browser navigates.
import { once } from 'node:events'
// oxlint-disable-next-line rules/no-node-imports -- This acceptance host serves the built Vite artifacts from the local filesystem.
import { readdir, readFile } from 'node:fs/promises'
// oxlint-disable-next-line rules/no-node-imports -- Playwright drives a real ephemeral HTTP listener for the built application.
import { createServer } from 'node:http'
// oxlint-disable-next-line rules/no-node-imports -- These types describe the fixture's Node HTTP adapter.
import type { IncomingMessage, ServerResponse } from 'node:http'

import { Data, Predicate } from 'effect'

import { dispose, handler } from '#built-server'

class HostError extends Data.TaggedError('HostError')<{ cause: unknown }> {}

interface Host {
  origin: string
  close: () => Promise<void>
}

const assetDirectory = new URL('../dist/client/assets/', import.meta.url)
const EPHEMERAL_PORT = 0

export const startHost = async function startHost(): Promise<Host> {
  const files = await readdir(assetDirectory)
  const assets = new Map(
    files.filter((file) => file.endsWith('.js')).map((file) => [`/assets/${file}`, new URL(file, assetDirectory)]),
  )
  const respond = async (incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> => {
    try {
      const url = new URL(incoming.url ?? '/', `http://${incoming.headers.host}`)
      const asset = assets.get(url.pathname)
      if (Predicate.isNotNullish(asset)) {
        outgoing.setHeader('content-type', 'text/javascript')
        outgoing.end(await readFile(asset))
        return
      }

      const response = await handler(new Request(url, { method: incoming.method ?? 'GET' }))
      outgoing.statusCode = response.status
      outgoing.setHeaders(response.headers)
      outgoing.end(new Uint8Array(await response.arrayBuffer()))
    } catch (error) {
      outgoing.destroy(new HostError({ cause: error }))
    }
  }
  const server = createServer((incoming, outgoing) => {
    void respond(incoming, outgoing)
  })
  const listening = once(server, 'listening')
  server.listen(EPHEMERAL_PORT, '127.0.0.1')
  await listening

  const address = server.address()
  if (Predicate.isNullish(address) || Predicate.isString(address)) {
    throw new HostError({ cause: 'The acceptance host did not bind a TCP port' })
  }

  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: async () => {
      await server[Symbol.asyncDispose]()
      await dispose()
    },
  }
}
