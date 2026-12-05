import { Data, Effect, Layer, Predicate, Schema } from 'effect'
import { Router } from 'effect/ui'
// oxlint-disable-next-line rules/no-effect-subpath-import -- BrowserRouter and HtmlHydrate are exported from Effect's HTML integration entry point.
import { BrowserRouter, HtmlHydrate } from 'effect/ui/html'

import { App, Routes } from './app.ts'

class MissingHydrationMarkup extends Data.TaggedError('MissingHydrationMarkup') {}

const decodeState = Schema.decodeEffect(Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)))

const hydrate = Effect.gen(function* () {
  const container = document.querySelector<HTMLElement>('#app')
  const stateJson = document.querySelector('#state')?.textContent
  if (Predicate.isNullish(container) || Predicate.isNullish(stateJson)) {
    return yield* Effect.fail(new MissingHydrationMarkup())
  }

  const state = yield* decodeState(stateJson)
  const root = yield* HtmlHydrate.hydrateEffect(App, Router.props(Routes), container, state)
  yield* root.adopted
  return yield* Effect.sync(() => {
    container.dataset['hydrated'] = ''
  })
})

Layer.effectDiscard(hydrate).pipe(
  Layer.provide(BrowserRouter.layer({ routes: Routes, base: import.meta.env.BASE_URL })),
  Layer.launch,
  Effect.runFork,
)
