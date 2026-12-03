/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ASSESSORIA_WEBHOOK_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
