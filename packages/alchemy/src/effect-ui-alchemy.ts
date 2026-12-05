import { Effect, Predicate } from 'effect'
import { HttpServerError, HttpServerRequest, HttpServerResponse } from 'effect/http'
// oxlint-disable-next-line rules/no-effect-subpath-import -- HtmlServer is exported by effect/ui/html, not effect/ui.
import { HtmlServer } from 'effect/ui/html'

/**
 * Fill a document with official Effect UI output.
 * @param {Effect.Effect} render The effect that renders the page.
 * @param {object} options The document and Effect HTTP response options.
 * @returns {Effect.Effect} An HTML response effect that retains the render requirements and errors.
 */
export const htmlResponse = <Model, RenderError, RenderServices>(
  render: Effect.Effect<HtmlServer.Rendered<Model>, RenderError, RenderServices>,
  options: HttpServerResponse.Options.WithContent & {
    document: string | ((rendered: HtmlServer.Rendered<Model>) => string)
  },
): Effect.Effect<HttpServerResponse.HttpServerResponse, RenderError, RenderServices> =>
  Effect.map(render, (rendered) => {
    const { document, ...response } = options
    const body = Predicate.isString(document) ? HtmlServer.document(document, rendered) : document(rendered)
    return HttpServerResponse.text(body, { ...response, contentType: 'text/html' })
  })

/**
 * Forward the original Worker request to its ASSETS binding.
 * @param {Effect.Effect} environment The Alchemy WorkerEnvironment service for the current request.
 * @returns {Effect.Effect} An HTTP handler effect that does not add a route or fallback.
 */
export const fetchAsset = <EnvironmentServices>(
  environment: Effect.Effect<Readonly<Record<string, unknown>>, never, EnvironmentServices>,
): Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  HttpServerError.HttpServerError,
  EnvironmentServices | HttpServerRequest.HttpServerRequest
> =>
  Effect.gen(function* () {
    const env = yield* environment
    const serverRequest = yield* HttpServerRequest.HttpServerRequest
    const request = yield* HttpServerRequest.toWeb(serverRequest).pipe(
      Effect.mapError((reason) => new HttpServerError.HttpServerError({ reason })),
    )
    const { ASSETS: binding } = env

    const error = (description: string, cause?: unknown): HttpServerError.HttpServerError =>
      new HttpServerError.HttpServerError({
        reason: new HttpServerError.InternalError({ request: serverRequest, description, cause }),
      })

    const fetch = Predicate.isObject(binding) ? binding['fetch'] : undefined
    if (!Predicate.isFunction(fetch)) {
      return yield* Effect.fail(error('The Worker has no ASSETS fetch binding'))
    }

    const response = yield* Effect.tryPromise({
      try: async () => {
        const result: unknown = await fetch.call(binding, request)
        return result
      },
      catch: (cause) => error('The ASSETS binding could not serve the request', cause),
    })
    if (!(response instanceof Response)) {
      return yield* Effect.fail(error('The ASSETS binding did not return a Response'))
    }
    return HttpServerResponse.raw(response, {
      status: response.status,
      statusText: response.statusText,
    })
  })
