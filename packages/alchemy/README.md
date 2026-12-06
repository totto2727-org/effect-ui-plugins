# Effect UI on Alchemy Cloudflare Workers

Use this package to send [Effect UI](https://effect.website/) HTML and Cloudflare static assets from an Effect-native [Alchemy Worker](https://alchemy.run/).
The package supports Effect `^4.2.0` and Alchemy `2.0.0-beta.85` or `2.0.0-beta.88`.
Use the same Alchemy version for `alchemy` and `@alchemy.run/cloudflare`.

For strict peer resolution, Cloudflare's `@cloudflare/unenv-preset@2.16.2` requires `unenv@2.0.0-rc.24`.
With Alchemy beta.88, its `@distilled.cloud` dependencies at `1.0.0-rc.23` declare Effect `~4.1.7`, even though Alchemy requires Effect `~4.2.0`.
A strict installer can reject that upstream combination unless you configure a peer exception.

## Configure the Worker

Keep the client build output separate from the Worker entry.
Use `workerConfig` to set the `main` and `assets` properties of the Alchemy Worker declaration.

```ts
import { workerConfig } from '@totto2727/effect-ui-alchemy/config'

const settings = workerConfig({
  main: './src/worker.ts',
  assets: { directory: './dist/client' },
})
```

The default configuration sends requests to the Worker first, so `/` does not serve an unrendered client template.
It disables Cloudflare HTML rewrites and static 404 or SPA fallbacks.
For a Vite `base` such as `/docs/`, set the same `assets.base` in the Worker configuration.
Keep application bindings and credentials in the Alchemy stack and runtime services.

## Serve pages and assets

Use `HtmlServer.renderToHtml` in an Effect-native `fetch` handler when a page needs services from the current request.
Pass that render effect and a document to `htmlResponse` to get an Effect HTTP response.
A string template must contain `<!--app-html-->`.
You can also pass a document function, such as Vite's `virtual:effect/ui/document` from the upstream `HtmlServerVite` plugin where that plugin resolves the module.
You can pass the normal Effect HTTP response options for status, headers, and cookies.

Use `fetchAsset(WorkerEnvironment)` as the Effect HTTP handler for the asset paths that the Worker should serve.
Import `WorkerEnvironment` from `@alchemy.run/cloudflare/Workers/WorkerRuntime` in your Worker entry.
The handler passes the original request to Alchemy's `ASSETS` binding and preserves the native response, including 404s and redirects.
The handler does not add routes or choose a fallback.
Do not route the unrendered `index.html` to this handler.
If you change `runWorkerFirst`, make sure that the Cloudflare asset layer cannot serve the unrendered template in place of a page.

Alchemy provides the raw Worker request and environment services during each native `fetch` call.
Resolve them in the handler rather than in Worker initialization.
Use Effect's routing and hydration APIs for application behavior.

The adapter accepts the environment service as input and does not import the Alchemy runtime.
