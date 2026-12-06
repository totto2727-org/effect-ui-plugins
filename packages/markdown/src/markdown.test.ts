// oxlint-disable-next-line rules/no-node-imports -- Vite's Node build API needs a filesystem path for the fixture root.
import { fileURLToPath } from 'node:url'

import { assert, describe, expect, expectTypeOf, it, test } from '@effect/vitest'
import { Effect, Option, Predicate, Schema } from 'effect'
// oxlint-disable-next-line rules/no-effect-subpath-import -- Effect publishes its HTML component and server renderer through this entry point.
import { Html, HtmlServer } from 'effect/ui/html'
import { build } from 'vite'

import { catalog, view } from './markdown.ts'
import type { MarkdownPage } from './markdown.ts'
import { markdown } from './vite.ts'

const frontmatter = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  section: Schema.Literals(['Getting started', 'Reference']),
  group: Schema.optionalKey(Schema.String),
  order: Schema.NumberFromString.check(Schema.isInt()),
})
const ROOT_PATH = '/'
const GUIDE_PATH = '/guide'
const compile = markdown({ frontmatter })
const exampleFields = `---
title: Examples
description: Test fixture.
section: Reference
order: 20
---`

const loadCode = async (code: string): Promise<unknown> => {
  const location = `data:text/javascript,${encodeURIComponent(code)}`
  return import(location)
}

const fixtureModule = async (source: string): Promise<unknown> => {
  const result = compile.transform(source, '/docs/example.md')
  assert(!Predicate.isNullish(result), 'Expected Markdown fixture to compile')
  return loadCode(result.code)
}

const modulesFromBuild = async (): Promise<Readonly<Record<string, unknown>>> => {
  const artifacts = await build({
    configFile: false,
    root: fileURLToPath(new URL('../fixtures/', import.meta.url)),
    logLevel: 'silent',
    plugins: [compile],
    build: {
      ssr: 'content.ts',
      write: false,
    },
  })
  assert(Predicate.hasProperty(artifacts, 'output'), 'Expected one built SSR artifact')
  const entry = artifacts.output.find((item) => item.type === 'chunk' && item.isEntry)
  assert(entry?.type === 'chunk', 'Expected the built SSR entry chunk')
  const loaded = await loadCode(entry.code)
  assert(
    Predicate.hasProperty(loaded, 'modules') && Predicate.isObject(loaded.modules),
    'Expected Markdown module exports',
  )
  return loaded.modules
}

const NO_MESSAGES = Schema.Never
const PAGE_ORDER = 12
const renderPage = (page: MarkdownPage<unknown>): Effect.Effect<HtmlServer.Rendered<object>> => {
  const Article = Html.component({ name: 'MarkdownArticle', model: Schema.Struct({}), message: NO_MESSAGES }).make({
    init: () => ({}),
    update: (state) => state.model,
    view: (html) => view(html, page),
  })
  return HtmlServer.renderToHtml(Article, {})
}

describe('compiled Markdown collections', () => {
  test('builds eager Vite glob routes and decodes transformed frontmatter', async () => {
    const pages = catalog(await modulesFromBuild(), frontmatter)
    const page = Option.getOrThrow(Option.fromNullishOr(pages.get(ROOT_PATH)))

    expect([...pages.keys()].toSorted()).toStrictEqual([ROOT_PATH, GUIDE_PATH])
    expect(page.frontmatter).toStrictEqual({
      title: 'Oxlint presets',
      description: 'Compare library and application presets.',
      section: 'Getting started',
      order: PAGE_ORDER,
    })
    expectTypeOf(page.frontmatter.section).toEqualTypeOf<'Getting started' | 'Reference'>()
    expectTypeOf(page.frontmatter.order).toEqualTypeOf<number>()
    expect(pages.get(GUIDE_PATH)?.frontmatter.group).toBe('Linting')
  })

  it.effect('keeps native server-rendered heading IDs identical to the catalog, with no visible marker', () =>
    Effect.gen(function* () {
      const modules = yield* Effect.promise(modulesFromBuild)
      const pages = catalog(modules, frontmatter)
      const page = Option.getOrThrow(Option.fromNullishOr(pages.get(ROOT_PATH)))
      const rendered = yield* renderPage(page)

      expect(page.headings).toStrictEqual([
        { id: 'choose', title: 'Choose a preset', level: 2 },
        { id: 'usage-2', title: 'Usage', level: 3 },
        { id: 'usage', title: 'See the rules', level: 3 },
        { id: '日本語の見出し', title: '日本語の見出し', level: 3 },
      ])
      expect(rendered.failures).toStrictEqual([])
      expect(rendered.html.match(/<h[1-6] id="[^"]+">.*?<\/h[1-6]>/gu)).toStrictEqual([
        '<h2 id="choose">Choose a <em>preset</em></h2>',
        '<h3 id="usage-2">Usage</h3>',
        '<h3 id="usage">See the <code>rules</code></h3>',
        '<h3 id="日本語の見出し">日本語の見出し</h3>',
      ])
    }),
  )

  it.effect('renders compiled prose tables and code fences through upstream views', () =>
    Effect.gen(function* () {
      const modules = yield* Effect.promise(modulesFromBuild)
      const pages = catalog(modules, frontmatter)
      const page = Option.getOrThrow(Option.fromNullishOr(pages.get(ROOT_PATH)))
      const rendered = yield* renderPage(page)

      expect(rendered.html).toContain('<th>Project</th>')
      expect(rendered.html).toContain('<td><code>@totto2727/oxlint/preset/library</code></td>')
      expect(rendered.html).toContain('<pre><code>npm install @totto2727/oxlint</code></pre>')
    }),
  )

  test('rejects ambiguous index and standalone routes with both source paths', async () => {
    const module = await fixtureModule(`${exampleFields}\n\n## Usage`)
    expect(() => catalog({ './guide.md': module, './guide/index.md': module }, frontmatter)).toThrow(
      'Duplicate Markdown route /guide: "./guide.md" and "./guide/index.md"',
    )
  })

  test('rejects duplicate explicit anchors, including nested headings', async () => {
    const module = await fixtureModule(`${exampleFields}\n\n## Start {#setup}\n\n> ### Configure {#setup}`)
    expect(() => catalog({ './guide.md': module }, frontmatter)).toThrow(
      'Duplicate Markdown heading id "setup" in "./guide.md"',
    )
  })

  test('checks frontmatter at compile time and rejects modules with no frontmatter at catalog load', async () => {
    expect(() => compile.transform(exampleFields.replace('order: 20', 'order: first'), '/docs/example.md')).toThrow(
      'Invalid frontmatter',
    )
    const module = await fixtureModule('## No metadata')
    expect(() => catalog({ './guide.md': module }, frontmatter)).toThrow(
      'Expected a compiled Markdown module with frontmatter in "./guide.md"',
    )
  })
})
