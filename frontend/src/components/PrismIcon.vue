<script setup lang="ts">
const paths = {
  search: 'M21 21l-5-5M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  plus: 'M12 5v14M5 12h14',
  stack: 'M5 6h12v13H5zM8 3h12v13',
  star: 'm12 3 2.78 5.64L21 9.55l-4.5 4.39 1.06 6.2L12 17.21l-5.56 2.93 1.06-6.2L3 9.55l6.22-.91z',
  user: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2m11-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  close: 'm6 6 12 12M18 6 6 18',
  edit: 'M12 20h9M16 4a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z',
  trash: 'M3 6h18M8 6V3h8v3m3 0-1 14H6L5 6m5 4v6m4-6v6',
  check: 'M5 12l4 4L19 6',
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name]" /></svg></template>
