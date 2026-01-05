import { Stack } from "expo-router";
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="index" />
        <Stack.Screen name="register" />
        <Stack.Screen name="customer" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(owner-tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="owner" />
        <Stack.Screen name="create-order" />
        <Stack.Screen name="orders" />
        <Stack.Screen name="owner-orders" />
      </Stack>
    </SafeAreaProvider>
  );
}
