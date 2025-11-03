import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function PrivacyScreen() {
  const { colors } = useTheme();

  const handleBack = () => {
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            Privacy Policy
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20, paddingBottom: 32 }}>
            <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 20 }}>
              Last updated: October 31, 2025
            </Text>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                1. Information We Collect
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginBottom: 8 }}>
                We collect information you provide directly to us, information we obtain automatically when you use our services, and information from third-party sources.
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginLeft: 16 }}>
                • Account information (name, email, profile picture){'\n'}
                • Content you create and share (recipes, comments, photos){'\n'}
                • Usage data and device information{'\n'}
                • Location information (with your permission){'\n'}
                • Information from third-party services (Google, Apple sign-in)
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                2. How We Use Your Information
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                We use the information we collect to provide, maintain, and improve our services, process transactions, send communications, and personalize your experience. Specifically, we may use your information to:
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginLeft: 16, marginTop: 8 }}>
                • Create and manage your account{'\n'}
                • Provide AI-powered recipe suggestions and remixing{'\n'}
                • Connect you with other users in the community{'\n'}
                • Send you important updates and notifications{'\n'}
                • Analyze usage patterns to improve our app{'\n'}
                • Provide customer support
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                3. Information Sharing
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginBottom: 8 }}>
                We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except as described in this policy:
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginLeft: 16 }}>
                • With service providers who assist our operations{'\n'}
                • When required by law or to protect our rights{'\n'}
                • In connection with a business transfer{'\n'}
                • With your explicit consent{'\n'}
                • Publicly visible information you choose to share (recipes, profile)
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                4. Data Security
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                We implement appropriate technical and organizational security measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. However, no method of transmission over the internet or electronic storage is 100% secure, and we cannot guarantee absolute security.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                5. AI and Content Processing
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                When you use our AI features to generate or remix recipes, your input data may be processed by third-party AI services. We only share the minimum necessary information required for these services to function, and we do not store your AI interactions for purposes other than providing the service.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                6. Your Rights and Choices
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                Depending on your location, you may have certain rights regarding your personal information, including:
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginLeft: 16, marginTop: 8 }}>
                • Access to your personal information{'\n'}
                • Correction of inaccurate information{'\n'}
                • Deletion of your personal information{'\n'}
                • Data portability{'\n'}
                • Opt-out of certain data processing{'\n'}
                • Control over cookie preferences
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                7. Children's Privacy
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                Our service is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13. If we become aware that we have collected personal information from a child under 13, we will take steps to delete such information.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                8. International Data Transfers
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                Your information may be transferred to and processed in countries other than your own. We ensure appropriate safeguards are in place to protect your personal information when it is transferred internationally.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                9. Changes to This Privacy Policy
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date. We encourage you to review this Privacy Policy periodically.
              </Text>
            </View>

            <View style={{ marginBottom: 32 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                10. Contact Us
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                If you have any questions about this Privacy Policy or our data practices, please contact us at privacy@forkedapp.com.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}




