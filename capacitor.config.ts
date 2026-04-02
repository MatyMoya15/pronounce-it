import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yourusername.pronounceit',
  appName: 'PronounceIt',
  webDir: 'dist/pronounce-it',
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#0f0f13',
      androidSplashResourceName: 'splash',
      showSpinner: false,
    },
  }
};

export default config;