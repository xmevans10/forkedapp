import { View, Modal, TouchableOpacity, StyleSheet, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import * as Sharing from 'expo-sharing';
import { RecipeAnalytics } from '@utils/analytics';

interface ProfileShareSheetProps {
  visible: boolean;
  onClose: () => void;
  profileUser: {
    username: string;
    display_name?: string | null;
  };
  shareUrl: string;
  shareText: string;
}

export function ProfileShareSheet({
  visible,
  onClose,
  profileUser,
  shareUrl,
  shareText,
}: ProfileShareSheetProps) {
  const { colors } = useTheme();

  const handleShareViaApps = async () => {
    try {
      RecipeAnalytics.trackShareProfile(profileUser.username);
      
      if (Platform.OS === 'ios') {
        // iOS: Use native share sheet
        const { Share } = require('react-native');
        await Share.share({
          url: shareUrl,
          message: shareText,
        });
      } else {
        // Android: Use expo-sharing for better compatibility
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(shareUrl, {
            mimeType: 'text/plain',
            dialogTitle: `Share ${profileUser.display_name || profileUser.username}'s Profile`,
          });
        } else {
          // Fallback to React Native Share
          const { Share } = require('react-native');
          await Share.share({
            message: `${shareText}\n\n${shareUrl}`,
            title: `Share ${profileUser.display_name || profileUser.username}'s Profile`,
          });
        }
      }
      
      onClose();
    } catch (error) {
      console.error('Error sharing profile:', error);
      Alert.alert('Error', 'Failed to share profile. Please try again.');
    }
  };

  const handleCopyLink = async () => {
    try {
      RecipeAnalytics.trackShareProfile(profileUser.username);
      
      // Use React Native Share API for copying (works on both iOS and Android)
      // Share API allows users to copy from the share sheet
      const { Share } = require('react-native');
      await Share.share({
        message: shareUrl,
        title: 'Copy Profile Link',
      });
      onClose();
    } catch (error) {
      console.error('Error copying link:', error);
      Alert.alert('Error', 'Failed to copy link. Please try again.');
    }
  };

  const handleViewOnWeb = () => {
    RecipeAnalytics.trackShareProfile(profileUser.username);
    
    // Open in browser using expo-linking
    const { openURL } = require('expo-linking');
    openURL(shareUrl).catch((error: Error) => {
      console.error('Error opening URL:', error);
      Alert.alert('Error', 'Failed to open profile in browser.');
    });
    
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      transparent={false}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton} accessible accessibilityLabel="Close share sheet">
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text, flex: 1, textAlign: 'center' }}>
            Share Profile
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Share Options */}
        <View style={styles.content}>
          {/* Share via Apps */}
          <TouchableOpacity
            style={[styles.option, { borderBottomColor: colors.border }]}
            onPress={handleShareViaApps}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Share via apps"
          >
            <View style={styles.optionContent}>
              <View style={[styles.iconContainer, { backgroundColor: `${colors.brandPrimaryDark}20` }]}>
                <Ionicons name="share-outline" size={24} color={colors.brandPrimaryDark} />
              </View>
              <View style={styles.optionText}>
                <Text size="base" weight="medium" style={{ color: colors.text }}>
                  Share via Apps
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary, marginTop: 2 }}>
                  Share to social media, messages, and more
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Copy Link */}
          <TouchableOpacity
            style={[styles.option, { borderBottomColor: colors.border }]}
            onPress={handleCopyLink}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Copy profile link"
          >
            <View style={styles.optionContent}>
              <View style={[styles.iconContainer, { backgroundColor: `${colors.brandPrimaryDark}20` }]}>
                <Ionicons name="copy-outline" size={24} color={colors.brandPrimaryDark} />
              </View>
              <View style={styles.optionText}>
                <Text size="base" weight="medium" style={{ color: colors.text }}>
                  Copy Link
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary, marginTop: 2 }}>
                  Copy profile URL to clipboard
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* View on Web */}
          <TouchableOpacity
            style={styles.option}
            onPress={handleViewOnWeb}
            accessible
            accessibilityRole="button"
            accessibilityLabel="View profile on web"
          >
            <View style={styles.optionContent}>
              <View style={[styles.iconContainer, { backgroundColor: `${colors.brandPrimaryDark}20` }]}>
                <Ionicons name="globe-outline" size={24} color={colors.brandPrimaryDark} />
              </View>
              <View style={styles.optionText}>
                <Text size="base" weight="medium" style={{ color: colors.text }}>
                  View on Web
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary, marginTop: 2 }}>
                  Open profile in browser
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingTop: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    justifyContent: 'space-between',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  optionText: {
    flex: 1,
  },
});
