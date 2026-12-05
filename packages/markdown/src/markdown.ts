import { Predicate, Result, Schema, String } from 'effect'
// oxlint-disable-next-line rules/no-effect-subpath-import -- Effect publishes the HTML Markdown renderer and its types only from its HTML entry point.
import type { Html, MarkdownParser } from 'effect/ui/html'
// oxlint-disable-next-line rules/no-effect-subpath-import, rules/no-effect-import-as -- Import only the renderer, and distinguish its view from the public page view.
import { decodeDocument, view as documentView } from 'effect/ui/html/Markdown'
// oxlint-disable-next-line rules/no-effect-subpath-import -- This module defines the canonical document and view types.
import type { Document, ViewConfig, Views } from 'effect/ui/html/Markdown'

import { MarkdownCatalogError } from './catalog-error.ts'
import { InvalidCompiledMarkdown } from './compiled-error.ts'
import { indexHeadings } from './headings.ts'
import type { MarkdownHeading } from './headings.ts'

export { MarkdownCatalogError } from './catalog-error.ts'
export { InvalidCompiledMarkdown } from './compiled-error.ts'
export type { MarkdownHeading } from './headings.ts'

export type MarkdownPage<Frontmatter> = Readonly<{
  path: string
  source: string
  frontmatter: Frontmatter
  headings: Readonly<MarkdownHeading[]>
  document: Document
}>

const routePath = (source: string): string => {
  const segments = source.replace(/^\.?\//u, '').split('/')
  const filename = segments.pop() ?? ''
  const name = filename.replace(/\.md$/u, '')
  const components = name === 'index' ? segments : [...segments, name]
  if (
    !filename.endsWith('.md') ||
    String.isEmpty(name) ||
    components.some(
      (segment) => String.isEmpty(segment) || segment === '.' || segment === '..' || segment.includes('\\'),
    )
  ) {
    throw new MarkdownCatalogError({ source, message: `Invalid Markdown source path ${JSON.stringify(source)}` })
  }
  return `/${components.map((segment) => encodeURIComponent(segment.normalize('NFC'))).join('/')}`
}

const compiledDocument = (input: unknown, source: string): Document => {
  try {
    return decodeDocument(input)
  } catch (error) {
    throw new InvalidCompiledMarkdown({
      source,
      message: `Invalid compiled Markdown document in ${JSON.stringify(source)}`,
      cause: error,
    })
  }
}

/**
 * Indexes eagerly imported `.md` modules by their relative route paths.
 * @param {object} modules The result of an eager Vite glob relative to the content root.
 * @param {MarkdownParser.FrontmatterDefinition} frontmatter The same schema used to compile the modules.
 * @returns {ReadonlyMap} The validated pages keyed by route path.
 */
export const catalog = <Frontmatter extends MarkdownParser.FrontmatterDefinition>(
  modules: Readonly<Record<string, unknown>>,
  frontmatter: Frontmatter,
): ReadonlyMap<string, MarkdownPage<Frontmatter['Type']>> => {
  // oxlint-disable-next-line rules/require-top-level-decoder -- The caller supplies the collection-specific frontmatter schema.
  const decodeFrontmatter = Schema.decodeUnknownResult(frontmatter, { onExcessProperty: 'error' })
  const pages = new Map<string, MarkdownPage<Frontmatter['Type']>>()
  Object.entries(modules).forEach(([source, module]) => {
    const path = routePath(source)
    const existing = pages.get(path)
    if (!Predicate.isNullish(existing)) {
      throw new MarkdownCatalogError({
        source,
        message: `Duplicate Markdown route ${path}: ${JSON.stringify(existing.source)} and ${JSON.stringify(source)}`,
      })
    }
    if (
      !Predicate.hasProperty(module, 'default') ||
      !Predicate.hasProperty(module, 'frontmatter') ||
      Predicate.isNullish(module.frontmatter)
    ) {
      throw new MarkdownCatalogError({
        source,
        message: `Expected a compiled Markdown module with frontmatter in ${JSON.stringify(source)}`,
      })
    }
    const fields = decodeFrontmatter(module.frontmatter)
    if (Result.isFailure(fields)) {
      throw new InvalidCompiledMarkdown({
        source,
        message: `Invalid frontmatter in ${JSON.stringify(source)}: ${fields.failure.message}`,
        cause: fields.failure,
      })
    }
    const { document, headings } = indexHeadings(compiledDocument(module.default, source), source)
    pages.set(path, { path, source, frontmatter: fields.success, document, headings })
  })
  return pages
}

/** The heading view is reserved so that its anchors always agree with the page index. */
export type MarkdownViewConfig<Msg, R = never> = Omit<ViewConfig<Msg, R>, 'views'> &
  Readonly<{
    views?: Omit<Partial<Views<Msg, R>>, 'Heading'>
  }>

/**
 * Renders a catalog page with Effect UI's built-in Markdown views.
 * @param {Html.H} html The Effect UI HTML builder.
 * @param {MarkdownPage} page A page produced by `catalog`.
 * @param {MarkdownViewConfig} config Optional view and island overrides.
 * @returns {Html.Element} A rendered document with semantic heading anchors.
 */
export const view = <Msg, R = never>(
  // oxlint-disable-next-line eslint/id-length -- H is the HTML builder's public type in Effect UI.
  html: Html.H<Msg>,
  page: MarkdownPage<unknown>,
  config?: MarkdownViewConfig<Msg, R>,
): ReturnType<typeof documentView<Msg, R>> =>
  documentView(html, page.document, {
    ...config,
    views: {
      ...config?.views,
      Heading: (builder, heading, content) => {
        const id = Predicate.hasProperty(heading, 'id') && Predicate.isString(heading.id) ? heading.id : undefined
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- As in Effect’s default Heading view, all heading tags share this attribute and children API.
        const tag = builder[`h${heading.level}`] as typeof builder.h1
        return tag.attr('id', id).children(content)
      },
    },
  })
