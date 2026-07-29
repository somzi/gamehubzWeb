/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin. Defaults to http://localhost:5057 in dev, the prod host in a build. */
  readonly VITE_API_BASE_URL?: string;
  /** Sent as X-App-Version so backend ErrorLog rows record which build hit a bug. */
  readonly VITE_APP_VERSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
