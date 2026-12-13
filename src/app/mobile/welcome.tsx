import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import WebView from 'react-native-webview';

import { isWebAppRootUrl, WEB_APP_URL } from '@/constants/web-app';

export default function HomeScreen() {
  const webViewRef = useRef<WebView<object>>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [webViewKey, setWebViewKey] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) {
        return false;
      }

      webViewRef.current?.goBack();
      return true;
    });

    return () => subscription.remove();
  }, [canGoBack]);

  const retry = () => {
    setHasError(false);
    webViewRef.current?.reload();
  };

  const handleShouldStartLoad = (request: { url: string }) => {
    if (!isWebAppRootUrl(request.url)) {
      return true;
    }

    resetToWelcome();
    return false;
  };

  const handleNavigationStateChange = (state: { url: string; canGoBack: boolean }) => {
    setCanGoBack(state.canGoBack);

    if (isWebAppRootUrl(state.url)) {
      resetToWelcome();
    }
  };

  const handleLoadStart = (event: { nativeEvent: { url: string } }) => {
    setHasError(false);

    if (isWebAppRootUrl(event.nativeEvent.url)) {
      resetToWelcome();
    }
  };

  const resetToWelcome = () => {
    router.replace('/mobile/welcome');
    setHasError(false);
    setWebViewKey((key) => key + 1);
  };

  return (
    <View style={styles.container}>
      <WebView<object>
        key={webViewKey}
        ref={webViewRef}
        source={{ uri: WEB_APP_URL }}
        style={styles.webView}
        cacheEnabled
        cacheMode="LOAD_DEFAULT"
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsBackForwardNavigationGestures
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        pullToRefreshEnabled
        nestedScrollEnabled
        overScrollMode="content"
        androidLayerType="hardware"
        setSupportMultipleWindows={false}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#208AEF" />
          </View>
        )}
        onNavigationStateChange={handleNavigationStateChange}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onLoadStart={handleLoadStart}
        onError={() => setHasError(true)}
        onHttpError={() => setHasError(true)}
        onContentProcessDidTerminate={() => webViewRef.current?.reload()}
        onRenderProcessGone={() => webViewRef.current?.reload()}
      />

      {Platform.OS === 'android' && (
        <View
          pointerEvents="none"
          style={[
            styles.statusBarBackground,
            { height: StatusBar.currentHeight ?? 24 },
          ]}
        />
      )}

      {hasError && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Unable to load The Mechanic</Text>
          <Text style={styles.errorDescription}>Check your connection and try again.</Text>
          <Pressable style={styles.retryButton} onPress={retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  webView: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  statusBarBackground: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    zIndex: 10,
    elevation: 10,
    backgroundColor: '#000000',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  errorContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
  },
  errorTitle: {
    marginBottom: 8,
    color: '#111827',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  errorDescription: {
    marginBottom: 24,
    color: '#4B5563',
    fontSize: 16,
    textAlign: 'center',
  },
  retryButton: {
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#208AEF',
  },
  retryText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
