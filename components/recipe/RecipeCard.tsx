// app/components/RecipeCard.tsx
import React, { useMemo, useRef } from 'react';
import { Platform, Pressable, View, Text as RNText, AccessibilityInfo, Animated, Easing } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | undefined;

export interface Recipe {
  id: string;
  title: string;
  description?: string;
  caption?: string;
  imageUrl?: string;
  cuisine?: string; // e.g., "Italian"
  authorName: string;
  author: string; // username
  authorHandle?: string; // @handle (optional, uses author if not provided)
  authorAvatarUrl?: string;
  prepTime?: number;
  cookTime?: number;
  timeMinutes?: number; // total
  servings?: number;
  difficulty?: Difficulty;
  dietaryTags?: string[]; // e.g., ['Vegan', 'Gluten-Free']
  remixedFromTitle?: string;
  remixesCount?: number; // Number of times this recipe has been remixed
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
  style?: string;
  ingredients?: any[];
  steps?: string[];
}

export interface RecipeCardProps {
  recipe: Recipe;
  onPress?: () => void;
  onLike?: () => void;
  onSave?: () => void;
  onShare?: () => void;
  isLiked?: boolean;
  isSaved?: boolean;
  variant?: 'default' | 'grid' | 'compact';
  commentCount?: number; // Number of comments on this recipe
}

const useReducedMotion = () => {
  const pref = useRef<boolean>(false);
  // RN doesn't expose a hook; query once.
  AccessibilityInfo.isReduceMotionEnabled().then(v => (pref.current = v));
  return pref.current;
};

