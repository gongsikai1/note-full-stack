import md5 from 'md5'

export interface NoteInput { title: string; content: string; tags: string[] }
export interface PrismNote extends NoteInput { uuid: string; updated: string; starred: boolean }
interface NoteRow {
  uuid: string; content: string; title: string; tags: string[] | string | null
  create_time: string; update_time: string; starred: number
}
export class RequestError extends Error {
  constructor(message: string, readonly authExpired = false) { super(message) }
}
export function decode(value: string) {
  try { return decodeURIComponent(value) } catch { return value }
}
async function send<T>(path: string, body?: object, token?: string): Promise<T> {
  const headers = new Headers()
  if (body) headers.set('content-type', 'application/json')
  if (token) headers.set('token', token)
  let response: Response
  try {
    response = await fetch(`/api${path}`, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined })
  } catch { throw new RequestError('无法连接笔记服务，请稍后重试。') }
  const result: { status: number; msg?: string; data: T } | undefined = await response.json().catch(() => undefined)
  if (!response.ok || result?.status !== 0) throw new RequestError(result?.msg || '请求未能完成，请稍后重试。', response.status === 401 || result?.msg === '用户未登录')
  return result.data
}
function normalize(row: NoteRow): PrismNote {
  const content = decode(row.content)
  let tags: unknown = row.tags
  if (typeof tags === 'string') { try { tags = JSON.parse(tags) } catch { tags = [] } }
  return {
    uuid: row.uuid, content, title: row.title || content.trim().split('\n')[0]?.replace(/^\s*#+\s*/, '').slice(0, 72) || '未命名笔记',
    tags: Array.isArray(tags) ? tags.filter((t): t is string => typeof t === 'string') : [],
    updated: row.update_time || row.create_time, starred: Boolean(row.starred),
  }
}
export const api = {
  register: (name: string, password: string) => send('/user/add', { name, pass: md5(password) }),
  login: (name: string, password: string) => send<{token: string}>('/user/login', { name, pass: md5(password) }),
  name: (token: string) => send<{name: string}>('/user/name', undefined, token),
  list: async (token: string) => (await send<NoteRow[]>('/note/list', undefined, token)).map(normalize),
  save: (token: string, note: NoteInput, uuid?: string) => send<{uuid: string}>(uuid ? '/note/modify' : '/note/add', { ...note, ...(uuid && {uuid}) }, token),
  star: (token: string, uuid: string, starred: boolean) => send('/note/star', { uuid, starred }, token),
  remove: (token: string, uuid: string) => send('/note/del', { uuid }, token),
}
