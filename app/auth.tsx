import { useState } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, Alert, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter, Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, Logo } from '@components/base';
import { GoogleButton, AppleButton, EmailAuthForm } from '@components/auth';
import { AuthBackground } from '@components/auth/auth-background';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';

export default function AuthScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signInWithGoogle, signInWithApple, isLoading } = useAuthStore();
  
  const [showEmailForm, setShowEmailForm] = useState(false);

  const handleGoogleSignIn = async () => {
    try {
      const { error } = await signInWithGoogle();
      
      if (error) {
        Alert.alert('couldn\'t sign in with google', error.message);
      }
      // Navigation will happen automatically via _layout.tsx when auth state updates
    } catch (error) {
      console.error('Google sign in error:', error);
      Alert.alert('oops!', 'couldn\'t sign in with google');
    }
  };

  const handleAppleSignIn = async () => {
    try {
      const { error } = await signInWithApple();
      
      if (error) {
        Alert.alert('couldn\'t sign in with apple', error.message);
      } else {
        router.replace('/(tabs)');
      }
    } catch (error) {
      console.error('Apple sign in error:', error);
      Alert.alert('oops!', 'couldn\'t sign in with apple');
    }
  };

  const handleEmailSuccess = (mode: 'signin' | 'signup') => {
    if (mode === 'signup') {
      router.replace('/onboarding');
      return;
    }
    router.replace('/(tabs)');
  };

  return (
    <AuthBackground>
      <SafeAreaView
        style={styles.container}
        edges={['top', 'bottom']}
      >
        <StatusBar style="dark" hidden={false} translucent={false} />
        
        {/* Back Arrow Button - shown when email form is visible */}
        {showEmailForm && (
          <TouchableOpacity
            onPress={() => setShowEmailForm(false)}
            style={[
              styles.backArrowButton,
              { top: insets.top + 12, left: 12 }
            ]}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
        )}

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingTop: 96 }, // Increased for better visual breathing room
            ]}
            contentInsetAdjustmentBehavior="automatic"
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <Logo size="xxl" />
              {showEmailForm && (
                <Text weight="semibold" style={[styles.subtitle, { color: colors.accentPrimary }]}>
                  sign in or create an account
                </Text>
              )}
            </View>

            {!showEmailForm ? (
              <>
                {/* Social Auth Buttons */}
                <View style={styles.socialButtons}>
                  <GoogleButton onPress={handleGoogleSignIn} disabled={isLoading} />
                  <View style={styles.buttonSpacer} />
                  <AppleButton onPress={handleAppleSignIn} disabled={isLoading} />
                </View>

                {/* Divider */}
                <View style={styles.dividerContainer}>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                  <Text style={[styles.dividerText, { color: colors.textSecondary }]}>or</Text>
                  <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                </View>

                {/* Email Option Button */}
                <TouchableOpacity
                  onPress={() => setShowEmailForm(true)}
                  style={[styles.emailButton, { backgroundColor: 'transparent', borderColor: colors.accentPrimary }]}
                  activeOpacity={0.7}
                >
                  <Text weight="semibold" style={[styles.emailButtonText, { color: colors.accentPrimary }]}>
                    continue with email
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <EmailAuthForm onSuccess={handleEmailSuccess} />
            )}

            {/* Terms at end of ScrollView */}
            <View style={styles.termsContainer}>
              <Text size="sm" style={[styles.termsText, { color: colors.textTertiary }]}>
                By continuing, you agree to our{' '}
              </Text>
              <Link href="/settings/terms" asChild>
                <TouchableOpacity activeOpacity={0.7}>
                  <Text size="sm" style={[styles.termsLink, { color: colors.accentPrimary }]}>
                    Terms of Service
                  </Text>
                </TouchableOpacity>
              </Link>
              <Text size="sm" style={[styles.termsText, { color: colors.textTertiary }]}>
                {' '}and{' '}
              </Text>
              <Link href="/settings/privacy" asChild>
                <TouchableOpacity activeOpacity={0.7}>
                  <Text size="sm" style={[styles.termsLink, { color: colors.accentPrimary }]}>
                    Privacy Policy
                  </Text>
                </TouchableOpacity>
              </Link>
            </View>

            {/* Bottom spacer for home indicator */}
            <View style={{ height: insets.bottom + 32 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1 
  },
  keyboardView: { 
    flex: 1 
  },
  scrollView: { 
    flex: 1 
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  appName: { 
    fontSize: 48, 
    lineHeight: 56,  // Prevents font ascender clipping
    marginBottom: 12,
    fontStyle: 'italic',  // Make it italic
    fontFamily: 'DMSans_700Bold',  // Use the bold font from the app
  },
  subtitle: { 
    fontSize: 14, 
    textAlign: 'center', 
    marginTop: 8,
    letterSpacing: -0.5,
  },
  socialButtons: {
    marginBottom: 32,
  },
  buttonSpacer: {
    height: 12,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 16,
    fontSize: 14,
  },
  emailButton: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    marginBottom: 24,
  },
  emailButtonText: {
    fontSize: 16,
  },
  backArrowButton: {
    position: 'absolute',
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  termsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  termsText: {
    lineHeight: 20,
  },
  termsLink: {
    lineHeight: 20,
    textDecorationLine: 'underline',
  },
});