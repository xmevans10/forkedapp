import { View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

export default function SupportScreen() {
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
            Help & Support
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => {
                Alert.alert(
                  'Help & Support',
                  'Need help? Here are some common questions:\n\n• How to create recipes: Go to the Create tab (+ button), describe what you want to cook, select a style (Italian, Asian, etc.), and tap Generate Recipe\n• How to save recipes: Tap the bookmark icon on any recipe card to add it to your cookbook\n• How to like recipes: Tap the heart icon on any recipe - it will turn red when liked\n• How to remix recipes: Open any recipe, tap the branch icon, and describe how you want to modify it\n• How to search: Use the search bar in the home feed or cookbook to find specific recipes\n• How to follow users: Visit someone\'s profile and tap the Follow button\n• How to edit your profile: Go to Settings > Account to update your display name, username, and bio\n\nFor more help, visit our website or contact support.',
                  [{ text: 'OK' }]
                );
              }}
            >
              <Ionicons name="help-circle-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                Help & Support
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => {
                Alert.alert(
                  'About Forked',
                  'Forked - AI Recipe Generator\nVersion 1.0.0\n\nCreate delicious recipes with the power of AI. Generate, customize, and share your culinary creations.\n\nMade with ❤️ for food lovers everywhere.',
                  [{ text: 'OK' }]
                );
              }}
            >
              <Ionicons name="information-circle-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                About
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 20 }}
              onPress={() => {
                Alert.alert(
                  'Privacy Policy',
                  'Your privacy is important to us.\n\nWe collect minimal data to provide recipe generation services. Your recipes and personal information are stored securely.\n\nWe do not share your data with third parties without consent.\n\nFor full details, visit our privacy policy page.',
                  [{ text: 'OK' }]
                );
              }}
            >
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                Privacy Policy
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
