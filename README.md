# Effect UI integrations

These packages connect the Effect UI APIs in Effect 4.2 to application tools.
They do not replace Effect UI's renderer, hydration, router, or UI Kit.

| Package                                              | Use                                                                                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [`@totto2727/effect-ui-markdown`](packages/markdown) | Compile Markdown and use its frontmatter and headings as the source of the documentation catalog. |
| [`@totto2727/effect-ui-alchemy`](packages/alchemy)   | Serve Effect UI pages and static assets from an Alchemy Cloudflare Worker.                        |

See the [basic example](examples/basic) for a rendered page that works without JavaScript and adds interaction after hydration.
Use Effect's official `HtmlServerVite` plugin directly for Vite SSR, prerendering, and client assets.
Run `vp install --frozen-lockfile`, then `vp run ci` to format-check, lint, test, and build the packages.
See the example for its Chromium test command.
