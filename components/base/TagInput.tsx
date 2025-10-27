import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, TextInput as RNTextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { useTheme } from '@contexts';

interface TagInputProps {
  label: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  maxTags?: number;
  maxLength?: number;
  placeholder?: string;
}

export function TagInput({
  label,
  tags,
  onChange,
  maxTags = 10,
  maxLength = 50,
  placeholder = 'Add a tag',
}: TagInputProps) {
  const { colors } = useTheme();
  const [inputValue, setInputValue] = useState('');
  const [showInput, setShowInput] = useState(false);

  const handleAddTag = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !tags.includes(trimmed) && tags.length < maxTags) {
      onChange([...tags, trimmed]);
      setInputValue('');
      setShowInput(false);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onChange(tags.filter(tag => tag !== tagToRemove));
  };

  const canAddMore = tags.length < maxTags;

  return (
    <View>
      <View style={styles.header}>
        <Text size="sm" weight="medium" style={{ color: colors.text }}>
          {label}
        </Text>
        {tags.length > 0 && (
          <Text size="xs" style={{ color: colors.textSecondary }}>
            {tags.length} / {maxTags}
          </Text>
        )}
      </View>

      {/* Existing Tags */}
      {tags.length > 0 && (
        <View style={styles.tagsContainer}>
          {tags.map(tag => (
            <View key={tag} style={styles.tagWrapper}>
              <View style={[styles.tag, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
                <Text size="sm" style={{ color: colors.text }}>{tag}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleRemoveTag(tag)}
                style={[styles.removeButton, { backgroundColor: colors.error }]}
              >
                <Ionicons name="close" size={12} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Add Tag Input */}
      {showInput ? (
        <View style={styles.inputContainer}>
          <RNTextInput
            value={inputValue}
            onChangeText={setInputValue}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            style={[
              styles.textInput,
              {
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border,
                color: colors.text,
              }
            ]}
            maxLength={maxLength}
            autoFocus
            onSubmitEditing={handleAddTag}
            returnKeyType="done"
          />
          <View style={styles.inputButtons}>
            <TouchableOpacity
              onPress={() => {
                setShowInput(false);
                setInputValue('');
              }}
              style={[styles.inputButton, { backgroundColor: colors.backgroundSecondary }]}
            >
              <Text size="sm" weight="medium" style={{ color: colors.text }}>
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleAddTag}
              style={[
                styles.inputButton,
                { backgroundColor: colors.accentPrimary },
                !inputValue.trim() && { opacity: 0.5 }
              ]}
              disabled={!inputValue.trim()}
            >
              <Text size="sm" weight="medium" style={{ color: colors.background }}>
                Add
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : canAddMore ? (
        <TouchableOpacity
          onPress={() => setShowInput(true)}
          style={[styles.addButton, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.accentPrimary} />
          <Text size="sm" weight="medium" style={{ color: colors.accentPrimary, marginLeft: 8 }}>
            Add Tag
          </Text>
        </TouchableOpacity>
      ) : (
        <Text size="xs" style={{ color: colors.textSecondary, marginTop: 8 }}>
          Maximum {maxTags} tags reached
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  tagWrapper: {
    position: 'relative',
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  inputContainer: {
    marginTop: 8,
  },
  textInput: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 14,
    marginBottom: 8,
  },
  inputButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  inputButton: {
    flex: 1,
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
