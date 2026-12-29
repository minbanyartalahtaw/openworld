import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Tool } from '../provider'

export interface Offered { name: string; about: string; schema: object; call: Tool['call'] }

export const offered = ({ name, about, fields, call }: Tool): Offered => ({
  name, about, call,
  schema: { type: 'object', properties: Object.fromEntries(Object.entries(fields).map(([field, description]) => [field, { type: 'string', description }])), required: Object.keys(fields) }
})

interface Asked { id?: string | number; method?: string; params?: { protocolVersion?: string; name?: string; arguments?: Record<string, unknown> } }

const most = 20 * 1024 * 1024

export class TownServer {
  readonly token = randomBytes(24).toString('hex')

  private constructor(private readonly server: Server, private readonly tools: Offered[]) {}

  static async open(tools: Offered[]): Promise<TownServer> {
    const server = createServer()
    const town = new TownServer(server, tools)
    server.requestTimeout = 0
    server.on('request', (request, response) => {
      const said = Buffer.from(request.headers.authorization ?? '')
      const right = Buffer.from(`Bearer ${town.token}`)
      if (said.length !== right.length || !timingSafeEqual(said, right)) return response.writeHead(401).end()
      if (request.method !== 'POST') return response.writeHead(405).end()
      const parts: Buffer[] = []
      let size = 0
      request.on('data', (part: Buffer) => {
        size += part.length
        if (size > most) request.destroy()
        else parts.push(part)
      })
      request.on('error', () => {})
      request.on('end', () => {
        let asked: Asked
        try {
          asked = JSON.parse(Buffer.concat(parts).toString('utf8')) as Asked
        } catch {
          return response.writeHead(400).end()
        }
        if (asked.id === undefined) return response.writeHead(202).end()
        response.writeHead(200, { 'content-type': 'text/event-stream' })
        const beat = setInterval(() => response.write(': still working\n\n'), 20_000)
        response.on('close', () => clearInterval(beat))
        void town.answer(asked).then((result) => {
          clearInterval(beat)
          response.end(`data: ${JSON.stringify({ jsonrpc: '2.0', id: asked.id, result })}\n\n`)
        })
      })
    })
    await new Promise<void>((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
    return town
  }

  get url(): string {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`
  }

  close(): void {
    this.server.close()
    this.server.closeAllConnections()
  }

  private async answer({ method, params }: Asked): Promise<object> {
    if (method === 'initialize') return { protocolVersion: params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'town', version: '1' } }
    if (method === 'tools/list') return { tools: this.tools.map(({ name, about, schema }) => ({ name, description: about, inputSchema: schema })) }
    if (method !== 'tools/call') return {}
    const tool = this.tools.find((one) => one.name === params?.name)
    const said = (ok: boolean, text: string): object => ({ content: [{ type: 'text', text }], isError: !ok })
    if (!tool) return said(false, 'You do not have this tool.')
    try {
      const { ok, text } = await tool.call(params?.arguments ?? {})
      return said(ok, text)
    } catch (error) {
      console.error('A tool failed', tool.name, error instanceof Error ? error.name : '')
      return said(false, 'This did not work.')
    }
  }
}
