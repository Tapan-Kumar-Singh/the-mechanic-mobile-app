import { WEB_APP_BASE_URL } from '@/constants/web-app';

export type AppUpdate = {
  version: string;
  versionCode: number;
  apkUrl: string;
  sha256: string;
  releaseNotes: string;
  mandatory: boolean;
};

type VersionRow = {
  version: string;
  version_code: number;
  apk_url: string;
  sha256: string;
  release_notes: string | null;
  force_update: boolean;
};

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY;
const TIMEOUT_MS = 8000;

// APKs are only accepted over HTTPS from the same host as the website.
function isTrustedApkUrl(value: string) {
  try {
    const url = new URL(value);

    return url.protocol === 'https:' && url.host === new URL(WEB_APP_BASE_URL).host;
  } catch {
    return false;
  }
}

export async function checkForUpdate(installedVersionCode: number): Promise<AppUpdate | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.warn('Update check skipped: Supabase environment variables are not set.');
    return null;
  }

  const query = new URLSearchParams({
    select: 'version,version_code,apk_url,sha256,release_notes,force_update',
    version_code: `gt.${installedVersionCode}`,
    order: 'version_code.desc',
  }).toString();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(
      `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/app_versions?${query}`,
      { headers: { apikey: SUPABASE_KEY }, signal: controller.signal },
    );

    if (!response.ok) {
      throw new Error(`Update check failed with status ${response.status}`);
    }

    const rows = (await response.json()) as VersionRow[];
    const latest = rows[0];

    if (!latest || latest.version_code <= installedVersionCode) {
      return null;
    }

    if (!isTrustedApkUrl(latest.apk_url)) {
      console.warn('Update ignored: apk_url is not an HTTPS link on the website host.');
      return null;
    }

    return {
      version: latest.version,
      versionCode: latest.version_code,
      apkUrl: latest.apk_url,
      sha256: latest.sha256.toLowerCase(),
      releaseNotes: latest.release_notes?.trim() ?? '',
      // Skipping past a mandatory release must still be mandatory.
      mandatory: rows.some((row) => row.force_update),
    };
  } finally {
    clearTimeout(timeout);
  }
}
