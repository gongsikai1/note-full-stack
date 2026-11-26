import axios from 'axios'
import { ElMessage } from 'element-plus'

const api = axios.create({ baseURL: '/api' })

export interface Note {
  uuid: string
  content: string
  create_time: string
}

type Credentials = { name: string; pass: string }
type Envelope<T> = { status: number; data: T; msg?: string }

const config = () => ({ headers: { token: localStorage.getItem('token') } })

async function unwrap<T>(request: Promise<{ data: Envelope<T> }>): Promise<T> {
  let result: Envelope<T>
  try {
    result = (await request).data
  } catch (error) {
    ElMessage.error(axios.isAxiosError(error) && error.response?.data?.msg || '请求失败，请稍后再试')
    throw error
  }
  if (result.status !== 0) {
    const msg = result.msg || '请求失败，请稍后再试'
    ElMessage.error(msg)
    throw new Error(msg)
  }
  return result.data
}

export default {
  USER: {
    REGISTER: (params: Credentials) => unwrap(api.post('/user/add', params, config())),
    LOGIN: (params: Credentials) => unwrap<{ token: string }>(api.post('/user/login', params, config())),
    NAME: () => unwrap<{ name: string }>(api.get('/user/name', config())),
  },
  NOTE: {
    LIST: () => unwrap<Note[]>(api.get('/note/list', config())),
    ADD: (params: Pick<Note, 'content'>) => unwrap(api.post('/note/add', params, config())),
    EDIT: (params: Pick<Note, 'uuid' | 'content'>) => unwrap(api.post('/note/modify', params, config())),
    DEL: (params: Pick<Note, 'uuid'>) => unwrap(api.post('/note/del', params, config())),
  },
}
