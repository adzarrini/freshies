import { useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '@/lib/theme';

export default function Layout() {
  const t = useTheme();
  const dark = useColorScheme() === 'dark';
  const base = dark ? DarkTheme : DefaultTheme;
  // The navigation theme colors the header and screen background on iOS, Android and web.
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: t.bg, card: t.card, text: t.text, border: t.line, primary: t.accent },
  };
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ contentStyle: { backgroundColor: t.bg }, headerTintColor: t.accent, headerTitleStyle: { color: t.text } }}>
        <Stack.Screen name="index" options={{ title: 'Snow Forecast', headerLargeTitleEnabled: true }} />
        <Stack.Screen name="resort/[id]" options={{ title: '' }} />
      </Stack>
    </ThemeProvider>
  );
}
