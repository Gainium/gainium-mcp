/**
 * Spec 003 — manage_deal addFunds/reduceFunds: limit `price`, paper context on
 * the terminal path, and unknown fields refused instead of silently dropped.
 *
 * Offline: handleToolCall is driven with a fake client that records requests.
 * Run: `yarn test`.
 */
import { describe, it, expect } from 'vitest'
import { handleToolCall, validateToolArgs, tools } from '../server.js'

type Call = { method: string; path: string; opts: any }

function fakeClient() {
  const calls: Call[] = []
  const client = {
    request: async (method: string, path: string, opts: any) => {
      calls.push({ method, path, opts })
      return { status: 'OK', data: 'Add funds scheduled' }
    },
  }
  return { calls, client: client as any }
}

const terminalAdd = {
  action: 'addFunds',
  dealId: 'd1',
  dealType: 'terminal',
  qty: '100',
  type: 'fixed',
  asset: 'quote',
}

describe('manage_deal funds — §1 limit price', () => {
  it('§1.1 the schema exposes an optional string price', () => {
    const t = tools.find((x) => x.name === 'manage_deal') as any
    expect(t.inputSchema.properties.price.type).toBe('string')
    expect(t.inputSchema.required).not.toContain('price')
    expect(t.inputSchema.properties.price.description).toMatch(/Combo/)
  })

  it('§1.2 forwards price on the terminal add-funds body', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall('manage_deal', { ...terminalAdd, price: ' 61250.5 ' }, client)
    expect(calls).toHaveLength(1)
    expect(calls[0].path).toBe('/api/v2/deals/terminal/d1/add-funds')
    expect(calls[0].opts.body).toEqual({
      qty: '100',
      type: 'fixed',
      asset: 'quote',
      price: '61250.5',
    })
  })

  it('§1.2 forwards price and symbol on the DCA reduce-funds body', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall(
      'manage_deal',
      {
        action: 'reduceFunds',
        dealId: 'd2',
        botId: 'b2',
        dealType: 'dca',
        qty: '50',
        type: 'perc',
        symbol: 'BTC_USDT',
        price: '70000',
        paperContext: true,
      },
      client,
    )
    expect(calls[0].path).toBe('/api/v2/deals/dca/reduce-funds')
    expect(calls[0].opts.body).toEqual({
      qty: '50',
      type: 'perc',
      symbol: 'BTC_USDT',
      price: '70000',
    })
    expect(calls[0].opts.headers).toEqual({ 'paper-context': 'true' })
  })

  it('§1.3 no price → body has no price (market, unchanged)', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall('manage_deal', terminalAdd, client)
    expect(calls[0].opts.body).not.toHaveProperty('price')
  })

  it('§1.4 refuses a non-positive or non-numeric price before calling the API', () => {
    for (const price of ['', ' ', '0', '-5', 'abc', '{{close}}', 61250]) {
      expect(
        () => validateToolArgs('manage_deal', { ...terminalAdd, price }),
        JSON.stringify(price),
      ).toThrow(/'price' must be a positive number/)
    }
  })

  it('§1.5 refuses price on close / merge', () => {
    expect(() =>
      validateToolArgs('manage_deal', {
        action: 'close',
        dealId: 'd1',
        dealType: 'terminal',
        closeType: 'closeByMarket',
        price: '1',
      }),
    ).toThrow(/only used by addFunds\/reduceFunds/)
  })
})

describe('manage_deal funds — §2 paper context on the terminal path', () => {
  it('§2.1 sends the paper-context header to terminal add/reduce funds', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall(
      'manage_deal',
      { ...terminalAdd, action: 'reduceFunds', paperContext: true },
      client,
    )
    expect(calls[0].path).toBe('/api/v2/deals/terminal/d1/reduce-funds')
    expect(calls[0].opts.headers).toEqual({ 'paper-context': 'true' })
  })
})

describe('manage_deal funds — §3 unknown fields are refused', () => {
  it('§3.1 refuses the fields from the report and sends nothing', async () => {
    // Spec 004: `orderType` is now a tool field; other spellings stay unknown.
    for (const extra of [
      { order_type: 'LIMIT', price: '60000' },
      { startOrderType: 'LIMIT' },
      { useLimitPrice: true, baseOrderPrice: '60000' },
    ]) {
      const { calls, client } = fakeClient()
      await expect(
        handleToolCall('manage_deal', { ...terminalAdd, ...extra }, client),
      ).rejects.toThrow(/Unknown field\(s\) for manage_deal/)
      expect(calls).toHaveLength(0)
    }
  })

  it('§3.2 names every unknown field', () => {
    expect(() =>
      validateToolArgs('manage_deal', { ...terminalAdd, order_type: 'LIMIT', foo: 1 }),
    ).toThrow(/'order_type', 'foo'/)
  })
})

