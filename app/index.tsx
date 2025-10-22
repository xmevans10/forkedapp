import { Redirect } from 'expo-router';
import { useAuthStore } from '@stores';
import { View, ActivityIndicator } from 'react-native';
import { useTheme } from '@contexts';

export default function Index() {
  const { isAuthenticated, isInitialized } = useAuthStore();
  const { colors } = useTheme();

  // Show loading while checking auth state
  if (!isInitialized) {
    return (
      <View style={{ 
        flex: 1, 
        alignItems: 'center', 
        justifyContent: 'center',
        backgroundColor: colors.background 
      }}>
        <ActivityIndicator size="large" color={colors.accentPrimary} />
      </View>
    );
  }

  // Redirect based on auth state
  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href="/auth" />;
}

