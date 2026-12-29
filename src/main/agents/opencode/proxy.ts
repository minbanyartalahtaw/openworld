import { lookup } from 'node:dns/promises'
import { createServer, request, type Server } from 'node:http'
import { BlockList, connect, isIPv6, type Socket } from 'node:net'
import { networkInterfaces } from 'node:os'
import type { Duplex } from 'node:stream'

function here(): BlockList {
  const list = new BlockList()
  list.addSubnet('0.0.0.0', 8)
  list.addSubnet('127.0.0.0', 8)
  list.addSubnet('169.254.0.0', 16)
  list.addAddress('::', 'ipv6')
  list.addAddress('::1', 'ipv6')
  list.addSubnet('fe80::', 10, 'ipv6')
  for (const { address, family } of Object.values(networkInterfaces()).flatMap((all) => all ?? [])) list.addAddress(address.replace(/%.*$/, ''), family === 'IPv6' ? 'ipv6' : 'ipv4')
  return list
}

export async function outside(host: string): Promise<string | null> {
  const list = here()
  const found = await lookup(host.replace(/^\[|\]$/g, ''), { all: true }).catch(() => [])
  return found.length && found.every(({ address }) => !list.check(address, isIPv6(address) ? 'ipv6' : 'ipv4')) ? found[0].address : null
}

export async function openProxy(path: string): Promise<Server> {
  const server = createServer((asked, answer) => {
    void (async () => {
      const url = URL.canParse(asked.url ?? '') ? new URL(asked.url!) : null
      const address = url?.protocol === 'http:' ? await outside(url.hostname) : null
      if (!url || !address) return answer.writeHead(403).end('This address cannot be reached from here.\n')
      const headers = Object.fromEntries(Object.entries({ ...asked.headers, host: url.host }).filter(([name]) => name !== 'proxy-connection'))
      const next = request({ host: address, port: url.port || 80, method: asked.method, path: url.pathname + url.search, headers }, (got) => {
        answer.writeHead(got.statusCode ?? 502, got.headers)
        got.pipe(answer)
        got.on('error', () => answer.destroy())
      })
      next.on('error', () => (answer.headersSent ? answer.destroy() : answer.writeHead(502).end()))
      answer.on('close', () => next.destroy())
      asked.pipe(next)
    })()
  })
  server.on('connect', (asked, socket: Duplex, head: Buffer) => {
    socket.on('error', () => {})
    void (async () => {
      const [, host = '', port = ''] = /^(.+):(\d+)$/.exec(asked.url ?? '') ?? []
      const address = await outside(host)
      if (!address) return socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
      const next: Socket = connect(Number(port), address, () => {
        socket.write('HTTP/1.1 200 OK\r\n\r\n')
        next.write(head)
        next.pipe(socket).pipe(next)
      })
      next.on('error', () => socket.destroy())
      socket.on('close', () => next.destroy())
      next.on('close', () => socket.destroy())
    })()
  })
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(path, resolve))
  server.unref()
  return server
}
