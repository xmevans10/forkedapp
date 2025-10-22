import { useState } from 'react';
import { View, Modal, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '@components/base';
import { useTheme } from '@contexts';
import { GeneratedRecipe } from '@services/recipeGeneration';

interface RemixModalProps {
  recipe: GeneratedRecipe | null;
  isOpen: boolean;
  onClose: () => void;
  onRemix: (changes: string) => void;
}

export const RemixModal = ({ recipe, isOpen, onClose, onRemix }: RemixModalProps) => {
  const { colors } = useTheme();
  const [changes, setChanges] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSendRemix = async () => {
    if (!changes.trim()) return;
    
    setIsSending(true);
    await onRemix(changes);
    setChanges('');
    setIsSending(false);
    onClose();
  };

  const handleClose = () => {
    setChanges('');
    onClose();
  };

  if (!recipe) return null;

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, justifyContent: 'flex-end' }}
        >
          {/* Modal Content */}
          <View style={{
            backgroundColor: colors.background,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: '80%',
          }}>
            {/* Header */}
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 20,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}>
              <View style={{ flex: 1 }}>
                <Text size="lg" weight="bold" style={{ color: colors.text }}>
                  Remix Recipe
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary, marginTop: 4 }}>
                  Describe how you'd like to change this recipe
                </Text>
              </View>
              <TouchableOpacity onPress={handleClose}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Original Recipe Context */}
            <ScrollView style={{ maxHeight: 200 }}>
              <View style={{ 
                padding: 16, 
                margin: 16,
                backgroundColor: colors.backgroundSecondary,
                borderRadius: 12,
                borderLeftWidth: 3,
                borderLeftColor: colors.accentPrimary,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <Ionicons name="restaurant" size={16} color={colors.accentPrimary} />
                  <Text size="sm" weight="medium" style={{ color: colors.accentPrimary, marginLeft: 6 }}>
                    Original Recipe
                  </Text>
                </View>
                <Text size="base" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
                  {recipe.title}
                </Text>
                <Text size="sm" style={{ color: colors.textSecondary }} numberOfLines={2}>
                  {recipe.description}
                </Text>
              </View>
            </ScrollView>

            {/* Suggestions */}
            <View style={{ paddingHorizontal: 16 }}>
              <Text size="xs" weight="medium" style={{ color: colors.textSecondary, marginBottom: 8 }}>
                💡 Try describing changes like:
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    "Make it vegan",
                    "Add more spice",
                    "Reduce cook time",
                    "Make it gluten-free",
                    "Double the servings"
                  ].map((suggestion, index) => (
                    <TouchableOpacity
                      key={index}
                      onPress={() => setChanges(suggestion)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        backgroundColor: colors.backgroundSecondary,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <Text size="sm" style={{ color: colors.text }}>
                        {suggestion}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* Chat Input */}
            <View style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              padding: 16,
              gap: 12,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              marginTop: 16,
            }}>
              <View style={{
                flex: 1,
                backgroundColor: colors.backgroundSecondary,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: changes ? colors.accentPrimary : colors.border,
                paddingHorizontal: 16,
                paddingVertical: 12,
                minHeight: 48,
                maxHeight: 120,
              }}>
                <TextInput
                  value={changes}
                  onChangeText={setChanges}
                  placeholder="Describe your changes..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  style={{
                    color: colors.text,
                    fontSize: 16,
                    maxHeight: 96,
                  }}
                />
              </View>
              
              <TouchableOpacity
                onPress={handleSendRemix}
                disabled={!changes.trim() || isSending}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: changes.trim() ? colors.accentPrimary : colors.backgroundSecondary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isSending ? (
                  <Ionicons name="hourglass-outline" size={24} color={colors.background} />
                ) : (
                  <Ionicons 
                    name="arrow-up" 
                    size={24} 
                    color={changes.trim() ? colors.background : colors.textSecondary} 
                  />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};


