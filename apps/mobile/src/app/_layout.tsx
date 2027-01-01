import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { I18nManager, StatusBar } from 'react-native';
import { initializeLocalDatabase } from '../database/local-database';

I18nManager.allowRTL(true);

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="quran-journey.db" onInit={initializeLocalDatabase}>
      <StatusBar barStyle="dark-content" />
      <Stack screenOptions={{ headerShown: false }} />
    </SQLiteProvider>
  );
}
