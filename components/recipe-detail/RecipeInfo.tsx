import { View, TouchableOpacity, Image } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface Author {
  username?: string;
  display_name?: string;
  avatar_url?: string;
}

interface RecipeInfoProps {
  title: string;
  caption?: string;
  description?: string;
  author: Author;
  onAuthorPress: () => void;
}

export function RecipeInfo({
  title,
  caption,
  description,
  author,
  onAuthorPress,
}: RecipeInfoProps) {
  const { colors } = useTheme();

  return (
    <View style={{ paddingHorizontal: 24, paddingTop: 24 }}>
      <Text size="xxl" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
        {title.toLowerCase()}
      </Text>
      {caption && (
        <Text size="sm" style={{ color: colors.textSecondary, fontStyle: 'italic', marginBottom: 8 }}>
          "{caption}"
        </Text>
      )}
      <Text size="base" style={{ color: colors.textSecondary, fontStyle: 'italic', marginBottom: 16 }}>
        {description}
      </Text>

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
