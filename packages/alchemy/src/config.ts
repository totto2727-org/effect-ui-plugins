import type { AssetsProps, WorkerProps } from '@alchemy.run/cloudflare/Workers'

/**
 * Configure Alchemy with separate Worker and client build inputs.
 * @param {object} options The Worker entry and client assets to serve.
 * @returns {object} Worker properties with defaults for SSR routing.
 */
export const workerConfig = (options: { main: string; assets: AssetsProps }): { main: string; assets: AssetsProps } =>
  ({
    main: options.main,
    assets: {
      htmlHandling: 'none',
      notFoundHandling: 'none',
      runWorkerFirst: true,
      ...options.assets,
    },
  }) satisfies Pick<WorkerProps, 'main' | 'assets'>
