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
const content = '# 测试 | Note’s \n' + '中🙂'.repeat(4300)
const title = '验收：Markdown 长文'
const tags = ['项目', '验收']
const { uuid } = await request('/note/add', { title, content, tags }, token)
const [note] = await request('/note/list', undefined, token)
assert.equal(note.uuid, uuid)
assert.equal(decodeURIComponent(note.content), content)
assert.equal(note.title, title)
assert.deepEqual(note.tags, tags)
await request('/note/star', { uuid, starred: true }, token)
const changed = `${content} 已编辑`
// A legacy client can update the content without dropping the new metadata.
await request('/note/modify', { uuid, content: changed }, token)
const [updated] = await request('/note/list', undefined, token)
assert.equal(decodeURIComponent(updated.content), changed)
assert.equal(updated.title, title)
assert.deepEqual(updated.tags, tags)
assert.equal(updated.starred, 1)
const other = `${name}-other`
await request('/user/add', { name: other, pass })
const { token: otherToken } = await request('/user/login', { name: other, pass })
assert.deepEqual(await request('/note/list', undefined, otherToken), [])
const foreignWrite = await fetch(`${base}/api/note/star`, {
  method: 'POST', headers: { 'content-type': 'application/json', token: otherToken },
  body: JSON.stringify({ uuid, starred: false }),
})
assert.equal(foreignWrite.status, 404)
assert.equal((await request('/note/list', undefined, token))[0].starred, 1)
await request('/note/del', { uuid }, token)
assert.deepEqual(await request('/note/list', undefined, token), [])
const missing = await fetch(`${base}/api/does-not-exist`, { headers: { accept: 'text/html' } })
assert.equal(missing.status, 404)
assert.equal((await missing.json()).status, -1)
console.log('API smoke test passed: registration, login, long content, metadata, CRUD, ownership and API 404')
