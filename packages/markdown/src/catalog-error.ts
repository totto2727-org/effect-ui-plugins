import { Data } from 'effect'

export class MarkdownCatalogError extends Data.TaggedError('MarkdownCatalogError')<{
  source: string
  message: string
}> {}
