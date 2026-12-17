import { Stack } from 'expo-router';
import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { UpdateGate } from '@/features/app-update/update-gate';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    void SplashScreen.hideAsync();

    const timeout = setTimeout(() => {
      setShowSplash(false);
    }, 1200);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <>
      <StatusBar style="light" />
      {showSplash ? (
        <View style={styles.splash}>
          <Image
            source={require('../../assets/images/the-mechanic-logo.png')}
            style={styles.logo}
            contentFit="contain"
          />
        </View>
      ) : (
        <>
          <Stack screenOptions={{ headerShown: false }} />
          <UpdateGate />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  logo: {
    width: '85%',
    maxWidth: 360,
    aspectRatio: 665 / 185,
  },
});
