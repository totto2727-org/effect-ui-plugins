import type { WorkerShape } from '@alchemy.run/cloudflare/Workers'
import { WorkerEnvironment } from '@alchemy.run/cloudflare/Workers/WorkerRuntime'
import { describe, expect, expectTypeOf, test } from '@effect/vitest'
import { fetchAsset, htmlResponse } from '@totto2727/effect-ui-alchemy'
import { workerConfig } from '@totto2727/effect-ui-alchemy/config'
import { Effect, Schema } from 'effect'
import { HttpEffect, HttpServerRequest } from 'effect/http'
// oxlint-disable-next-line rules/no-effect-subpath-import -- HtmlServer is exported by effect/ui/html, not effect/ui.
import { Html, HtmlServer } from 'effect/ui/html'

const Page = Html.component({
  name: 'Page',
  props: Schema.Struct({ title: Schema.String }),
  model: Schema.Struct({ title: Schema.String }),
  message: Schema.Never,
}).make({
  init: ({ props }) => props,
  update: ({ model }) => model,
  view: (html, model) => html.h1.children(model.title),
})

const template = '<!doctype html><html><head></head><body><!--app-html--></body></html>'

describe('effect ui alchemy', () => {
  test('accepts the native worker environment in its fetch handler', () => {
    expectTypeOf<typeof WorkerEnvironment>().toExtend<Parameters<typeof fetchAsset<WorkerEnvironment>>[0]>()
    expectTypeOf<ReturnType<typeof fetchAsset<WorkerEnvironment>>>().toExtend<WorkerShape['fetch']>()
  })

  test('answers with visible html and safe hydration state without browser javascript', async () => {
    const message = '<script>unsafe</script>'
    const render = Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
      HtmlServer.renderToHtml(Page, { title: `${request.method}: ${message}` }),
    )
    const { fetch } = {
      fetch: htmlResponse(render, { document: template, status: 404, headers: { 'cache-control': 'no-store' } }),
    } satisfies WorkerShape
    const handler = HttpEffect.toWebHandler(fetch)
    const response = await handler(new Request('https://worker.example/missing'))
    const html = await response.text()

    expect(response.status).toBe(404)
    expect(response.headers.get('content-type')).toContain('text/html')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(html).toMatch(/<h1[^>]*>GET: &lt;script&gt;unsafe&lt;\/script&gt;<\/h1>/u)
    expect(html).toContain('<script type="application/json" id="state">')
  })

  test('forwards the original worker request and native asset response', async () => {
    expect.hasAssertions()
    const request = new Request('https://worker.example/docs/assets/main.css?v=1', {
      headers: { 'if-none-match': '"style-v1"' },
    })
    const asset = new Response('h1 { color: black }', {
      headers: { 'content-type': 'text/css', etag: '"style-v1"' },
    })
    const environment = {
      ASSETS: {
        asset,
        fetch(this: { asset: Response }, original: Request): Response {
          expect(original).toBe(request)
          return this.asset
        },
      },
    }
    const fetch = fetchAsset(WorkerEnvironment).pipe(Effect.provideService(WorkerEnvironment, environment))
    const handler = HttpEffect.toWebHandler(fetch)
    const served = await handler(request)

    expect(served).toBe(asset)
    expect(served.headers.get('etag')).toBe('"style-v1"')
    await expect(served.text()).resolves.toBe('h1 { color: black }')
  })

  test('preserves asset misses rather than choosing a fallback', async () => {
    const environment = Effect.succeed({ ASSETS: { fetch: () => new Response('Missing', { status: 404 }) } })
    const handler = HttpEffect.toWebHandler(fetchAsset(environment))
    const response = await handler(new Request('https://worker.example/assets/missing.css'))

    expect(response.status).toBe(404)
    await expect(response.text()).resolves.toBe('Missing')
  })

  test('answers with an internal server error if the assets binding was not configured', async () => {
    const handler = HttpEffect.toWebHandler(fetchAsset(Effect.succeed({})))
    const response = await handler(new Request('https://worker.example/assets/main.js'))

    expect(response.status).toBe(500)
  })

  test('configures separate worker and client outputs without serving the raw html shell by default', () => {
    expect(
      workerConfig({ main: './src/worker.ts', assets: { directory: './dist/client', base: '/docs/' } }),
    ).toStrictEqual({
      main: './src/worker.ts',
      assets: {
        directory: './dist/client',
        base: '/docs/',
        htmlHandling: 'none',
        notFoundHandling: 'none',
        runWorkerFirst: true,
      },
    })
  })
})
