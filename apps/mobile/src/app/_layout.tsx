import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { I18nManager, StatusBar } from 'react-native';
import { initializeLocalDatabase } from '../database/local-database';
import { ReadingSyncRunner } from './reading-sync-runner';

I18nManager.allowRTL(true);

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="quran-journey.db" onInit={initializeLocalDatabase}>
      <ReadingSyncRunner />
      <StatusBar barStyle="dark-content" />
      <Stack screenOptions={{ headerShown: false }} />
    </SQLiteProvider>
  );
}
