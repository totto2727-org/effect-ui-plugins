/// <reference types="effect/ui/html/HtmlServerViteDocument" />

// oxlint-disable-next-line rules/no-effect-subpath-import -- Effect exposes the server-only HTTP adapter separately from its browser-safe HTML exports.
import { layerHttp } from 'effect/ui/html/HtmlServerHttp'
import { document } from 'virtual:effect/ui/document'

import { App, Routes } from './app.ts'

export const prerender = [Routes.Home.href()]

// oxlint-disable-next-line import/no-default-export -- The official Effect UI Vite plugin loads the server Layer as the default export.
export default layerHttp(App, { routes: Routes, document, base: import.meta.env.BASE_URL })
