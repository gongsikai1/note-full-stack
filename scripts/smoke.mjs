import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'

// Run against a disposable database, not a production instance.
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3003'
async function request(path, body, token) {
  const headers = {}
  if (body) headers['content-type'] = 'application/json'
  if (token) headers.token = token
  const res = await fetch(`${base}/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  assert.equal(res.status, 200, path)
  assert.equal(data.status, 0, `${path}: ${data.msg || 'request failed'}`)
  return data.data
}

assert.equal((await request('/health')).ready, true)
const name = `smoke-${randomUUID()}`
const pass = createHash('md5').update(randomUUID()).digest('hex')
await request('/user/add', { name, pass })
const { token } = await request('/user/login', { name, pass })
assert.equal((await request('/user/name', undefined, token)).name, name)
const content = '# 测试 | Note’s \n第二行'
await request('/note/add', { content }, token)
const [note] = await request('/note/list', undefined, token)
assert.equal(decodeURIComponent(note.content), content)
const changed = `${content} 已编辑`
await request('/note/modify', { uuid: note.uuid, content: changed }, token)
assert.equal(decodeURIComponent((await request('/note/list', undefined, token))[0].content), changed)
await request('/note/del', { uuid: note.uuid }, token)
assert.deepEqual(await request('/note/list', undefined, token), [])
const missing = await fetch(`${base}/api/does-not-exist`, { headers: { accept: 'text/html' } })
assert.equal(missing.status, 404)
assert.equal((await missing.json()).status, -1)
console.log('API smoke test passed: registration, login, note CRUD and API 404')
