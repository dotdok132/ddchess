import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dotdok.ddchess',
  appName: 'DDChess',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