const difficultyToIndex = (d?: Difficulty) => (d === 'hard' ? 3 : d === 'medium' ? 2 : d === 'easy' ? 1 : 0);
const difficultyToColor = (d?: Difficulty) => (d === 'hard' ? '#F44336' : d === 'medium' ? '#FF9800' : d === 'easy' ? '#4CAF50' : '#999999');

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  onPress,
  onLike,
  onSave,
  onShare,
  isLiked,
  isSaved,
  variant = 'default',
  commentCount,
}) => {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const pressScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.timing(pressScale, {
      toValue: 0.98,
      duration: reduceMotion ? 0 : 100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };
  const handlePressOut = () => {
    Animated.timing(pressScale, {
      toValue: 1,
      duration: reduceMotion ? 0 : 120,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const heroAspect = useMemo(() => {
    switch (variant) {
      case 'grid':
        return 1 / 1; // 1:1
      case 'compact':
        return 3 / 2; // 3:2
      default:
        return 4 / 3; // 4:3
    }
  }, [variant]);

  // Calculate total time if not provided
  const totalTime = recipe.timeMinutes ?? ((recipe.prepTime ?? 0) + (recipe.cookTime ?? 0));
  
  // Use authorHandle if provided, otherwise construct from author
  const displayHandle = recipe.authorHandle ?? `@${recipe.author}`;

  const metaA11y = `${recipe.title}. ${recipe.description ?? ''} By ${recipe.authorName}. ${totalTime} minutes. ${recipe.servings ?? ''} servings. ${recipe.difficulty ?? ''} difficulty.`;

  const Title = ({ children }: { children: React.ReactNode }) => (
    <RNText numberOfLines={1} ellipsizeMode="tail" style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', color: '#1A1A1A' }}>{children}</RNText>
  );
  const Body = ({ children, numberOfLines = 3, ellipsizeMode = 'tail' }: { children: React.ReactNode; numberOfLines?: number; ellipsizeMode?: 'tail' | 'head' | 'middle' | 'clip' }) => (
    <RNText numberOfLines={numberOfLines} ellipsizeMode={ellipsizeMode} style={{ fontSize: 14, lineHeight: 20, color: '#666666' }}>{children}</RNText>
  );
  const Small = ({ children, bold }: { children: React.ReactNode; bold?: boolean }) => (
    <RNText numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: '#666666', fontWeight: bold ? '500' : '400' }}>{children}</RNText>
  );

  const DifficultyBar = ({ d }: { d?: Difficulty }) => {
    const idx = difficultyToIndex(d);
    const color = difficultyToColor(d);
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessibilityLabel={`Difficulty: ${d ?? 'Unknown'}`}>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {[1, 2, 3].map(i => (
            <View key={i} style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: i <= idx ? color : '#D1D5DB' }} />
          ))}
        </View>
      </View>
    );
  };

  const SavedPin = () => (
    <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.25)', padding: 6, borderRadius: 12 }}
      accessibilityLabel={isSaved ? 'Saved' : undefined}>
      <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={16} color={isSaved ? '#A8C5A8' : '#FFFFFF'} />
    </View>
  );

  const CuisineBadge = () => (
    recipe.cuisine ? (
      <View style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 }}>
        <RNText style={{ fontSize: 11, fontWeight: '500', color: '#FFFFFF' }} numberOfLines={1}>{recipe.cuisine}</RNText>
      </View>
    ) : null
  );

  const DietaryRow = () => {
    const tags = recipe.dietaryTags ?? [];
    if (!tags.length) return null;
    const visible = tags.slice(0, 2);
    const more = tags.length - visible.length;
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {visible.map(tag => (
          <View key={tag} style={{ marginRight: 8, borderWidth: 1, borderColor: 'rgba(168,197,168,0.3)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
            <RNText style={{ fontSize: 11, lineHeight: 16, fontWeight: '500', color: '#1A1A1A', textTransform: 'uppercase' }}>{tag}</RNText>
          </View>
        ))}
        {more > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Show ${more} more dietary tags`} onPress={() => {/* open tag sheet */}} style={{ borderWidth: 1, borderColor: 'rgba(168,197,168,0.3)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
            <RNText style={{ fontSize: 11, lineHeight: 16, fontWeight: '500', color: '#1A1A1A' }}>{`+${more}`}</RNText>
          </Pressable>
        )}
      </View>
    );
  };

  const CustomTagsRow = () => {
    const tags = recipe.customTags ?? [];
    if (!tags.length) return null;
    const visible = tags.slice(0, 2);
    const more = tags.length - visible.length;
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        {visible.map(tag => (
          <View key={tag} style={{ marginRight: 8, backgroundColor: 'rgba(168,197,168,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
            <RNText style={{ fontSize: 11, lineHeight: 16, fontWeight: '500', color: '#1A1A1A' }}>{tag}</RNText>
          </View>
        ))}
        {more > 0 && (
          <View style={{ backgroundColor: 'rgba(168,197,168,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
            <RNText style={{ fontSize: 11, lineHeight: 16, fontWeight: '500', color: '#1A1A1A' }}>{`+${more}`}</RNText>
          </View>
        )}
      </View>
    );
  };

  const MetadataBadges = () => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
      {recipe.mealType && (
        <View style={{ backgroundColor: 'rgba(255,193,7,0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
          <RNText style={{ fontSize: 10, lineHeight: 14, fontWeight: '500', color: '#1A1A1A' }}>
            {recipe.mealType}
          </RNText>
        </View>
      )}
      {recipe.spiceLevel && (
        <View style={{ backgroundColor: 'rgba(255,87,34,0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
          <RNText style={{ fontSize: 10, lineHeight: 14, fontWeight: '500', color: '#1A1A1A' }}>
            🌶️ {recipe.spiceLevel}
          </RNText>
        </View>
      )}
      {recipe.courseType && (
        <View style={{ backgroundColor: 'rgba(156,39,176,0.15)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
          <RNText style={{ fontSize: 10, lineHeight: 14, fontWeight: '500', color: '#1A1A1A' }}>
            {recipe.courseType}
          </RNText>
        </View>
      )}
    </View>
  );

  const ActionIcon = ({ name, a11y, color, onPress }: { name: any; a11y: string; color?: string; onPress: () => void }) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => ({
        padding: 10,
        borderRadius: 12,
        backgroundColor: pressed ? 'rgba(168,197,168,0.1)' : 'transparent',
      })}
    >
      <Ionicons name={name} size={24} color={color || '#666666'} />
    </Pressable>
  );

  const handleChefPress = () => {
    router.push(`/user/${recipe.author}`);
  };

  const ConsolidatedMetaBar = () => (
    <View style={{ gap: 12 }}>
      {/* Line 1: Recipe details only */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 32 }}>
        {/* Time */}
        {totalTime > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="time-outline" size={16} color="#666666" />
            <Small>{`${totalTime}m`}</Small>
          </View>
        )}
        
        {/* Servings */}
        {typeof recipe.servings === 'number' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="restaurant-outline" size={16} color="#666666" />
            <Small>{recipe.servings}</Small>
          </View>
        )}
        
        {/* Difficulty bar */}
        <DifficultyBar d={recipe.difficulty} />
      </View>
      
      {/* Line 2: Chef info (left) + Action icons (right) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Clickable Chef Info */}
        <Pressable
          onPress={handleChefPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${recipe.authorName}'s profile`}
          accessibilityHint="Double tap to view chef profile"
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          {/* Chef avatar */}
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#E8E6E3', overflow: 'hidden' }}>
            {recipe.authorAvatarUrl ? (
              <Image source={{ uri: recipe.authorAvatarUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            ) : (
              <RNText style={{ fontSize: 10, lineHeight: 24, textAlign: 'center', color: '#666666' }}>
                {recipe.authorName?.[0]?.toUpperCase() ?? '?'}
              </RNText>
            )}
          </View>
          
          {/* Chef name */}
          <RNText numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color: '#666666' }}>
            {recipe.authorName}
          </RNText>
        </Pressable>
        
        {/* Action icons */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          {onLike && <ActionIcon name={isLiked ? 'heart' : 'heart-outline'} onPress={onLike} a11y="Like recipe" color={isLiked ? '#A8C5A8' : undefined} />}
          {typeof commentCount === 'number' && commentCount > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10 }}>
              <Ionicons name="chatbubble-outline" size={20} color="#666666" />
              <RNText style={{ fontSize: 14, fontWeight: '500', color: '#666666' }}>{commentCount}</RNText>
            </View>
          )}
          {onSave && <ActionIcon name={isSaved ? 'bookmark' : 'bookmark-outline'} onPress={onSave} a11y="Save recipe" color={isSaved ? '#A8C5A8' : undefined} />}
          {onShare && <ActionIcon name="share-outline" onPress={onShare} a11y="Share recipe" />}
        </View>
      </View>
    </View>
  );

  const CardOuter: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Animated.View
      style={{
        transform: [{ scale: pressScale }],
        backgroundColor: '#FFFFFF00',
        borderRadius: 16,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
        overflow: 'hidden',
      }}
      accessibilityElementsHidden={false}
    >
      {children}
    </Animated.View>
  );

  const ContentPadding: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <View style={{ padding: 16, gap: 12, backgroundColor: '#F5F3F0' }}>{children}</View>
  );

  // Hero height is computed from width via aspectRatio
  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="button"
      accessibilityHint="Double tap to view recipe details"
      accessibilityLabel={metaA11y}
      style={{ marginHorizontal: 10, marginVertical: 10 }}
    >
      <CardOuter>
        {/* HERO */}
        <View style={{ width: '100%', aspectRatio: heroAspect, position: 'relative' }}>
          {recipe.imageUrl ? (
            <Image
              source={{ uri: recipe.imageUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={{ flex: 1, backgroundColor: '#E8E6E3', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="restaurant" size={48} color="#999999" />
            </View>
          )}
          {isSaved && <SavedPin />}
          <CuisineBadge />
        </View>

        {/* CONTENT */}
        <ContentPadding>
          <View style={{ gap: 6 }}>
            <Title>{(recipe.title || '').toLowerCase()}</Title>
            {!!recipe.caption && (
              <RNText 
                numberOfLines={2} 
                ellipsizeMode="tail" 
                style={{ fontSize: 13, lineHeight: 18, color: '#666666', fontStyle: 'italic', marginBottom: 4 }}
              >
                "{recipe.caption}"
              </RNText>
            )}
            {!!recipe.description && (
              <Body numberOfLines={3} ellipsizeMode="tail">
                {recipe.description}
              </Body>
            )}
          </View>

          {/* Single consolidated metadata + actions row */}
          <ConsolidatedMetaBar />

          {/* Metadata badges (meal type, spice level, course type) */}
          <MetadataBadges />

          {/* Dietary tags (keep as is) */}
          <DietaryRow />

          {/* Custom tags */}
          <CustomTagsRow />

          {/* Remixed from (keep as is) */}
          {!!recipe.remixedFromTitle && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="git-branch-outline" size={16} color="#666666" />
              <Small>
                Remixed from <RNText style={{ fontWeight: '500', color: '#1A1A1A' }} numberOfLines={1}>{`"${recipe.remixedFromTitle}"`}</RNText>
              </Small>
            </View>
          )}
          
          {/* Remix count badge */}
          {typeof recipe.remixesCount === 'number' && recipe.remixesCount > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="git-branch" size={16} color="#A8C5A8" />
              <Small bold>
                Remixed {recipe.remixesCount} {recipe.remixesCount === 1 ? 'time' : 'times'}
              </Small>
            </View>
          )}
        </ContentPadding>
      </CardOuter>
    </Pressable>
  );
};
