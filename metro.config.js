const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config')

/**
 * Metro configuration
 * https://facebook.github.io/metro/docs/configuration
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
  resolver: {
    // Keep Metro's file watcher out of native build output. Watching these
    // directories races with Gradle, which recreates them while the JS bundle
    // is being built, and crashes the bundler with ENOENT.
    blockList: [
      /[\\/]android[\\/]build[\\/].*/,
      /[\\/]android[\\/]\.cxx[\\/].*/,
      /[\\/]android[\\/]\.gradle[\\/].*/,
    ],
    extraNodeModules: {
      // crypto: require.resolve('react-native-quick-crypto'),
      // stream: require.resolve('stream-browserify'),
      buffer: require.resolve('@craftzdog/react-native-buffer'),
    },
  },
}

module.exports = mergeConfig(getDefaultConfig(__dirname), config)
