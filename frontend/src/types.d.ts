declare module 'md5' {
  export default function md5(value: string): string
}

declare module 'vue3-markdown-it' {
  const component: import('vue').DefineComponent<{ source: string }> & import('vue').Plugin
  export default component
}
