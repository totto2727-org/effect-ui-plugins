# SSR and hydration example

This example uses `effect/ui` for the page and `effect/ui/kit` for the counter button.
The route `/counter/7` uses its URL parameter to set the initial count on the server.
The same app adopts the generated HTML in the browser and handles keyboard activation after hydration.

The example uses the official `HtmlServerVite` plugin directly.
From this directory, run `vp build` to generate `dist/client` and `dist/server`.
Run `vp run test:e2e` to check the built output in Chromium.
The browser tests start a local HTTP listener on an available port and invoke Effect's generated production handler, not Vite's development server.
