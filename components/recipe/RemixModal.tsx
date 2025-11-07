import React, { useState } from 'react';
import { View, Modal, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';

interface RemixModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (changes: string) => void;
  recipe: {
    id: string;
    title: string;
    description?: string;
    style?: string;
  } | null;
}

export const RemixModal: React.FC<RemixModalProps> = ({
  visible,
  onClose,
  onSubmit,
  recipe,
}) => {
  const { colors } = useTheme();
  const [changes, setChanges] = useState('');

  const handleSubmit = () => {
    if (!changes.trim()) {
      Alert.alert('Required', 'Please describe what changes you want to make to this recipe.');
      return;
    }

    onSubmit(changes.trim());
    setChanges(''); // Reset for next time
  };

  const handleClose = () => {
    setChanges(''); // Reset when closing
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="semibold" style={{ color: colors.text }}>
            Remix Recipe
          </Text>
          <View style={styles.placeholder} />
        </View>

        {/* Content */}
        <View style={styles.content}>
          {/* Original Recipe Context */}
          {recipe && (
            <View style={[styles.recipeContext, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Ionicons name="restaurant" size={16} color={colors.textSecondary} />
                <Text size="sm" weight="medium" style={{ color: colors.textSecondary }}>
                  Original Recipe
                </Text>
              </View>
              <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 4 }}>
                {recipe.title}
              </Text>
              {recipe.description && (
                <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic' }}>
                  {recipe.description}
                </Text>
              )}
              {recipe.style && (
                <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic' }}>
                  {recipe.style} style
                </Text>
              )}
            </View>
          )}

          {/* Instructions */}
          <View style={styles.instructions}>
            <Text size="base" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              What changes would you like to make?
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary, lineHeight: 20 }}>
              Describe how you want to modify this recipe. For example: "Make it vegetarian", "Add more spice", "Reduce cooking time", etc.
            </Text>
          </View>

          {/* Text Input */}
          <View style={styles.inputContainer}>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.backgroundSecondary,
                  borderColor: colors.border,
                  color: colors.text,
                }
              ]}
              placeholder="Describe your changes..."
              placeholderTextColor={colors.textSecondary}
              value={changes}
              onChangeText={setChanges}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoFocus
            />
          </View>
        </View>

        {/* Footer */}
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button
            variant="secondary"
            onPress={handleClose}
            style={styles.cancelButton}
          >
            Cancel
          </Button>
          <Button
            onPress={handleSubmit}
            style={styles.submitButton}
            disabled={!changes.trim()}
          >
            Create Remix
          </Button>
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  placeholder: {
    width: 32,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  recipeContext: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
  },
  instructions: {
    marginBottom: 20,
  },
  inputContainer: {
    flex: 1,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 120,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  cancelButton: {
    flex: 1,
  },
  submitButton: {
    flex: 1,
  },
});