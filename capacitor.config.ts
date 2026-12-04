/**
 * Capacitor configuration for Council Collegiate School and College (CCS) Android APK.
 * Loads the bundled local Vite web build (`dist/`) directly from `https://localhost`
 * without pointing to any external `server.url`, keeping offline/APK localStorage
 * fallback intact so all latest UI & feature updates appear immediately in the APK.
 */
interface CapacitorServerConfig {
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
