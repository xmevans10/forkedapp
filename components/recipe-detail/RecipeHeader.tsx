import { View, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';

interface RecipeHeaderProps {
  imageUrl?: string;
  onBackPress: () => void;
  onActionMenuPress: () => void;
  isOwner: boolean;
}

export function RecipeHeader({
  imageUrl,
  onBackPress,
  onActionMenuPress,
  isOwner,
}: RecipeHeaderProps) {
  const { colors } = useTheme();

  return (
    <View style={{ position: 'relative', width: '100%', aspectRatio: 1 }}>
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
        />
      ) : (
        <View
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: colors.backgroundSecondary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="image-outline" size={48} color={colors.textTertiary} />
        </View>
      )}

      {/* Back Button */}
      <TouchableOpacity
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 2,
          elevation: 2,
        }}
        onPress={onBackPress}
        activeOpacity={0.8}
      >
        <Ionicons name="arrow-back" size={20} color={colors.text} />
      </TouchableOpacity>

      {/* Action Menu Button (owner only) */}
      {isOwner && (
        <TouchableOpacity
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: colors.background,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
          onPress={onActionMenuPress}
          activeOpacity={0.8}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={colors.text} />
        </TouchableOpacity>
      )}
    </View>
  );
}
