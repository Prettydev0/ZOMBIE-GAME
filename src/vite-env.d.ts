/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ADMOB_INTERSTITIAL_ID?: string;
  readonly VITE_ADMOB_REWARDED_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const __ADMOB_INTERSTITIAL_ID__: string;
declare const __ADMOB_REWARDED_ID__: string;
declare const __ADMOB_INTERSTITIAL_IS_PROD__: boolean;
declare const __ADMOB_REWARDED_IS_PROD__: boolean;
