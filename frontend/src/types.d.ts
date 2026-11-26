declare module 'md5' {
  export default function md5(value: string): string
}

declare module 'vue3-markdown-it' {
  const component: import('vue').DefineComponent<{ source: string }> & import('vue').Plugin
  export default component
}

declare module 'markdown-it' {
  export default class MarkdownIt {
    constructor(options: { html: boolean; breaks: boolean })
    disable(rule: string): this
    render(markdown: string): string
  }
}
