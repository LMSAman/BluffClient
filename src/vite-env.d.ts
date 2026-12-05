/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin when the frontend is hosted on a different domain, e.g. https://api.example.com. Empty = same origin. */
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
