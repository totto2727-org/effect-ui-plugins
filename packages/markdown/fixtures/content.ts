/// <reference types="vite/client" />

export const modules = import.meta.glob('./**/*.md', { base: './articles', eager: true })
