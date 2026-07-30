import { router } from 'expo-router';

/**
 * Returns to the previous route when one exists. Deep links can open a route
 * without navigation history, so fall back to the app entry route instead of
 * dispatching an unhandled GO_BACK action.
 */
export function goBackOrHome(): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace('/');
}
