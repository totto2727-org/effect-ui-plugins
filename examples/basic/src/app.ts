import { Schema } from 'effect'
import { Route, UiSchema } from 'effect/ui'
// oxlint-disable-next-line rules/no-effect-subpath-import -- The HTML builders are part of Effect's separate HTML renderer entry point.
import { Html } from 'effect/ui/html'
// oxlint-disable-next-line rules/no-effect-subpath-import -- Effect publishes unstyled UI Kit controls from this entry point.
import { Button } from 'effect/ui/kit'

export const Routes = Route.union({
  Home: Route.make('/'),
  Counter: Route.make('/counter/:initial', { params: { initial: Schema.NumberFromString } }),
  NotFound: Route.make('/*'),
})

const Message = UiSchema.TaggedEnum({ PressedIncrement: {} })
const FIRST_COUNT = 0
const INCREMENT = 1
const TITLE = 'Effect UI counter'

export const App = Html.component({
  name: 'ViteExample',
  props: Schema.Struct({ route: Routes }),
  model: Schema.Struct({ count: Schema.Number }),
  message: Message,
}).make({
  init: ({ props }) => ({
    count: Routes.match(props.route, {
      Home: () => FIRST_COUNT,
      Counter: ({ params }) => params.initial,
      NotFound: () => FIRST_COUNT,
    }),
  }),
  update: { PressedIncrement: (state) => state.evolve({ count: (count) => count + INCREMENT }) },
  view: (html, { count }) =>
    html.main.children(
      html.h1.children(
        Routes.match(html.props.route, {
          Home: () => TITLE,
          Counter: () => TITLE,
          NotFound: () => 'Page not found',
        }),
      ),
      html.p.attr('role', 'status').children(`Count: ${count}`),
      Button(html, { onPress: Message.PressedIncrement() }).children('Increment'),
    ),
})
