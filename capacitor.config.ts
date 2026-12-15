import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.app.racho',
  appName: 'Rachô',
  webDir: 'dist/racho/browser',
  backgroundColor: '#123d31',
  server: {
    hostname: 'localhost',
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
};

export default config;
