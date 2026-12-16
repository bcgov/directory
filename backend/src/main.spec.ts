import { Logger } from '@nestjs/common'
import type { Mock } from 'vitest'

const bootstrap = vi.fn()
vi.mock('./app', () => ({ bootstrap }))
vi.mock('./load-env', () => ({}))

interface FakeApp {
  listen: Mock
  getUrl: Mock
  close: Mock
}

const fakeApp = (overrides: Partial<FakeApp> = {}): FakeApp => ({
  listen: vi.fn().mockResolvedValue(undefined),
  getUrl: vi.fn().mockResolvedValue('http://[::1]:3123'),
  close: vi.fn().mockResolvedValue(undefined),
  ...overrides,
})

describe('main', () => {
  const originalExitCode = process.exitCode
  let log: Mock
  let error: Mock

  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('PORT', '3123')
    process.exitCode = undefined
    log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined)
    error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined)
    bootstrap.mockReset()
  })

  afterEach(() => {
    // Vitest exits with this code, so a failing case must not leak it.
    process.exitCode = originalExitCode
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  const start = async () => {
    await import('./main')
  }

  it('listens, logs the address and leaves the exit code alone', async () => {
    const app = fakeApp()
    bootstrap.mockResolvedValue(app)
    await start()
    await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2))
    expect(app.listen).toHaveBeenCalledWith(3123)
    expect(log.mock.calls[0]).toEqual(['Listening on http://[::1]:3123'])
    expect(app.close).not.toHaveBeenCalled()
    expect(process.exitCode).toBeUndefined()
    expect(error).not.toHaveBeenCalled()
  })

  it('logs a bootstrap failure and exits non-zero', async () => {
    bootstrap.mockRejectedValue(new TypeError('no module'))
    await start()
    await vi.waitFor(() => expect(error).toHaveBeenCalled())
    expect(error).toHaveBeenCalledWith('Start-up failed: TypeError: no module')
    expect(process.exitCode).toBe(1)
  })

  it('closes the app when listen fails', async () => {
    const app = fakeApp({ listen: vi.fn().mockRejectedValue(new Error('EADDRINUSE')) })
    bootstrap.mockResolvedValue(app)
    await start()
    await vi.waitFor(() => expect(app.close).toHaveBeenCalledOnce())
    expect(error).toHaveBeenCalledWith('Start-up failed: Error: EADDRINUSE')
    expect(process.exitCode).toBe(1)
    expect(log).not.toHaveBeenCalled()
  })

  it('closes the app when a step after listen fails', async () => {
    const app = fakeApp({ getUrl: vi.fn().mockRejectedValue(new Error('no address')) })
    bootstrap.mockResolvedValue(app)
    await start()
    await vi.waitFor(() => expect(app.close).toHaveBeenCalledOnce())
    expect(app.listen).toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith('Start-up failed: Error: no address')
    expect(process.exitCode).toBe(1)
  })

  it('keeps the first error and the exit code when closing also fails', async () => {
    const app = fakeApp({
      listen: vi.fn().mockRejectedValue(new Error('EADDRINUSE')),
      close: vi.fn().mockRejectedValue(new Error('close failed')),
    })
    bootstrap.mockResolvedValue(app)
    await start()
    await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(2))
    expect(error.mock.calls).toEqual([
      ['Start-up failed: Error: EADDRINUSE'],
      ['Start-up failed: the application could not be closed.'],
    ])
    expect(process.exitCode).toBe(1)
  })
})
