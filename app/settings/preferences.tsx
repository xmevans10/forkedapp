import { View, ScrollView, TouchableOpacity, Alert, Modal, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';

type ThemeOption = 'light' | 'dark' | 'auto';

export default function PreferencesScreen() {
  const { colors, theme, setTheme, isSystemTheme, setSystemTheme } = useTheme();
  const [showThemeModal, setShowThemeModal] = useState(false);

  const handleBack = () => {
    router.back();
  };

  const currentThemeOption: ThemeOption = isSystemTheme ? 'auto' : theme;

  const handleThemeSelect = async (option: ThemeOption) => {
    if (option === 'auto') {
      await setSystemTheme(true);
    } else {
      await setTheme(option);
    }
    setShowThemeModal(false);
  };

  const getThemeLabel = (option: ThemeOption) => {
    switch (option) {
      case 'light':
        return 'Light';
      case 'dark':
        return 'Dark';
      case 'auto':
        return 'Auto (System)';
    }
  };

  const getThemeIcon = (option: ThemeOption) => {
    switch (option) {
      case 'light':
        return 'sunny';
      case 'dark':
        return 'moon';
      case 'auto':
        return 'phone-portrait-outline';
    }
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
            Preferences
          </Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 20 }}>
            {/* Appearance Section */}
            <Text size="xs" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12, marginTop: 8 }}>
              APPEARANCE
            </Text>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => setShowThemeModal(true)}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="color-palette-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
                <Text size="sm" weight="bold" style={{ color: colors.text }}>
                  Theme
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text size="sm" style={{ color: colors.textSecondary, marginRight: 8 }}>
                  {getThemeLabel(currentThemeOption)}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>

            {/* Notifications Section */}
            <Text size="xs" weight="semibold" style={{ color: colors.textSecondary, marginBottom: 12, marginTop: 20 }}>
              NOTIFICATIONS
            </Text>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingHorizontal: 16, backgroundColor: colors.backgroundSecondary, borderRadius: 8, marginBottom: 12 }}
              onPress={() => {
                Alert.alert(
                  'Notifications',
                  'Push notifications are enabled for:\n\n• New recipe likes\n• New followers\n• Recipe comments\n\nYou can manage these in your device settings.',
                  [{ text: 'OK' }]
                );
              }}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} style={{ marginRight: 12 }} />
              <Text size="sm" weight="bold" style={{ color: colors.text }}>
                Notifications
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>

      {/* Theme Selection Modal */}
      <Modal
        visible={showThemeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowThemeModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowThemeModal(false)}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 20 }}>
              Choose Theme
            </Text>

            {(['light', 'dark', 'auto'] as ThemeOption[]).map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.themeOption,
                  {
                    backgroundColor: currentThemeOption === option ? colors.accentPrimary + '20' : 'transparent',
                    borderColor: currentThemeOption === option ? colors.accentPrimary : colors.border,
                  },
                ]}
                onPress={() => handleThemeSelect(option)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View
                    style={[
                      styles.iconContainer,
                      {
                        backgroundColor: currentThemeOption === option ? colors.accentPrimary : colors.backgroundSecondary,
                      },
                    ]}
                  >
                    <Ionicons
                      name={getThemeIcon(option)}
                      size={24}
                      color={currentThemeOption === option ? colors.background : colors.text}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text size="base" weight="semibold" style={{ color: colors.text }}>
                      {getThemeLabel(option)}
                    </Text>
                    {option === 'auto' && (
                      <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                        Matches your device settings
                      </Text>
                    )}
                  </View>
                </View>
                {currentThemeOption === option && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.accentPrimary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
  },
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
});
