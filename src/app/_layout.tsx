import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/lib/theme';

export default function Layout() {
  const t = useTheme();
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: t.bg },
          headerTintColor: t.accent,
          headerTitleStyle: { color: t.text },
          headerLargeTitleStyle: { color: t.text },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Snow Forecast', headerLargeTitleEnabled: true }} />
        <Stack.Screen name="resort/[id]" options={{ title: '' }} />
      </Stack>
    </>
  );
}
