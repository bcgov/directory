import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'

interface MethodAssertion {
  method: string
  status_code?: number
  body?: unknown
}

interface TestCase {
  methods: string[]
  path: string
  headers: Record<string, string>
  data?: {
    id_field: string
    post_payload?: unknown
    put_payload?: unknown
    patch_payload?: unknown
  }
  assertions: MethodAssertion[]
}

interface TestSuite {
  tests: TestCase[]
}

try {
  process.loadEnvFile()
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
    throw error
  }
}

const withoutKey = (value: unknown, key: string): unknown => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
  const copy: Record<string, unknown> = { ...value }
  delete copy[key]
  return copy
}

async function performEachMethod(
  baseUrl: string,
  testCase: TestCase,
  method: string,
  id: unknown,
): Promise<unknown> {
  let url = baseUrl + testCase.path
  if (id && (method === 'GET' || method === 'PUT' || method === 'PATCH' || method === 'DELETE')) {
    url = url.endsWith('/') ? `${url}${String(id)}` : `${url}/${String(id)}`
  }
  let payload: unknown
  if (method === 'POST') {
    payload = testCase.data?.post_payload
  } else if (method === 'PUT') {
    payload = testCase.data?.put_payload
  } else if (method === 'PATCH') {
    payload = testCase.data?.patch_payload
  }
  const response = await fetch(url, {
    method,
    headers: { ...testCase.headers },
    body: payload !== undefined ? JSON.stringify(payload) : undefined,
  })
  console.info(`Response for ${method} ${url} : ${response.status}`)
  const methodAssertion = testCase.assertions.find((assertion) => assertion.method === method)
  const text = await response.text()
  let responseData: unknown
  if (text) {
    try {
      responseData = JSON.parse(text)
    } catch {
      responseData = text
    }
  }
  if (typeof responseData === 'object' && responseData !== null && 'data' in responseData) {
    responseData = responseData.data
  }
  if (methodAssertion) {
    if (methodAssertion.status_code) {
      assert(response.status === methodAssertion.status_code)
    }
    if (methodAssertion.body) {
      // assert(boolean), not deepStrictEqual: a failure must not print response bodies to the CI log.
      assert(
        isDeepStrictEqual(withoutKey(responseData, testCase.data!.id_field), methodAssertion.body),
      )
    }
  }
  if (method === 'POST' && typeof responseData === 'object' && responseData !== null) {
    return (responseData as Record<string, unknown>)[testCase.data!.id_field]
  }
}

async function performTesting(baseUrl: string, testSuitesDir: string, testSuiteFile: string) {
  console.info(`Running test suite for : ${testSuiteFile}`)
  const testSuitePath = path.join(testSuitesDir, testSuiteFile)
  const testSuite = JSON.parse(await readFile(testSuitePath, 'utf-8')) as TestSuite
  for (const testCase of testSuite.tests) {
    let id: unknown = null
    for (const method of testCase.methods) {
      const responseId = await performEachMethod(baseUrl, testCase, method, id)
      if (responseId) {
        id = responseId
      }
    }
  }
}

const main = async () => {
  const apiName = process.env.API_NAME
  const baseUrl = process.env.BASE_URL
  if (!apiName) throw new Error('API_NAME is not set.')
  if (!baseUrl) throw new Error('BASE_URL is not set.')
  const testSuitesDir = path.join(import.meta.dirname, 'test_suites')
  const testSuiteFiles = await readdir(testSuitesDir)
  const testFile = testSuiteFiles.find((file) => file.includes(apiName))
  if (!testFile) throw new Error(`No test suite matches API_NAME ${apiName}.`)
  await performTesting(baseUrl, testSuitesDir, testFile)
}

try {
  await main()
} catch (e) {
  console.error(e)
  process.exit(137)
}
