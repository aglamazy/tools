import { afterEach, describe, expect, it, vi } from 'vitest'
import * as route from './route'

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const

afterEach(() => vi.unstubAllGlobals())

describe('/api/proxy is switched off (F48)', () => {
  it.each(METHODS)('%s answers 404 and fetches nothing', async method => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const res = (route[method] as () => Response)()
    expect(res.status).toBe(404)
    expect(res.headers.get('content-type')).toContain('application/json')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('exports nothing else', () => {
    expect(Object.keys(route).sort()).toEqual([...METHODS].sort())
  })
})
