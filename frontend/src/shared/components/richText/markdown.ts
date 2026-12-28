/**
 * Rich text, such as a notice or a description, is a small Markdown subset:
 * bold, italic, bullet lists, numbered lists, paragraphs and line breaks.
 * The editor writes it and the renderer shows it; both use the rules here,
 * so a mark the editor cannot make is never rendered either.
 *
 * Text that did not come from the editor, such as an agent's, may be plain
 * text whose single line breaks matter; the renderer keeps them
 * (`breaks: true`), so it reads as it was written.
 */
import MarkdownIt from 'markdown-it'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import type { Extensions } from '@tiptap/core'

// html: false escapes every tag, so stored text can never inject markup.
const renderer = new MarkdownIt('zero', { html: false, linkify: false, breaks: true })
  .enable(['paragraph', 'list', 'newline', 'escape', 'emphasis', 'text'])

/** The subset as safe HTML, for v-html. */
export function renderMarkdown(text: string | null | undefined): string {
  if (!text) return ''
  return renderer.render(text)
}

/**
 * Prepares stored text for the editor. A single line break in plain text is
 * a visible break, while Markdown would join the lines, so it becomes a hard
 * break ("\" at the line end); list items and paragraph gaps are left alone.
 */
export function toEditorMarkdown(text: string | null | undefined): string {
  if (!text) return ''
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const isList = (line: string) => /^\s*([-*+]|\d+[.)])\s/.test(line)
  return lines
    .map((line, i) => {
      const next = lines[i + 1]
      const breaks =
        next !== undefined &&
        line.trim() !== '' &&
        next.trim() !== '' &&
        !isList(line) &&
        !isList(next) &&
        !line.endsWith('\\') &&
        !line.endsWith('  ')
      return breaks ? `${line}\\` : line
    })
    .join('\n')
}

/** The editor's schema: exactly the subset, nothing StarterKit adds beyond it. */
export function richTextExtensions(): Extensions {
  return [
    StarterKit.configure({
      heading: false,
      blockquote: false,
      codeBlock: false,
      code: false,
      horizontalRule: false,
      strike: false,
      link: false,
      underline: false,
    }),
    Markdown,
  ]
}
