<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import PrismIcon from './components/PrismIcon.vue'
import PrismArt from './components/PrismArt.vue'
import NoteCard from './components/PrismNote.vue'
import { api, decode, RequestError, type PrismNote } from './prism-api'
import { renderMarkdown } from './prism-markdown'

const preview = import.meta.env.VITE_PRISM_PREVIEW === '1' && ['localhost', '127.0.0.1'].includes(location.hostname)
const token = ref(localStorage.getItem('token') || '')
const name = ref('')
const notes = ref<PrismNote[]>([])
const state = ref<'guest' | 'loading' | 'ready' | 'error'>(token.value ? 'loading' : 'guest')
const loadError = ref('')
const auth = ref<HTMLDialogElement>()
const reader = ref<HTMLDialogElement>()
const editor = ref<HTMLDialogElement>()
const confirm = ref<HTMLDialogElement>()
const searchInput = ref<HTMLInputElement>()
const mode = ref<'login' | 'register' | 'account'>('login')
const user = ref(''), password = ref('')
const query = ref(''), selectedTag = ref(''), starsOnly = ref(false), order = ref('recent')
const activeId = ref(''), editing = ref(''), title = ref(''), content = ref(''), tagsText = ref(''), editPreview = ref(false)
const pending = ref(false), starPending = ref(''), formError = ref(''), status = ref('')
let toast: ReturnType<typeof setTimeout>
let loadSequence = 0
const starCount = computed(() => notes.value.filter(n => n.starred).length)
const tagCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const n of notes.value) for (const t of n.tags) counts.set(t, (counts.get(t) || 0) + 1)
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'zh-CN'))
})
const shown = computed(() => {
  const q = query.value.trim().toLocaleLowerCase()
  return notes.value.filter(n => (!starsOnly.value || n.starred) && (!selectedTag.value || n.tags.includes(selectedTag.value)) && (!q || [n.title, n.content, ...n.tags].some(s => s.toLocaleLowerCase().includes(q))))
    .sort((a, b) => order.value === 'title' ? a.title.localeCompare(b.title, 'zh-CN') : order.value === 'old' ? a.updated.localeCompare(b.updated) : b.updated.localeCompare(a.updated))
})
const sectionTitle = computed(() => selectedTag.value ? `# ${selectedTag.value}` : starsOnly.value ? '星标笔记' : '全部笔记')
const active = computed(() => notes.value.find(n => n.uuid === activeId.value))
const activeHtml = computed(() => renderMarkdown(active.value?.content || ''))
const draftHtml = computed(() => editPreview.value ? renderMarkdown(content.value) : '')
function notify(text: string) { clearTimeout(toast); status.value = text; toast = setTimeout(() => status.value = '', 3200) }
function resetFilters() { query.value = ''; selectedTag.value = ''; starsOnly.value = false }
function logout() {
  loadSequence++; token.value = ''; name.value = ''; localStorage.removeItem('token'); localStorage.removeItem('name')
  notes.value = []; state.value = 'guest'; resetFilters()
  for (const dialog of [auth, reader, editor, confirm]) dialog.value?.close()
}
function message(error: unknown) { return error instanceof Error ? error.message : '操作失败，请稍后重试。' }
function fail(error: unknown) {
  if (error instanceof RequestError && error.authExpired) { logout(); notify('登录已失效，请重新登录。'); return }
  formError.value = message(error)
}
async function load() {
  if (!token.value) return
  const seq = ++loadSequence
  state.value = 'loading'; loadError.value = ''
  try {
    const [account, result] = await Promise.all([api.name(token.value), api.list(token.value)])
    if (seq !== loadSequence) return
    name.value = decode(account.name); notes.value = result; state.value = 'ready'
  } catch (error) {
    if (seq !== loadSequence) return
    if (error instanceof RequestError && error.authExpired) { logout(); notify('登录已失效，请重新登录。') }
    else { state.value = 'error'; loadError.value = message(error) }
  }
}
function showAuth(next: typeof mode.value = 'login') {
  mode.value = next; formError.value = ''; user.value = ''; password.value = ''; auth.value?.showModal()
}
async function authenticate(demo = false) {
  if (pending.value || (demo && !preview)) return
  const login = demo ? 'prism-demo' : user.value.trim()
  const pass = demo ? 'PrismLocal2026!' : password.value
  if (!/^[\p{L}\p{N}_-]{2,32}$/u.test(login) || encodeURIComponent(login).length > 100) { formError.value = '用户名请使用 2–32 个字母、数字、下划线或短横线。'; return }
  if (!pass || (mode.value === 'register' && !demo && pass.length < 8)) { formError.value = '请输入密码。注册密码至少 8 个字符。'; return }
  pending.value = true; formError.value = ''
  try {
    if (!demo && mode.value === 'register') await api.register(login, pass)
    const result = await api.login(login, pass)
    token.value = result.token; localStorage.setItem('token', token.value); password.value = ''
    auth.value?.close(); await load()
  } catch (error) { fail(error) } finally { pending.value = false }
}
function openNote(uuid: string) { activeId.value = uuid; reader.value?.showModal() }
function compose(note?: PrismNote) {
  if (state.value !== 'ready') { if (!token.value) showAuth(); return }
  reader.value?.close(); editing.value = note?.uuid || ''; title.value = note?.title || ''
  content.value = note?.content || ''; tagsText.value = note?.tags.join('、') || ''; editPreview.value = false; formError.value = ''
  editor.value?.showModal()
}
async function save() {
  if (pending.value) return
  const heading = title.value.trim(), text = content.value.trim()
  const tags = [...new Set(tagsText.value.split(/[,，、]/).map(t => t.trim()).filter(Boolean))]
  if (!heading || !text) { formError.value = '请填写标题和正文。'; return }
  if (tags.length > 8 || tags.some(t => t.length > 18)) { formError.value = '最多 8 个标签，每个不超过 18 字符。'; return }
  pending.value = true; formError.value = ''
  try {
    await api.save(token.value, { title: heading, content: text, tags }, editing.value || undefined)
    editor.value?.close(); resetFilters(); order.value = 'recent'; notify('笔记已保存'); await load()
  } catch (error) { fail(error) } finally { pending.value = false }
}
async function toggleStar(note: PrismNote) {
  if (starPending.value) return
  starPending.value = note.uuid
  try { await api.star(token.value, note.uuid, !note.starred); note.starred = !note.starred; notify(note.starred ? '已加入星标' : '已取消星标') }
  catch (error) { fail(error); if (formError.value) notify(formError.value) } finally { starPending.value = '' }
}
function askDelete() { reader.value?.close(); formError.value = ''; confirm.value?.showModal() }
async function remove() {
  if (pending.value || !active.value) return
  pending.value = true; formError.value = ''
  try {
    await api.remove(token.value, activeId.value); notes.value = notes.value.filter(n => n.uuid !== activeId.value)
    if (!notes.value.some(n => n.tags.includes(selectedTag.value))) selectedTag.value = ''
    confirm.value?.close(); notify('笔记已删除')
  } catch (error) { fail(error) } finally { pending.value = false }
}
function keyboard(e: KeyboardEvent) {
  if (!e.metaKey && !e.ctrlKey) return
  if (e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) { e.preventDefault(); searchInput.value?.focus() }
  if (e.key.toLowerCase() === 's' && editor.value?.open) { e.preventDefault(); void save() }
}
onMounted(() => { window.addEventListener('keydown', keyboard); void load() })
onUnmounted(() => { window.removeEventListener('keydown', keyboard); clearTimeout(toast) })
</script>

