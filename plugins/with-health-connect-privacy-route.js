const {
  createRunOncePlugin,
  withMainActivity,
} = require('@expo/config-plugins');

const pkg = require('../package.json');

const ROUTE_METHOD = `
  private fun routeHealthConnectPrivacy(intent: Intent?) {
    val action = intent?.action ?: return
    if (
      action == "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" ||
      action == "android.intent.action.VIEW_PERMISSION_USAGE"
    ) {
      intent.action = Intent.ACTION_VIEW
      intent.data = Uri.parse("yomyom://privacy")
    }
  }
`;

const NEW_INTENT_METHOD = `
  override fun onNewIntent(intent: Intent) {
    routeHealthConnectPrivacy(intent)
    super.onNewIntent(intent)
    setIntent(intent)
  }

`;

function withHealthConnectPrivacyRoute(config) {
  return withMainActivity(config, (modConfig) => {
    if (modConfig.modResults.language !== 'kt') {
      throw new Error(
        'with-health-connect-privacy-route yalnızca Kotlin MainActivity destekler.',
      );
    }

    let source = modConfig.modResults.contents;

    if (!source.includes('import android.content.Intent')) {
      source = source.replace(
        'import android.os.Build',
        'import android.content.Intent\nimport android.net.Uri\nimport android.os.Build',
      );
    }

    if (!source.includes('private fun routeHealthConnectPrivacy')) {
      source = source.replace(
        'class MainActivity : ReactActivity() {',
        `class MainActivity : ReactActivity() {${ROUTE_METHOD}`,
      );
    }

    if (!source.includes('routeHealthConnectPrivacy(intent)\n    // Set the theme')) {
      source = source.replace(
        '  override fun onCreate(savedInstanceState: Bundle?) {\n    // Set the theme',
        '  override fun onCreate(savedInstanceState: Bundle?) {\n    routeHealthConnectPrivacy(intent)\n    // Set the theme',
      );
    }

    if (!source.includes('override fun onNewIntent(intent: Intent)')) {
      source = source.replace(
        '  /**\n   * Returns the name of the main component',
        `${NEW_INTENT_METHOD}  /**\n   * Returns the name of the main component`,
      );
    }

    modConfig.modResults.contents = source;
    return modConfig;
  });
}

module.exports = createRunOncePlugin(
  withHealthConnectPrivacyRoute,
  'with-health-connect-privacy-route',
  pkg.version,
);
