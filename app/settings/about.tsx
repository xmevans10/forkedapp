import { View, ScrollView, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function AboutScreen() {
  const { colors } = useTheme();

  const handleBack = () => {
    router.back();
  };

  const openLink = (url: string, title: string) => {
    // Placeholder - in production these would be real URLs
    Linking.openURL(url).catch(() => {
      console.log(`Would open: ${title}`);
    });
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
            About
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* App Version */}
            <View style={[styles.section, { backgroundColor: colors.backgroundSecondary }]}>
              <View style={{ alignItems: 'center' }}>
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 20,
                    backgroundColor: colors.accentPrimary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 16,
                  }}
                >
                  <Ionicons name="restaurant" size={40} color={colors.background} />
                </View>
                <Text size="xl" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
                  Forked
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary }}>
                  Version 1.0.0
                </Text>
              </View>
            </View>

            {/* Legal & Policies */}
            <Text size="xs" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12, marginTop: 24 }}>
              LEGAL & POLICIES
            </Text>

            <TouchableOpacity
              style={[styles.linkItem, { backgroundColor: colors.backgroundSecondary }]}
              onPress={() => openLink('https://forkedapp.com/privacy', 'Privacy Policy')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                  Privacy Policy
                </Text>
              </View>
              <Ionicons name="open-outline" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.linkItem, { backgroundColor: colors.backgroundSecondary, marginTop: 12 }]}
              onPress={() => openLink('https://forkedapp.com/terms', 'Terms of Service')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="document-text-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                  Terms of Service
                </Text>
              </View>
              <Ionicons name="open-outline" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.linkItem, { backgroundColor: colors.backgroundSecondary, marginTop: 12 }]}
              onPress={() => openLink('https://forkedapp.com/licenses', 'Open Source Licenses')}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <Ionicons name="code-slash-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="semibold" style={{ color: colors.text }}>
                  Open Source Licenses
                </Text>
              </View>
              <Ionicons name="open-outline" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Developer Info */}
            <Text size="xs" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12, marginTop: 24 }}>
              DEVELOPER
            </Text>

            <View style={[styles.infoBox, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
                  Forked - AI Recipe Remixing
                </Text>
                <Text size="xs" style={{ color: colors.textSecondary, lineHeight: 18 }}>
                  Create, discover, and remix recipes with AI-powered suggestions. Share your culinary creations with a community of food enthusiasts.
                </Text>
                <Text size="xs" style={{ color: colors.textSecondary, marginTop: 12 }}>
                  © 2025 Forked App. All rights reserved.
                </Text>
              </View>
            </View>

            {/* Attribution */}
            <View style={{ paddingVertical: 24, alignItems: 'center' }}>
              <Text size="xs" style={{ color: colors.textTertiary, textAlign: 'center' }}>
                Made with ❤️ for food lovers everywhere
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  section: {
    padding: 20,
    borderRadius: 12,
    marginTop: 8,
  },
  linkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  infoBox: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
});

