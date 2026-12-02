#!/usr/bin/env node
// Minimal MCP server (stdio, JSON-RPC 2.0, no dependencies) exposing the Unmatch red-flag engine.
// Tools: check_messages (analyse text), list_red_flags (the taxonomy).
import { analyse, FLAGS } from './redflags.mjs'
import { createInterface } from 'node:readline'

const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n')
const tools = [
  {
    name: 'check_messages',
    description: 'Analyse chat messages from a dating or messaging app for romance-scam warning signs. Runs locally; nothing leaves the machine.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'The messages to check' } }, required: ['text'] },
  },
  {
    name: 'list_red_flags',
    description: 'List the romance-scam red-flag taxonomy: id, name, weight, why it matters, what to do.',
    inputSchema: { type: 'object', properties: {} },
  },
]

function call(name, args) {
  if (name === 'list_red_flags') {
    return FLAGS.map(({ id, name, weight, why, todo }) => ({ id, name, weight, why, todo }))
  }
  if (name === 'check_messages') {
    const a = analyse(String(args?.text ?? ''))
    return {
      level: a.level,
      score: a.score,
      flags: a.byFlag.map((x) => ({ id: x.def.id, name: x.def.name, phrases: x.hits.map((h) => h.text), why: x.def.why, todo: x.def.todo })),
    }
  }
  throw new Error(`Unknown tool ${name}`)
}

createInterface({ input: process.stdin }).on('line', (line) => {
  let req
  try { req = JSON.parse(line) } catch { return }
  const { id, method, params } = req
  if (id === undefined) return // notification
  try {
    if (method === 'initialize') {
      return send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'scam-check', version: '1.0.0' } } })
    }
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools } })
    if (method === 'tools/call') {
      const out = call(params.name, params.arguments)
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } })
    }
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} })
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } })
  } catch (e) {
    send({ jsonrpc: '2.0', id, error: { code: -32000, message: String(e?.message ?? e) } })
  }
})
