import { DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppCanvas } from '@/components/AppCanvas';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { Icon } from '@/components/Icon';
import { ToastHost } from '@/components/ToastHost';
import { Colors } from '@/constants/theme';
import { initializeDatabase } from '@/db/database';
import { DATABASE_NAME } from '@/db/schema';
import { useTheme } from '@/hooks/use-theme';
import { AppStateProvider } from '@/store/AppState';

SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
    card: 'transparent',
  },
};

function AppStack() {
  const theme = useTheme();
  return (
    <ThemeProvider value={navigationTheme}>
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: 'transparent' },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
        headerBackTitle: 'Back',
        headerLeft: ({ canGoBack, tintColor }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() => (canGoBack ? router.back() : router.replace('/'))}
            style={{
              minWidth: 48,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: 4,
            }}>
            <Icon name="chevron-back" size={24} color={typeof tintColor === 'string' ? tintColor : theme.text} />
          </Pressable>
        ),
        contentStyle: { backgroundColor: 'transparent' },
        animation: 'none',
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="proof" options={{ headerShown: false }} />
      <Stack.Screen name="price-list" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ headerShown: false }} />
      <Stack.Screen name="jobs/new" options={{ title: 'New job' }} />
      <Stack.Screen name="jobs/[id]/index" options={{ title: 'Job' }} />
      <Stack.Screen name="jobs/[id]/edit" options={{ title: 'Edit job' }} />
      <Stack.Screen name="jobs/[id]/quote" options={{ title: 'Quote' }} />
      <Stack.Screen name="jobs/[id]/ai-draft" options={{ title: 'Quote draft' }} />
      <Stack.Screen name="jobs/[id]/change/new" options={{ title: 'Change order' }} />
      <Stack.Screen name="jobs/[id]/change/[changeId]" options={{ title: 'Change order' }} />
      <Stack.Screen name="jobs/[id]/sign/[changeId]" options={{ title: 'Customer signature' }} />
      <Stack.Screen name="jobs/[id]/sign-quote" options={{ title: 'Quote signature' }} />
      <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
    </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }
    const style = document.createElement('style');
    style.setAttribute('data-siteproof-focus', 'true');
    style.textContent = [
      'input:focus:not(:focus-visible), textarea:focus:not(:focus-visible) { outline: none !important; box-shadow: none !important; }',
      'input:focus-visible, textarea:focus-visible, [role="button"]:focus-visible, [role="switch"]:focus-visible, a:focus-visible { outline: 2px solid #1D4ED8 !important; outline-offset: 2px; }',
      '[role="switch"], [role="switch"] * { transition: none !important; animation: none !important; }',
      'html, body, #root, #root > div { background-color: transparent !important; }',
    ].join('\n');
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, []);

  return (
    <Suspense
      fallback={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.light.canvasMid }}>
          <ActivityIndicator color={Colors.light.accent} />
        </View>
      }>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <AppCanvas>
          <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase} useSuspense>
            <AppStateProvider>
              <AppErrorBoundary>
                <StatusBar style="dark" />
                <View style={{ flex: 1 }}>
                  <AppStack />
                  <ToastHost />
                </View>
              </AppErrorBoundary>
            </AppStateProvider>
          </SQLiteProvider>
        </AppCanvas>
      </GestureHandlerRootView>
    </Suspense>
  );
}
