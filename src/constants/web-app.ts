const configuredBaseUrl =
  process.env.EXPO_PUBLIC_WEB_APP_BASE_URL ?? 'http://localhost:3000';

export const WEB_APP_BASE_URL = configuredBaseUrl.replace(/\/+$/, '');
export const WEB_APP_URL = `${WEB_APP_BASE_URL}/mobile/welcome`;

export function isWebAppRootUrl(url: string) {
  try {
    const parsedUrl = new URL(url);
    const configuredUrl = new URL(WEB_APP_BASE_URL);

    return parsedUrl.origin === configuredUrl.origin && parsedUrl.pathname === '/';
  } catch {
    return false;
  }
}
