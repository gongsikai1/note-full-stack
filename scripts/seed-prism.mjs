import { createHash } from 'node:crypto'

// Only use this against an isolated loopback preview, never an existing account or database.
const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:43820')
if (base.origin !== 'http://127.0.0.1:43820') throw new Error('Seed is restricted to the local preview port')
const credentials = { name: 'prism-demo', pass: createHash('md5').update('PrismLocal2026!').digest('hex') }
async function call(path, data, token) {
  const response = await fetch(new URL(`/api${path}`, base), {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token && { token }) },
    body: JSON.stringify(data), signal: AbortSignal.timeout(20_000),
  })
  const result = await response.json()
  if (!response.ok || result.status !== 0) throw new Error(result.msg || `Request failed: ${path}`)
  return result.data
}
try { await call('/user/add', credentials) } catch (error) {
  if (error.message !== '用户已存在') throw error
  console.log('Preview account already exists; no notes were changed.')
  process.exit(0)
}
const { token } = await call('/user/login', credentials)
const samples = [
  { title: '咖啡馆里的三个想法', tags: ['灵感'], content: '做一个周末书单。整理搁置的照片。寄出那张一直没写的明信片。' },
  { title: '我的 Markdown 小抄', tags: ['学习'], content: '这里可以写 **粗体**、*斜体* 和 `行内代码`。\n\n```js\nconst thought = "记录是思考的开始";\n```\n\n> 先写出来，再慢慢整理。' },
  { title: '写给下一个迭代', tags: ['项目'], content: '## 上线前检查\n核对首页的入口。\n读一遍空状态。\n缩窄窗口再试试。\n用键盘走完流程。\n看看搜索的结果。\n新建一条长笔记。\n滚到正文的末尾。\n记下一个待改项。\n给下次留个计划。' },
  { title: '城市散步地图', tags: ['生活', '灵感'], content: '我喜欢在周末绕路回家。把几处会让人慢下来的地方记下来。\n\n## 第一站 · 沿河向北\n- 老书店的窗台上有一排手写卡片。\n- 河堤东侧有一段被梧桐遮住的石阶。\n- 过桥前，从栏杆往回看一次。\n\n## 第二站 · 拐入小巷\n- 推开街角咖啡窗，点一杯热饮。\n- 找一张朝西的长椅，等光线变软。\n- 拍下修鞋铺的招牌，不必拍到行人。\n\n## 第三站 · 天黑之前\n沿北岸慢走，听一会儿自行车经过的铃声。\n回来时在街角买一束花，带给自己。\n\n> 路线不必最短，记得抬头。', starred: true },
]
for (const { starred, ...sample } of samples) {
  const { uuid } = await call('/note/add', sample, token)
  if (starred) await call('/note/star', { uuid, starred }, token)
}
console.log('Loaded four notes into the local MySQL preview.')
