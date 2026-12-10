import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

function pickEnvValue(env: Record<string, string>, keys: string[]): string {
  for (const key of keys) {
    const val = (env[key] ?? process.env[key] ?? '').trim();
    if (val) return val;
  }
  return '';
}

const ADMOB_GOOGLE_TEST_PUBLISHER = '3940256099942544';
const ADMOB_UNIT_ID_RE = /^ca-app-pub-\d{16}\/\d{10}$/;

function isLiveAdUnitId(value: string): boolean {
  return Boolean(
    value &&
      ADMOB_UNIT_ID_RE.test(value) &&
      !value.startsWith(`ca-app-pub-${ADMOB_GOOGLE_TEST_PUBLISHER}/`),
  );
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const interstitialAdUnitId = pickEnvValue(env, [
    'VITE_ADMOB_INTERSTITIAL_ID',
    'ADMOB_INTERSTITIAL_AD_UNIT_ID',
    'ADMOB_INTERSTITIAL_ID',
    'INTERSTITIAL_AD_UNIT_ID',
    'ADMOB_INTERSTITIAL_UNIT_ID',
  ]);
  const rewardedAdUnitId = pickEnvValue(env, [
    'VITE_ADMOB_REWARDED_ID',
    'ADMOB_REWARDED_AD_UNIT_ID',
    'ADMOB_REWARDED_ID',
    'REWARDED_AD_UNIT_ID',
    'ADMOB_REWARDED_UNIT_ID',
  ]);
  const interstitialIsProd = isLiveAdUnitId(interstitialAdUnitId);
  const rewardedIsProd = isLiveAdUnitId(rewardedAdUnitId);

  const requireRealAdMob =
    process.env.REQUIRE_REAL_ADMOB === 'true' || process.env.GITHUB_ACTIONS === 'true';

  if (requireRealAdMob && (!interstitialIsProd || !rewardedIsProd)) {
    throw new Error(
      `Production AdMob build requires valid non-test VITE_ADMOB_INTERSTITIAL_ID (${interstitialIsProd ? 'ok' : 'invalid/missing'}) and VITE_ADMOB_REWARDED_ID (${rewardedIsProd ? 'ok' : 'invalid/missing'}).`,
    );
  }

  return {
    plugins: [react(), tailwindcss()],
    define: {
      __ADMOB_INTERSTITIAL_ID__: JSON.stringify(interstitialIsProd ? interstitialAdUnitId : ''),
      __ADMOB_REWARDED_ID__: JSON.stringify(rewardedIsProd ? rewardedAdUnitId : ''),
      __ADMOB_INTERSTITIAL_IS_PROD__: interstitialIsProd,
      __ADMOB_REWARDED_IS_PROD__: rewardedIsProd,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
