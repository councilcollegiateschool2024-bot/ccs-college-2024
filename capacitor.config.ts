/**
 * Capacitor configuration for Council Collegiate School and College (CCS) Android APK.
 * Loads the live published Google AI Studio URL directly over HTTPS so every republish
 * is reflected immediately in the Android app.
 *
 * If you publish to a different custom URL, replace `LIVE_PUBLISHED_URL` below.
 */
const LIVE_PUBLISHED_URL =
  'https://ais-pre-6aopdfzzn6xie3kqz2ih7h-957258815613.asia-southeast1.run.app';

interface CapacitorServerConfig {
  url?: string;
  androidScheme?: 'https' | 'http';
  hostname?: string;
  cleartext?: boolean;
  allowNavigation?: string[];
}

interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  server?: CapacitorServerConfig;
  android?: {
    allowMixedContent?: boolean;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
    backgroundColor?: string;
  };
}

const config: CapacitorConfig = {
  appId: 'com.councilcollegiate.ccscollege',
  appName: 'CCS College',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    url: LIVE_PUBLISHED_URL,
    androidScheme: 'https',
    cleartext: false,
    allowNavigation: [
      'ais-pre-6aopdfzzn6xie3kqz2ih7h-957258815613.asia-southeast1.run.app',
      'ais-dev-6aopdfzzn6xie3kqz2ih7h-957258815613.asia-southeast1.run.app',
      '*.run.app',
      '*.ai.studio',
      'accounts.google.com',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#064e3b',
  },
};

export default config;
