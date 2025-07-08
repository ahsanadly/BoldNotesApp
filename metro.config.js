const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

const {withSentryConfig} = require('@sentry/react-native/metro');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    // Ensure proper module resolution
    unstable_enableSymlinks: false,
  },
  transformer: {
    // Enable Hermes optimizations
    unstable_allowRequireContext: true,
  },
  // Add memory management settings
  maxWorkers: 2, // Reduce worker count to prevent memory pressure
};

module.exports = withSentryConfig(
  mergeConfig(getDefaultConfig(__dirname), config),
);
