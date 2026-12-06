import { Array, Iterable, Match, Option, Predicate, String } from 'effect'
// oxlint-disable-next-line rules/no-effect-subpath-import -- The Markdown AST types are exported only by Effect's HTML Markdown module.
import type { Markdown } from 'effect/ui/html'

import { MarkdownCatalogError } from './catalog-error.ts'

export type MarkdownHeading = Readonly<{
  id: string
  title: string
  level: Markdown.HeadingLevel
}>

const textContent = (nodes: Markdown.Heading['content']): string =>
  nodes
    .map((node) =>
      Match.valueTags(node, {
        Text: ({ value }) => value,
        InlineCode: ({ value }) => value,
        HardBreak: () => ' ',
        Image: ({ alt }) => alt,
        Emphasis: ({ content }) => textContent(content),
        Link: ({ content }) => textContent(content),
        Strikethrough: ({ content }) => textContent(content),
        Strong: ({ content }) => textContent(content),
      }),
    )
    .join('')

const explicitAnchor = /(?:^|\s+)\{#(?<id>[\p{L}\p{N}_][\p{L}\p{N}_.:-]*)\}$/u
const LAST_NODE_COUNT = 1

type HeadingLabel = Readonly<{
  explicitId?: string
  content: Markdown.Heading['content']
  title: string
}>

const readLabel = (heading: Markdown.Heading): HeadingLabel => {
  const last = Option.getOrUndefined(Array.last(heading.content))
  if (Predicate.isTagged(last, 'Text')) {
    const id = explicitAnchor.exec(last.value)?.groups?.['id']
    if (!Predicate.isNullish(id)) {
      const label = last.value.replace(explicitAnchor, '')
      const content = Array.dropRight(heading.content, LAST_NODE_COUNT)
      if (!String.isEmpty(label)) {
        content.push({ ...last, value: label })
      }
      return { explicitId: id, content, title: textContent(content).trim() }
    }
  }
  return { content: heading.content, title: textContent(heading.content).trim() }
}

const visitBlocks = (
  blocks: Markdown.Document['blocks'],
  heading: (block: Markdown.Heading) => Markdown.Heading,
): Markdown.Block[] => {
  const visitItem = (item: Markdown.ListItem): Markdown.ListItem => ({
    ...item,
    blocks: visitBlocks(item.blocks, heading),
  })
  return blocks.map((block) =>
    Match.valueTags(block, {
      Heading: heading,
      List: (value): Markdown.List => {
        const [first, ...rest] = value.items
        return { ...value, items: [visitItem(first), ...rest.map((item) => visitItem(item))] }
      },
      Blockquote: (value) => ({ ...value, blocks: visitBlocks(value.blocks, heading) }),
      Island: (value) => ({ ...value, blocks: visitBlocks(value.blocks, heading) }),
      Paragraph: (value) => value,
      CodeBlock: (value) => value,
      Table: (value) => value,
      ThematicBreak: (value) => value,
    }),
  )
}

const automaticAnchor = (title: string): string => {
  const slug = title
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replaceAll(/^-|-$/gu, '')
  return String.isEmpty(slug) ? 'heading' : slug
}

const FIRST_DUPLICATE_SUFFIX = 2

const availableAnchor = (base: string, usedIds: ReadonlySet<string>): string => {
  if (!usedIds.has(base)) {
    return base
  }
  const alternatives = Iterable.map(Iterable.range(FIRST_DUPLICATE_SUFFIX), (suffix) => `${base}-${suffix}`)
  return Option.getOrThrow(Iterable.findFirst(alternatives, (id) => !usedIds.has(id)))
}

export const indexHeadings = (
  document: Markdown.Document,
  source: string,
): {
  document: Markdown.Document
  headings: Readonly<MarkdownHeading[]>
} => {
  const labels = new WeakMap<Markdown.Heading, HeadingLabel>()
  const usedIds = new Set<string>()
  visitBlocks(document.blocks, (heading) => {
    const label = readLabel(heading)
    labels.set(heading, label)
    if (!Predicate.isNullish(label.explicitId)) {
      if (usedIds.has(label.explicitId)) {
        throw new MarkdownCatalogError({
          source,
          message: `Duplicate Markdown heading id ${JSON.stringify(label.explicitId)} in ${JSON.stringify(source)}`,
        })
      }
      usedIds.add(label.explicitId)
    }
    return heading
  })
  const headings: MarkdownHeading[] = []
  const blocks = visitBlocks(document.blocks, (heading) => {
    const label = labels.get(heading) ?? readLabel(heading)
    const id = label.explicitId ?? availableAnchor(automaticAnchor(label.title), usedIds)
    usedIds.add(id)
    headings.push({ id, title: label.title, level: heading.level })
    return { ...heading, content: label.content, id }
  })
  return { document: { blocks }, headings }
}
