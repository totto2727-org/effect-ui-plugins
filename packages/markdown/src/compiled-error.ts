import { Data } from 'effect'

export class InvalidCompiledMarkdown extends Data.TaggedError('InvalidCompiledMarkdown')<{
  source: string
  message: string
  cause: unknown
}> {}
