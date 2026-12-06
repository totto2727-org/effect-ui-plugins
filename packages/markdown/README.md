# Effect UI Markdown collections

Use this package to compile local Markdown files, decode typed frontmatter, and build a route and heading index for an Effect UI application.
The Vite entry uses Effect's Markdown compiler, and the runtime entry uses Effect's Markdown renderer for prose, tables, code fences, and islands.
The runtime entry does not import the Markdown parser.

## Compile a collection

Define the fields in an Effect Schema struct and pass the same schema to the compiler and the catalog.
Frontmatter uses Effect's flat `key: value` format, not general YAML.
All source values are strings, so use a transforming field when your application needs a different type.

```ts
// src/frontmatter.ts
import { Schema } from 'effect'

export const Frontmatter = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  section: Schema.Literals(['Guide', 'Reference']),
  group: Schema.optionalKey(Schema.String),
  order: Schema.NumberFromString.check(Schema.isInt()),
})
```

```ts
// vite.config.ts
import { markdown } from '@totto2727/effect-ui-markdown/vite'
import { defineConfig } from 'vite'

import { Frontmatter } from './src/frontmatter.ts'

export default defineConfig({ plugins: [markdown({ frontmatter: Frontmatter })] })
```

## Read and render a page

Import the full modules with an eager Vite glob, with `base` set to your content root.
Call `catalog` once when you load the collection.
Use the returned `Map` to look up pages by route path.

```ts
import { catalog } from '@totto2727/effect-ui-markdown'

import { Frontmatter } from './frontmatter.ts'

export const pages = catalog(import.meta.glob('./**/*.md', { base: './articles', eager: true }), Frontmatter)
```

`index.md` maps to `/`, `guide/index.md` maps to `/guide`, and `guide/install.md` maps to `/guide/install`.
Each page has a URL path, the original import key, decoded frontmatter, a heading index, and a Markdown document.
A duplicate route, missing frontmatter, invalid document, or duplicate explicit heading ID fails catalog creation and names the source file.
Ordering, localization, route registration, and status codes stay with the application.

Use `view(html, page)` in an Effect UI component to render a page.
A heading such as `## Install {#setup}` renders with `id="setup"`, without the marker in its visible text.
Ordinary headings get IDs from their text, with numbered suffixes when needed.
Explicit IDs take priority over generated IDs, so adding a heading does not take an existing explicit link.
Pass the optional view configuration to customize upstream Markdown rendering, except for headings whose anchors the catalog owns.
