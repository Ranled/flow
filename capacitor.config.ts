import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.raianvallejo.flow',
  appName: 'FLOW',
  webDir: 'dist',
  android: {
    backgroundColor: '#FCFBF4',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#FCFBF4',
    contentInset: 'never',
    preferredContentMode: 'mobile',
    scrollEnabled: true,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
