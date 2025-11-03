import { View, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function TermsScreen() {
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
            Terms of Service
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20, paddingBottom: 32 }}>
            <Text size="xs" style={{ color: colors.textSecondary, marginBottom: 20 }}>
              Last updated: October 31, 2025
            </Text>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                1. Acceptance of Terms
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                By accessing and using Forked ("the App"), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                2. Use License
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginBottom: 8 }}>
                Permission is granted to temporarily use the App for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginLeft: 16 }}>
                • Modify or copy the materials{'\n'}
                • Use the materials for any commercial purpose or for any public display{'\n'}
                • Attempt to decompile or reverse engineer any software contained in the App{'\n'}
                • Remove any copyright or other proprietary notations from the materials
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                3. User Accounts
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                When you create an account with us, you must provide information that is accurate, complete, and current at all times. You are responsible for safeguarding the password and for all activities that occur under your account. You agree not to disclose your password to any third party.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                4. Content and Conduct
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22, marginBottom: 8 }}>
                Our App allows you to post, link, store, share and otherwise make available certain information, text, graphics, or other material. You are responsible for content that you post to the App, including its legality, reliability, and appropriateness.
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                By posting content to the App, you grant us the right and license to use, modify, publicly perform, publicly display, reproduce, and distribute such content on and through the App.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                5. Prohibited Uses
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                You may not use our App: for any unlawful purpose or to solicit others to perform unlawful acts; to violate any international, federal, provincial, or state regulations, rules, laws, or local ordinances; to infringe upon or violate our intellectual property rights or the intellectual property rights of others; to harass, abuse, insult, harm, defame, slander, disparage, intimidate, or discriminate; to submit false or misleading information; to upload or transmit viruses or any other type of malicious code; or to spam, phish, pharm, pretext, spider, crawl, or scrape.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                6. Intellectual Property Rights
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                The App and its original content, features, and functionality are and will remain the exclusive property of Forked and its licensors. The App is protected by copyright, trademark, and other laws. Our trademarks and trade dress may not be used in connection with any product or service without our prior written consent.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                7. Termination
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                We may terminate or suspend your account and bar access to the App immediately, without prior notice or liability, under our sole discretion, for any reason whatsoever and without limitation, including but not limited to a breach of the Terms.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                8. Limitation of Liability
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                In no event shall Forked, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from your use of the App.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                9. Governing Law
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                These Terms shall be interpreted and governed by the laws of the jurisdiction in which Forked operates, without regard to its conflict of law provisions. Our failure to enforce any right or provision of these Terms will not be considered a waiver of those rights.
              </Text>
            </View>

            <View style={{ marginBottom: 24 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                10. Changes to Terms
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will try to provide at least 30 days notice prior to any new terms taking effect. What constitutes a material change will be determined at our sole discretion.
              </Text>
            </View>

            <View style={{ marginBottom: 32 }}>
              <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 12 }}>
                11. Contact Information
              </Text>
              <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 22 }}>
                If you have any questions about these Terms of Service, please contact us at legal@forkedapp.com.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}




