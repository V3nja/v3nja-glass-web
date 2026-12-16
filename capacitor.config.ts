import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bigboywrld.bilionmail',
  appName: 'BILIONMAIL',
  webDir: 'dist',
  backgroundColor: '#05050b',
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
};

export default config;
