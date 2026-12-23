import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import { initializeDatabase } from '@/db/database';
import { DATABASE_NAME } from '@/db/schema';
import { AppStateProvider } from '@/store/AppState';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <Suspense
      fallback={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator />
        </View>
      }>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase} useSuspense>
        <AppStateProvider>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerTitleStyle: { fontWeight: '800' },
              headerBackTitle: 'Back',
            }}>
            <Stack.Screen name="index" options={{ title: 'Jobs' }} />
            <Stack.Screen name="jobs/new" options={{ title: 'New job' }} />
            <Stack.Screen name="jobs/[id]/index" options={{ title: 'Job' }} />
            <Stack.Screen name="jobs/[id]/edit" options={{ title: 'Edit job' }} />
            <Stack.Screen name="jobs/[id]/quote" options={{ title: 'Quote' }} />
            <Stack.Screen name="jobs/[id]/ai-draft" options={{ title: 'AI quote draft' }} />
            <Stack.Screen name="jobs/[id]/change/new" options={{ title: 'Change order' }} />
            <Stack.Screen name="jobs/[id]/change/[changeId]" options={{ title: 'Change order' }} />
            <Stack.Screen name="jobs/[id]/sign/[changeId]" options={{ title: 'Customer signature' }} />
            <Stack.Screen name="price-list" options={{ title: 'Price list' }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          </Stack>
        </AppStateProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
