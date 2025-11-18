import React from 'react';
import { View, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { ReviewList } from './ReviewList';

interface ReviewsModalProps {
  visible: boolean;
  onClose: () => void;
  recipeId: string;
}

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  visible,
  onClose,
  recipeId,
}) => {
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text, flex: 1, textAlign: 'center' }}>
            Reviews
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Reviews Content */}
        <View style={styles.content}>
          <ReviewList
            recipeId={recipeId}
            showSummary={true}
            maxReviews={50} // Show more in modal
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
};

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
    flex: 1,
  },
});
