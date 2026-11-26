import MarkdownIt from 'markdown-it'

// Raw HTML and externally loaded Markdown images are disabled in this private workspace.
const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image')
export const renderMarkdown = (content: string) => markdown.render(content)
