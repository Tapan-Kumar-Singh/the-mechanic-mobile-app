import * as Application from 'expo-application';
import type { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  clearDownloadedUpdates,
  downloadApk,
  installApk,
  openInstallPermissionSettings,
  UpdateError,
} from './apk-installer';
import { type AppUpdate, checkForUpdate } from './check-for-update';

type Status =
  | { step: 'available' }
  | { step: 'downloading'; progress: number | null }
  | { step: 'verifying' }
  | { step: 'installing' }
  | { step: 'ready' }
  | { step: 'failed'; message: string };

export function UpdateGate() {
  const insets = useSafeAreaInsets();
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const [status, setStatus] = useState<Status>({ step: 'available' });
  const download = useRef<AbortController | null>(null);
  const apk = useRef<File | null>(null);

  useEffect(() => {
    // Development builds and Expo Go have unrelated version codes.
    if (__DEV__) {
      return;
    }

    let active = true;

    const check = async () => {
      const installed = Number(Application.nativeBuildVersion);

      if (!Number.isInteger(installed) || installed <= 0) {
        return;
      }

      const available = await checkForUpdate(installed);

      if (!active) {
        return;
      }

      if (available) {
        setUpdate(available);
      } else {
        clearDownloadedUpdates();
      }
    };

    // A failed check must never stop the app from opening.
    check().catch((error) => console.warn('Update check failed', error));

    return () => {
      active = false;
      download.current?.abort();
    };
  }, []);

  if (!update) {
    return null;
  }

  const busy =
    status.step === 'downloading' || status.step === 'verifying' || status.step === 'installing';

  const start = async () => {
    const controller = new AbortController();
    download.current = controller;
    setStatus({ step: 'downloading', progress: 0 });

    try {
      apk.current = await downloadApk(
        update,
        controller.signal,
        (progress) => {
          if (!controller.signal.aborted) {
            setStatus({ step: 'downloading', progress });
          }
        },
        () => setStatus({ step: 'verifying' }),
      );

      if (!controller.signal.aborted) {
        await install();
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        fail(error);
      }
    }
  };

  const install = async () => {
    // The system may have cleared the cache since the download.
    if (!apk.current?.exists) {
      await start();
      return;
    }

    setStatus({ step: 'installing' });

    try {
      await installApk(apk.current);
      setStatus({ step: 'ready' });
    } catch (error) {
      fail(error);
    }
  };

  const fail = (error: unknown) => {
    console.warn('Update failed', error);
    setStatus({
      step: 'failed',
      message:
        error instanceof UpdateError
          ? error.message
          : 'The update could not be completed. Please try again.',
    });
  };

  const cancel = () => {
    download.current?.abort();
    setStatus({ step: 'available' });
  };

  const dismiss = () => {
    if (update.mandatory) {
      return;
    }
    download.current?.abort();
    setUpdate(null);
  };

  const percent =
    status.step === 'downloading' && status.progress !== null
      ? Math.round(status.progress * 100)
      : null;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {update.mandatory ? 'Update required' : 'A new version is ready'}
            </Text>
            <Text style={styles.versions}>
              Version {Application.nativeApplicationVersion} to {update.version}
            </Text>
          </View>

          <View style={[styles.body, { paddingBottom: 20 + insets.bottom }]}>
            {update.releaseNotes !== '' && (
              <>
                <Text style={styles.notesTitle}>What’s new</Text>
                <ScrollView style={styles.notes}>
                  <Text style={styles.text}>{update.releaseNotes}</Text>
                </ScrollView>
              </>
            )}

            {busy && (
              <View accessibilityLiveRegion="polite">
                <View
                  style={styles.track}
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: percent ?? undefined }}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${status.step === 'downloading' ? (percent ?? 30) : 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.caption}>
                  {status.step === 'verifying'
                    ? 'Checking the download'
                    : status.step === 'installing'
                      ? 'Opening the installer'
                      : percent === null
                        ? 'Downloading'
                        : `Downloading ${percent}%`}
                </Text>
              </View>
            )}

            {status.step === 'failed' && (
              <Text style={styles.error} accessibilityRole="alert">
                {status.message}
              </Text>
            )}

            {status.step === 'ready' && (
              <Text style={styles.text}>
                The update is downloaded but not installed yet. If Android blocked it, allow installs
                from this app, then tap Install update.
              </Text>
            )}

            {!busy && (
              <Pressable
                style={styles.primary}
                accessibilityRole="button"
                onPress={status.step === 'ready' ? install : start}>
                <Text style={styles.primaryText}>
                  {status.step === 'ready'
                    ? 'Install update'
                    : status.step === 'failed'
                      ? 'Try again'
                      : 'Update now'}
                </Text>
              </Pressable>
            )}

            {status.step === 'ready' && (
              <Pressable
                style={styles.secondary}
                accessibilityRole="button"
                onPress={() => openInstallPermissionSettings().catch(fail)}>
                <Text style={styles.secondaryText}>Allow installs</Text>
              </Pressable>
            )}

            {status.step === 'downloading' && (
              <Pressable style={styles.secondary} accessibilityRole="button" onPress={cancel}>
                <Text style={styles.secondaryText}>Cancel download</Text>
              </Pressable>
            )}

            {!busy && !update.mandatory && (
              <Pressable style={styles.secondary} accessibilityRole="button" onPress={dismiss}>
                <Text style={styles.secondaryText}>Not now</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.65)' },
  sheet: {
    maxHeight: '85%',
    overflow: 'hidden',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#ffffff',
  },
  header: {
    padding: 24,
    borderBottomWidth: 4,
    borderBottomColor: '#208AEF',
    backgroundColor: '#000000',
  },
  title: { color: '#ffffff', fontSize: 24, fontWeight: '700' },
  versions: { marginTop: 4, color: '#D1D5DB', fontSize: 15 },
  body: { flexShrink: 1, gap: 12, paddingTop: 20, paddingHorizontal: 24 },
  notesTitle: { color: '#111827', fontSize: 16, fontWeight: '600' },
  notes: { flexGrow: 0, flexShrink: 1, maxHeight: 180 },
  text: { color: '#374151', fontSize: 15, lineHeight: 22 },
  track: { height: 8, overflow: 'hidden', borderRadius: 4, backgroundColor: '#E5E7EB' },
  fill: { height: '100%', backgroundColor: '#208AEF' },
  caption: { marginTop: 8, color: '#4B5563', fontSize: 14, textAlign: 'center' },
  error: { color: '#B91C1C', fontSize: 15, lineHeight: 22 },
  primary: {
    alignItems: 'center',
    borderRadius: 12,
    paddingVertical: 15,
    backgroundColor: '#208AEF',
  },
  primaryText: { color: '#ffffff', fontSize: 17, fontWeight: '700' },
  secondary: { alignItems: 'center', paddingVertical: 10 },
  secondaryText: { color: '#4B5563', fontSize: 16, fontWeight: '600' },
});