// Spec 004 — chasing-limit and split add funds, forwarded to the API.
describe('manage_deal funds — §4 orderType', () => {
  it('§4.1 the schema exposes orderType and its parameters', () => {
    const t = tools.find((x) => x.name === 'manage_deal') as any
    const p = t.inputSchema.properties
    expect(p.orderType.enum).toEqual(['market', 'limit', 'chasingLimit', 'split'])
    for (const k of ['repriceSec', 'maxChasePerc', 'timeoutSec', 'splitCount', 'pace', 'sliceIntervalSec', 'sliceMode']) {
      expect(p[k], k).toBeDefined()
    }
    expect(p.sliceMode.enum).toEqual(['chase', 'market'])
    expect(t.inputSchema.required).not.toContain('orderType')
  })

  it('§4.2 forwards a chasing limit on the terminal add-funds body', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall(
      'manage_deal',
      { ...terminalAdd, orderType: 'chasingLimit', repriceSec: 15, maxChasePerc: 0.5, timeoutSec: 120 },
      client,
    )
    expect(calls[0].path).toBe('/api/v2/deals/terminal/d1/add-funds')
    expect(calls[0].opts.body).toEqual({
      qty: '100',
      type: 'fixed',
      asset: 'quote',
      orderType: 'chasingLimit',
      repriceSec: 15,
      maxChasePerc: 0.5,
      timeoutSec: 120,
    })
  })

  it('§4.2 forwards a split on the DCA add-funds body', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall(
      'manage_deal',
      {
        action: 'addFunds',
        dealId: 'd2',
        botId: 'b2',
        dealType: 'dca',
        qty: '100',
        type: 'fixed',
        asset: 'quote',
        orderType: 'split',
        splitCount: 4,
        pace: 'twap',
        sliceIntervalSec: 30,
        sliceMode: 'market',
      },
      client,
    )
    expect(calls[0].path).toBe('/api/v2/deals/dca/add-funds')
    expect(calls[0].opts.body).toMatchObject({
      orderType: 'split',
      splitCount: 4,
      pace: 'twap',
      sliceIntervalSec: 30,
      sliceMode: 'market',
    })
  })

  it('§4.3 no orderType: the body is unchanged', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall('manage_deal', terminalAdd, client)
    expect(calls[0].opts.body).toEqual({ qty: '100', type: 'fixed', asset: 'quote' })
  })

  it('§4.4 refuses what the API would refuse, and sends nothing', async () => {
    const cases: [Record<string, any>, RegExp][] = [
      [{ orderType: 'chasingLimit', dealType: 'combo', botId: 'b1' }, /not supported for Combo deals/],
      [{ orderType: 'split', action: 'reduceFunds' }, /is for addFunds/],
      [{ orderType: 'limit' }, /needs 'price'/],
      [{ orderType: 'chasingLimit', price: '1' }, /'price' is only used by orderType "limit"/],
      [{ orderType: 'chasingLimit', splitCount: 3 }, /'splitCount' is not used by orderType "chasingLimit"/],
      [{ repriceSec: 10 }, /'repriceSec' needs 'orderType'/],
      [{ orderType: 'iceberg' }, /'orderType' must be one of/],
    ]
    for (const [extra, re] of cases) {
      const { calls, client } = fakeClient()
      await expect(
        handleToolCall('manage_deal', { ...terminalAdd, ...extra }, client),
        JSON.stringify(extra),
      ).rejects.toThrow(re)
      expect(calls).toHaveLength(0)
    }
    expect(() =>
      validateToolArgs('manage_deal', {
        action: 'close',
        dealId: 'd1',
        dealType: 'terminal',
        closeType: 'closeByMarket',
        orderType: 'market',
      }),
    ).toThrow(/only used by addFunds\/reduceFunds/)
  })

  it('§4.5 market and limit pass through', async () => {
    const { calls, client } = fakeClient()
    await handleToolCall('manage_deal', { ...terminalAdd, orderType: 'limit', price: '100' }, client)
    expect(calls[0].opts.body).toMatchObject({ orderType: 'limit', price: '100' })
    await handleToolCall('manage_deal', { ...terminalAdd, action: 'reduceFunds', orderType: 'market' }, client)
    expect(calls[1].opts.body).toMatchObject({ orderType: 'market' })
  })
})
