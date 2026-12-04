/**
 * Capacitor configuration for Council Collegiate School and College (CCS) Android APK.
 * Loads the live GitHub Pages deployment when online (fetching the latest deployed build)
 * while keeping bundled local `dist/` assets ready for seamless offline fallback.
 */
const LIVE_PAGES_URL = 'https://councilcollegiateschool2024-bot.github.io/ccs-college-2024/';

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
    url: LIVE_PAGES_URL,
    androidScheme: 'https',
    hostname: 'localhost',
    cleartext: false,
    allowNavigation: [
      'councilcollegiateschool2024-bot.github.io',
      'localhost',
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
