# Effect UI integrations

This repository owns optional integration packages for the Effect UI APIs shipped by Effect.
Do not reimplement the Effect UI renderer, hydration, routing, or UI Kit.
Do not import application code from oxlint-docs or Projektor.
Use Vite+ and the shared Oxlint library preset with no broad rule exclusions.
Keep package dependencies under the strict release-age policy.
Use Effect-native services and keep credentials, runtime bindings, and request state at their boundaries.
Test server output with JavaScript disabled and test interactive hydration separately.
Build and test the packed library interfaces before releasing.
Do not deploy or publish during local validation.
Write documentation in English and keep one sentence per line.

## Publish to npm

Only `@totto2727/effect-ui-alchemy` and `@totto2727/effect-ui-markdown` are release targets.
Keep the repository root and examples private.
Keep the publish workflow disabled until the package owner has established both npm packages and configured Trusted Publishing for `totto2727-org/effect-ui-plugins` with workflow filename `publish.yml`.
If npm requires an initial authenticated publication, the package owner must perform it using the built and verified tarballs, not an unbuilt checkout.
Use the shared `publish-npm` action and do not use long-lived tokens in GitHub Actions.
Verify that the `check` job is required for pull requests to `main` before enabling `publish.yml` in a reviewed pull request.
Publish only from `main`; do not add tags or release events as alternate triggers.
