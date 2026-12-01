import { describe, it, expect } from 'vitest'
import {
  EXCHANGES_PAGE,
  NO_EXCHANGE_CODE,
  formatApiError,
} from '../gainium-client.js'
import { handleToolCall } from '../server.js'

const listExchanges = async (data: unknown[], args = {}) =>
  JSON.parse(
    await handleToolCall('get_account', { info: 'exchanges', ...args }, {
      request: async () => ({ status: 'OK', reason: null, data }),
    } as any),
  )

describe('account with no exchange connected', () => {
  it('an empty list says what to do, with the link', async () => {
    const res = await listExchanges([])
    expect(res.data).toEqual([])
    expect(res.hint).toContain('No live exchange')
    expect(res.hint).toContain('https://app.gainium.io/exchanges')
  })

  it('names paper when paper was asked for', async () => {
    const res = await listExchanges([], { paperContext: true })
    expect(res.hint).toContain('No paper trading exchange')
  })

  it('adds nothing when an exchange is connected', async () => {
    expect(await listExchanges([{ id: 'x' }])).not.toHaveProperty('hint')
  })

  it('a refused write carries the link', () => {
    expect(
      formatApiError(400, { reason: 'No live exchange', code: NO_EXCHANGE_CODE }),
    ).toContain(EXCHANGES_PAGE)
  })

  it('other errors do not', () => {
    expect(formatApiError(400, { reason: 'Bad pair' })).not.toContain('http')
  })
})
