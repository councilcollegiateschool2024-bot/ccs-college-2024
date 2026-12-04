/**
 * Capacitor configuration for Council Collegiate School and College (CCS) Android APK.
 * Loads the local bundled Vite web build (`dist/`) directly from `https://localhost`
 * with no remote `server.url` so the APK runs 100% offline with immediate local updates.
 */
interface CapacitorServerConfig {
  androidScheme?: 'https' | 'http';
  hostname?: string;
  cleartext?: boolean;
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
    androidScheme: 'https',
    hostname: 'localhost',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#064e3b',
  },
};

export default config;
