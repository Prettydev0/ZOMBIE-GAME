import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.survivorsadventure.game',
  appName: 'Zombie Hunters Adventure',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
