import { useState } from 'react';
import { View, TouchableOpacity, Image, Text as RNText } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';

interface Author {
  username?: string;
  display_name?: string;
  avatar_url?: string;
}

interface RecipeInfoProps {
  title: string;
  caption?: string;
  description?: string;
  prompt?: string;
  author: Author;
  onAuthorPress: () => void;
}

export function RecipeInfo({
  title,
  caption,
  description,
  prompt,
  author,
  onAuthorPress,
}: RecipeInfoProps) {
  const { colors } = useTheme();
  const [showPrompt, setShowPrompt] = useState(false);

  // Check if this is a gruel recipe (bad prompt fallback)
  const isGruelRecipe =
    title?.toLowerCase().includes('gruel') ||
    description?.toLowerCase().includes('bad prompt detected');

  // Show prompt if it exists, has content, and is not a gruel recipe
  const shouldShowPrompt =
    prompt && String(prompt).trim().length > 0 && !isGruelRecipe;

  return (
    <View style={{ paddingHorizontal: 24, paddingTop: 24 }}>
      <Text size="xxl" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
        {title.toLowerCase()}
      </Text>
      {caption && (
        <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic', marginBottom: 12 }}>
          "{caption}"
        </Text>
      )}
      <Text size="base" style={{ color: colors.textSecondary, fontStyle: 'italic', marginBottom: 20 }}>
        {description}
      </Text>
      
      {shouldShowPrompt && (
        <View style={{ marginBottom: 16 }}>
          <TouchableOpacity
            onPress={() => setShowPrompt(!showPrompt)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: showPrompt ? 8 : 0,
            }}
            activeOpacity={0.7}
          >
            <Ionicons
              name={showPrompt ? 'chevron-down' : 'chevron-forward'}
              size={16}
              color={colors.textSecondary}
              style={{ marginRight: 6 }}
            />
            <Text size="sm" style={{ color: colors.textSecondary }}>
              original prompt
            </Text>
          </TouchableOpacity>
          {showPrompt && (
            <RNText style={{ 
              fontSize: 13, 
              color: colors.textSecondary, 
              fontStyle: 'italic',
              lineHeight: 18,
              paddingLeft: 22,
            }}>
              {String(prompt).trim()}
            </RNText>
          )}
        </View>
      )}

      {/* Author Info */}
      {author?.username && author.username !== 'you' && (
        <TouchableOpacity
          onPress={onAuthorPress}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 8,
            marginBottom: 8,
          }}
          activeOpacity={0.7}
        >
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.backgroundSecondary,
              marginRight: 8,
              overflow: 'hidden',
            }}
          >
            {author.avatar_url ? (
              <Image
                source={{ uri: author.avatar_url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Text size="sm" weight="semibold" style={{ color: colors.textSecondary }}>
                  {author.display_name?.[0]?.toUpperCase() || '?'}
                </Text>
              </View>
            )}
          </View>
          <Text size="sm" weight="medium" style={{ color: colors.text }}>
            by {author.display_name}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
