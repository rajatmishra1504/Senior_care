import type { CapacitorConfig } from '@capacitor/cli';

// The app loads the hosted SAATHI web app. Set SAATHI_SERVER_URL to your
// deployed HTTPS address before running `npm run sync`, e.g.
//   SAATHI_SERVER_URL=https://saathi.example.com npm run sync
const serverUrl = process.env.SAATHI_SERVER_URL;

const config: CapacitorConfig = {
  // Your app's permanent ID on Google Play. It cannot change after the first release.
  appId: 'com.rajatmishra.saathi',
  appName: 'Saathi',
  webDir: 'www',
  server: serverUrl
    ? {
        url: serverUrl,
        cleartext: serverUrl.startsWith('http://'),
        // Page shown when the server can't be reached (no internet, server down)
        errorPath: 'offline.html',
      }
    : undefined,
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#ffffff',
      showSpinner: false,
    },
  },
};

export default config;