<template>
  <div class="shell">
    <aside class="rail" aria-label="工作区导航">
      <a href="/" class="brand app-brand" @click.prevent="resetFilters"><span class="brand-mark" aria-hidden="true">◈</span><span><strong>龚思凯笔记</strong><small>GONGSIKAI / NOTES</small></span></a>
      <section class="rail-nav"><nav class="nav-stack" aria-label="笔记筛选">
        <button type="button" class="nav" :aria-current="!selectedTag && !starsOnly" @click="resetFilters"><PrismIcon name="stack" />全部笔记<small>{{ notes.length }}</small></button>
        <button type="button" class="nav" :aria-current="starsOnly" @click="resetFilters(); starsOnly = true"><PrismIcon name="star" />星标<small>{{ starCount }}</small></button>
      </nav></section>
      <div class="rail-tags"><div class="tags-stack" aria-label="按标签筛选"><button v-for="[tag, count] in tagCounts" :key="tag" type="button" class="tag-filter" :aria-pressed="selectedTag === tag" @click="starsOnly = false; selectedTag = selectedTag === tag ? '' : tag"><span class="dot" aria-hidden="true" />{{ tag }}<small>{{ count }}</small></button></div></div>
      <div class="rail-foot"><span class="connection" :class="{ live: state === 'ready' }"><PrismIcon v-if="state === 'ready'" name="check" />{{ state === 'ready' ? '已连接笔记服务' : '个人工作区' }}</span></div>
    </aside>
    <main class="main">
      <header class="topbar"><div class="crumb">NOTE / 工作区</div><div class="top-actions">
        <label class="search"><PrismIcon name="search" /><span class="sr-only">搜索笔记</span><input ref="searchInput" v-model="query" type="search" placeholder="搜索笔记…"><kbd aria-hidden="true">⌘K</kbd></label>
        <button type="button" class="btn primary" @click="compose()"><PrismIcon name="plus" />新建笔记</button>
        <button type="button" class="btn account" :aria-label="token ? '账户' : '登录'" @click="showAuth(token ? 'account' : 'login')"><PrismIcon name="user" /><span class="session-label">{{ token ? name || '账户' : '登录' }}</span></button>
      </div></header>
      <div class="space">
        <section class="hero"><div class="hero-copy"><div class="eyebrow"><i />COLLECTION / 个人笔记</div><h1>替灵感打开一扇窗。</h1><p>柔和蓝紫渐层与半透明长卡。</p></div><div class="hero-art"><PrismArt /></div><span class="hero-count"><b>{{ String(notes.length).padStart(2, '0') }}</b> NOTES</span></section>
        <section class="workspace" aria-labelledby="section-title">
          <header class="section-bar"><div><div class="section-kicker">Collection / 笔记本</div><h2 id="section-title">{{ sectionTitle }}</h2></div><div v-if="state === 'ready'" class="view-actions"><span class="count" aria-live="polite">{{ shown.length }} 条</span><label><span class="sr-only">排序</span><select v-model="order"><option value="recent">最近更新</option><option value="old">较早优先</option><option value="title">按标题</option></select></label></div></header>
          <p class="reading-rule">每行一条笔记 <span aria-hidden="true">/</span> 超过 10 行时在正文内滚动</p>
          <div v-if="state === 'guest'" class="empty"><strong>打开你的笔记本</strong><p>{{ preview ? '可进入本地验收工作区查看示例，或注册独立账户。' : '登录后查看与编辑保存在数据库中的个人笔记。' }}</p><div class="guest-actions"><button v-if="preview" type="button" class="btn primary" :disabled="pending" @click="authenticate(true)">进入本地验收</button><button type="button" class="btn" @click="showAuth()">登录 / 注册</button></div><p v-if="formError" class="form-error" role="alert">{{ formError }}</p></div>
          <div v-else-if="state === 'loading'" class="empty" role="status">正在读取笔记…</div>
          <div v-else-if="state === 'error'" class="empty"><strong>暂时无法读取笔记</strong><p role="alert">{{ loadError }}</p><button type="button" class="btn" @click="load()">重试</button></div>
          <div v-else-if="!shown.length" class="empty"><strong>{{ query || selectedTag ? '没有匹配的笔记' : starsOnly ? '暂无星标笔记' : '笔记本还是空的' }}</strong><p>{{ query || selectedTag || starsOnly ? '试试其他关键词，或清除当前筛选。' : '从一句话开始，记下你的第一个想法。' }}</p><button v-if="query || selectedTag || starsOnly" type="button" class="btn" @click="resetFilters">清除筛选</button><button v-else type="button" class="btn primary" @click="compose()">新建笔记</button></div>
          <div v-else id="notes" class="note-list"><NoteCard v-for="(note, index) in shown" :key="note.uuid" :note="note" :index="index" :busy="Boolean(starPending)" @open="openNote(note.uuid)" @star="toggleStar(note)" @tag="starsOnly = false; selectedTag = $event" /></div>
        </section>
        <footer class="footline site-footer">
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">赣ICP备2024039799号-1</a>
        </footer>
      </div>
    </main>
  </div>
  <dialog ref="auth" class="modal small" aria-labelledby="auth-title" @cancel="pending && $event.preventDefault()">
    <header class="modal-head"><h2 id="auth-title">{{ mode === 'account' ? '当前账户' : mode === 'login' ? '登录龚思凯笔记' : '注册账户' }}</h2><button type="button" class="icon-btn" aria-label="关闭" :disabled="pending" @click="auth?.close()"><PrismIcon name="close" /></button></header>
    <template v-if="mode === 'account'"><div class="modal-body">{{ name || '当前登录账户' }}</div><footer class="modal-foot"><button type="button" class="btn" @click="logout()">退出登录</button></footer></template>
    <form v-else class="auth-form" @submit.prevent="authenticate()"><div class="modal-body form-fields">
      <label class="field">用户名<input v-model="user" name="username" autocomplete="username" maxlength="32" required></label>
      <label class="field">密码<input v-model="password" name="password" type="password" :autocomplete="mode === 'login' ? 'current-password' : 'new-password'" maxlength="128" required></label>
      <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
    </div><footer class="modal-foot"><button type="button" class="btn" :disabled="pending" @click="mode = mode === 'login' ? 'register' : 'login'; formError = ''">{{ mode === 'login' ? '注册新账户' : '返回登录' }}</button><button type="submit" class="btn primary" :disabled="pending">{{ mode === 'login' ? '登录' : '注册并登录' }}</button></footer></form>
  </dialog>
  <dialog ref="reader" class="modal" aria-labelledby="reader-title">
    <header class="modal-head"><h2 id="reader-title">{{ active?.title }}</h2><button type="button" class="icon-btn" aria-label="关闭" @click="reader?.close()"><PrismIcon name="close" /></button></header>
    <div class="modal-body markdown" v-html="activeHtml" />
    <footer class="modal-foot"><button type="button" class="btn danger" @click="askDelete"><PrismIcon name="trash" />删除笔记</button><button type="button" class="btn primary" @click="compose(active)"><PrismIcon name="edit" />编辑笔记</button></footer>
  </dialog>
  <dialog ref="editor" class="modal" aria-labelledby="editor-title" @cancel="pending && $event.preventDefault()">
    <form @submit.prevent="save">
      <header class="modal-head"><h2 id="editor-title">{{ editing ? '编辑笔记' : '新建笔记' }}</h2><button type="button" class="icon-btn" aria-label="关闭" :disabled="pending" @click="editor?.close()"><PrismIcon name="close" /></button></header>
      <div class="modal-body form-fields">
        <label class="field">标题<input v-model="title" name="title" maxlength="72" placeholder="给这条笔记起个名字" required></label>
        <label class="field">标签<input v-model="tagsText" name="tags" maxlength="160" placeholder="用顿号或逗号隔开，例如：生活、灵感"></label>
        <div class="tabs" aria-label="正文模式"><button type="button" class="tab" :aria-pressed="!editPreview" @click="editPreview = false">Markdown 编辑</button><button type="button" class="tab" :aria-pressed="editPreview" @click="editPreview = true">预览</button></div>
        <label v-show="!editPreview" class="field"><span class="sr-only">笔记正文</span><textarea v-model="content" name="content" maxlength="50000" placeholder="写点什么吧…" /></label>
        <div v-if="editPreview" class="preview markdown" v-html="draftHtml" />
        <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
      </div>
      <footer class="modal-foot"><span class="help">支持标题、列表、引用和代码块。</span><div class="actions"><button type="button" class="btn" :disabled="pending" @click="editor?.close()">取消</button><button type="submit" class="btn primary" :disabled="pending">保存笔记</button></div></footer>
    </form>
  </dialog>
  <dialog ref="confirm" class="modal small" aria-labelledby="delete-title" @cancel="pending && $event.preventDefault()">
    <form @submit.prevent="remove"><header class="modal-head"><h2 id="delete-title">删除笔记？</h2></header><div class="modal-body">「{{ active?.title }}」将从笔记列表移除。<p v-if="formError" class="form-error" role="alert">{{ formError }}</p></div><footer class="modal-foot"><button type="button" class="btn" :disabled="pending" @click="confirm?.close()">取消</button><button type="submit" class="btn danger" :disabled="pending">确认删除</button></footer></form>
  </dialog>
  <div v-if="status" class="status" role="status" aria-live="polite">{{ status }}</div>
</template>
