import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.survivorsadventure.game',
  appName: 'UNDEAD HUNTZ',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
