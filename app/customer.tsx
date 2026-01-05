import { Redirect } from 'expo-router';

export default function CustomerScreen() {
  // Müşteri giriş yaptığında tab navigation'a yönlendir
  return <Redirect href="/(tabs)/home" />;
}
