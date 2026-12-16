const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite on web runs on a WebAssembly build of SQLite.
config.resolver.assetExts.push('wasm');

// SharedArrayBuffer (needed by expo-sqlite web) requires cross-origin isolation.
// These headers cover `expo start --web`; production headers live in app.json (expo-router plugin).
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = withNativeWind(config, { input: './src/global.css' });
