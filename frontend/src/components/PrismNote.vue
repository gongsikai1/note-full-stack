<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useId } from 'vue'
import type { PrismNote } from '../prism-api'
import { renderMarkdown } from '../prism-markdown'
import PrismIcon from './PrismIcon.vue'
const props = defineProps<{ note: PrismNote; index: number; busy: boolean }>()
defineEmits<{ open: []; star: []; tag: [value: string] }>()
const id = useId()
const body = ref<HTMLElement>()
const prose = ref<HTMLElement>()
const overflow = ref(false)
const html = computed(() => renderMarkdown(props.note.content))
const date = computed(() => {
  const parsed = new Date(props.note.updated)
  return Number.isNaN(+parsed) ? '' : new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(parsed)
})
let observer: ResizeObserver
onMounted(() => {
  observer = new ResizeObserver(() => { if (body.value) overflow.value = body.value.scrollHeight > body.value.clientHeight })
  if (body.value && prose.value) { observer.observe(body.value); observer.observe(prose.value) }
})
onUnmounted(() => observer?.disconnect())
</script>
<template>
  <article class="note" :aria-labelledby="`${id}-title`">
    <div class="note-meta"><span class="note-num" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span><time :datetime="note.updated">{{ date }}</time></div>
    <header class="note-head">
      <h3 :id="`${id}-title`" class="note-title"><button type="button" class="note-open" @click="$emit('open')">{{ note.title }}</button></h3>
      <button type="button" class="note-star" :aria-label="`星标：${note.title}`" :aria-pressed="note.starred" :disabled="busy" @click="$emit('star')"><PrismIcon name="star" /></button>
    </header>
    <div ref="body" class="note-body" :role="overflow ? 'region' : undefined" :tabindex="overflow ? 0 : undefined" :aria-labelledby="overflow ? `${id}-title` : undefined" :aria-describedby="overflow ? `${id}-hint` : undefined">
      <div ref="prose" class="note-prose markdown" v-html="html" />
    </div>
    <footer v-if="note.tags.length || overflow" class="note-foot">
      <div class="note-tags"><button v-for="tag in note.tags" :key="tag" type="button" class="note-tag" @click="$emit('tag', tag)">{{ tag }}</button></div>
      <span v-if="overflow" :id="`${id}-hint`" class="scroll-hint"><span aria-hidden="true">↕</span> 正文可滚动</span>
    </footer>
  </article>
</template>
