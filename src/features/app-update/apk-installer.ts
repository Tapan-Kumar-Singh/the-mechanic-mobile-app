import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';

import type { AppUpdate } from './check-for-update';

const FLAG_GRANT_READ_URI_PERMISSION = 1;

const updatesDirectory = () => new Directory(Paths.cache, 'app-updates');

/** An error whose message is safe and useful to show to the user. */
export class UpdateError extends Error {}

/** Removes APKs left over from earlier updates. Touches nothing else. */
export function clearDownloadedUpdates() {
  const directory = updatesDirectory();

  if (directory.exists) {
    directory.delete();
  }
}

async function matchesChecksum(file: File, expected: string) {
  const hash = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, await file.bytes());
  const hex = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0'));

  return hex.join('') === expected;
}

export async function downloadApk(
  update: AppUpdate,
  signal: AbortSignal,
  onProgress: (fraction: number | null) => void,
  onVerifying: () => void,
): Promise<File> {
  const directory = updatesDirectory();
  directory.create({ idempotent: true, intermediates: true });

  const file = new File(directory, `update-${update.versionCode}.apk`);

  // Reuse a finished download, for example after the user allows installs.
  if (file.exists) {
    onVerifying();
    if (await matchesChecksum(file, update.sha256)) {
      return file;
    }
    file.delete();
  }

  try {
    await File.downloadFileAsync(update.apkUrl, file, {
      idempotent: true,
      signal,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress(totalBytes > 0 ? Math.min(bytesWritten / totalBytes, 1) : null),
    });
  } catch (error) {
    if (file.exists) {
      file.delete();
    }
    console.warn('APK download failed', error);
    throw new UpdateError(
      'The download did not finish. Check your connection and free storage, then try again.',
    );
  }

  onVerifying();

  if (!(await matchesChecksum(file, update.sha256))) {
    file.delete();
    throw new UpdateError('The downloaded file failed its security check. Please try again later.');
  }

  return file;
}

/**
 * Opens the Android package installer. Android itself rejects the APK unless its
 * package name and signing certificate match the installed app. Resolves when the
 * user comes back; a successful install closes this app first.
 */
export async function installApk(file: File) {
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: file.contentUri,
      type: 'application/vnd.android.package-archive',
      flags: FLAG_GRANT_READ_URI_PERMISSION,
    });
  } catch (error) {
    console.warn('Could not open the package installer', error);
    throw new UpdateError('Android could not open the installer. Please try again.');
  }
}

export async function openInstallPermissionSettings() {
  await IntentLauncher.startActivityAsync('android.settings.MANAGE_UNKNOWN_APP_SOURCES', {
    data: `package:${Application.applicationId}`,
  });
}
