// app/components/RecipeCard.tsx
import React, { useMemo } from 'react';
import { Pressable, View, Text as RNText, Animated } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { recipeTokens } from '@constants/recipeTokens';
import { formatLikeCount } from '@utils/formatting';
import { useFadeInUp, usePressFeedback } from '@hooks/useRecipeAnimations';
import { RecipeDifficulty } from '@types';

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | undefined;

export interface Recipe {
  id: string;
  title: string;
  description?: string;
  caption?: string;
  tagline?: string; // Single-line description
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
  difficulty?: RecipeDifficulty;
  dietaryTags?: string[]; // e.g., ['Vegan', 'Gluten-Free']
  remixedFromId?: string;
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
  onRemix?: () => void;
  onShare?: (id: string) => void; // Add share handler
  isLiked?: boolean;
  isSaved?: boolean;
  variant?: 'default' | 'grid' | 'compact' | 'trending';
  commentCount?: number; // Number of comments on this recipe
  likeCount?: number; // Number of likes for formatting
  index?: number; // For stagger animation
}



export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  onPress,
  onLike,
  onSave,
  onShare,
  onRemix,
  isLiked,
  isSaved,
  variant = 'default',
  commentCount,
  likeCount,
  index = 0,
}) => {
  const router = useRouter();
  
  // Animation hooks
  const fadeInUpStyle = useFadeInUp(index);
  const { animatedStyle: pressStyle, onPressIn, onPressOut } = usePressFeedback();

  const heroAspect = useMemo(() => {
    switch (variant) {
      case 'grid':
        return 1 / 1; // 1:1
      case 'compact':
        return 3 / 2; // 3:2
      case 'trending':
        return 4 / 3; // 4:3 - slightly wider than square for trending
      default:
        return 1 / 1; // 1:1 - Instagram-style square
    }
  }, [variant]);

  // Calculate total time if not provided
  const totalTime = recipe.timeMinutes ?? ((recipe.prepTime ?? 0) + (recipe.cookTime ?? 0));
  

  const metaA11y = `${recipe.title}. ${recipe.description ?? ''} By ${recipe.authorName}. ${totalTime} minutes. ${recipe.servings ?? ''} servings. ${recipe.difficulty ?? ''} difficulty.`;

  const Title = ({ children }: { children: React.ReactNode }) => (
    <RNText 
      numberOfLines={variant === 'trending' ? 3 : 2} 
      ellipsizeMode="tail" 
      style={{ 
        fontSize: variant === 'trending' ? 16 : 20, 
        lineHeight: variant === 'trending' ? 20 : 26, 
        fontWeight: '700', 
        color: recipeTokens.color.text,
        letterSpacing: 0.1,
        // Add flex to use available space for trending
        ...(variant === 'trending' && { flex: 1 })
      }}
    >
      {children}
    </RNText>
  );
  
  const Tagline = ({ children }: { children: React.ReactNode }) => (
    <RNText 
      numberOfLines={1} 
      ellipsizeMode="tail" 
      style={{ 
        fontSize: 14, 
        lineHeight: 20, 
        color: recipeTokens.color.subtext,
        fontStyle: 'italic',
      }}
    >
      {children}
    </RNText>
  );
  
  const Small = ({ children, bold }: { children: React.ReactNode; bold?: boolean }) => (
    <RNText 
      numberOfLines={1} 
      style={{ 
        fontSize: variant === 'trending' ? 12 : 14, 
        lineHeight: variant === 'trending' ? 16 : 20, 
        color: recipeTokens.color.subtext, 
        fontWeight: bold ? '500' : '400' 
      }}
    >
      {children}
    </RNText>
  );

  // Combined Action Bar and Recipe Details
  const RecipeActionsAndDetails = () => (
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-start',
      flexWrap: 'wrap',
      width: '100%',
      gap: 24,
    }}>
      {/* Left side: Recipe details */}
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', gap: 16, flexShrink: 0 }}>
        {/* Time */}
        {totalTime > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="time-outline" size={variant === 'trending' ? 16 : 20} color={recipeTokens.color.subtext} />
            <Small>{`${totalTime}m`}</Small>
          </View>
        )}
        
        {/* Servings */}
        {typeof recipe.servings === 'number' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="restaurant-outline" size={variant === 'trending' ? 16 : 20} color={recipeTokens.color.subtext} />
            <Small>{recipe.servings}</Small>
          </View>
        )}
        
        {/* Social proof */}
        {typeof likeCount === 'number' && likeCount > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="heart" size={variant === 'trending' ? 16 : 20} color={recipeTokens.color.primary} />
            <Small>{formatLikeCount(likeCount)}</Small>
          </View>
        )}
        {typeof commentCount === 'number' && commentCount > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="chatbubble-outline" size={variant === 'trending' ? 16 : 20} color={recipeTokens.color.subtext} />
            <Small>{commentCount}</Small>
          </View>
        )}
      </View>
      
      {/* Right side: Action buttons */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        flexShrink: 0,
      }}>
        {/* Profile picture avatar */}
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleChefPress();
          }}
          style={({ pressed }) => ({
            padding: 6,
            borderRadius: 6,
            backgroundColor: pressed ? 'rgba(0,0,0,0.05)' : 'transparent',
            minHeight: 36,
            minWidth: 36,
            alignItems: 'center',
            justifyContent: 'center',
          })}
          accessibilityRole="button"
          accessibilityLabel={`View ${recipe.authorName}'s profile`}
          accessibilityHint="Double tap to view chef profile"
        >
          <View style={{
            width: variant === 'trending' ? 18 : 22,
            height: variant === 'trending' ? 18 : 22,
            borderRadius: variant === 'trending' ? 9 : 11,
            backgroundColor: recipeTokens.color.surfaceMuted,
            overflow: 'hidden',
          }}>
            {recipe.authorAvatarUrl ? (
              <Image
                source={{ uri: recipe.authorAvatarUrl }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <RNText
                style={{
                  fontSize: variant === 'trending' ? 9 : 11,
                  lineHeight: variant === 'trending' ? 18 : 22,
                  textAlign: 'center',
                  color: recipeTokens.color.subtext,
                }}
              >
                {recipe.authorName?.[0]?.toUpperCase() ?? '?'}
              </RNText>
            )}
          </View>
        </Pressable>

        {onLike && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onLike();
            }}
            style={({ pressed }) => ({
              padding: 6,
              borderRadius: 6,
              backgroundColor: pressed ? 'rgba(0,0,0,0.05)' : 'transparent',
              minHeight: 36,
              minWidth: 36,
              alignItems: 'center',
              justifyContent: 'center',
            })}
            accessibilityRole="button"
            accessibilityLabel="Like recipe"
            accessibilityHint="Double tap to like"
            accessibilityState={{ selected: isLiked }}
          >
            <Ionicons 
              name={isLiked ? 'heart' : 'heart-outline'} 
              size={variant === 'trending' ? 18 : 22} 
              color={isLiked ? '#FF6B6B' : recipeTokens.color.text} 
            />
          </Pressable>
        )}
        
        {onSave && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onSave();
            }}
            style={({ pressed }) => ({
              padding: 6,
              borderRadius: 6,
              backgroundColor: pressed ? 'rgba(0,0,0,0.05)' : 'transparent',
              minHeight: 36,
              minWidth: 36,
              alignItems: 'center',
              justifyContent: 'center',
            })}
            accessibilityRole="button"
            accessibilityLabel="Save recipe"
          >
            <Ionicons 
              name={isSaved ? 'bookmark' : 'bookmark-outline'} 
              size={variant === 'trending' ? 18 : 22} 
              color={isSaved ? '#4ECDC4' : recipeTokens.color.text} 
            />
          </Pressable>
        )}
        
        {onShare && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onShare(recipe.id);
            }}
            style={({ pressed }) => ({
              padding: 6,
              borderRadius: 6,
              backgroundColor: pressed ? 'rgba(0,0,0,0.05)' : 'transparent',
              minHeight: 36,
              minWidth: 36,
              alignItems: 'center',
              justifyContent: 'center',
            })}
            accessibilityRole="button"
            accessibilityLabel="Share recipe"
          >
            <Ionicons
              name="share-outline"
              size={variant === 'trending' ? 18 : 22}
              color={recipeTokens.color.text}
            />
          </Pressable>
        )}

        {onRemix && (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onRemix();
            }}
            style={({ pressed }) => ({
              padding: 6,
              borderRadius: 6,
              backgroundColor: pressed ? 'rgba(0,0,0,0.05)' : 'transparent',
              minHeight: 36,
              minWidth: 36,
              alignItems: 'center',
              justifyContent: 'center',
            })}
            accessibilityRole="button"
            accessibilityLabel="Remix recipe"
          >
            <Ionicons
              name="git-branch-outline"
              size={variant === 'trending' ? 18 : 22}
              color={recipeTokens.color.text}
            />
          </Pressable>
        )}
      </View>
    </View>
  );

  const CuisineBadge = () => (
    recipe.cuisine ? (
      <View style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 }}>
        <RNText style={{ fontSize: 11, fontWeight: '500', color: '#FFFFFF' }} numberOfLines={1}>{recipe.cuisine}</RNText>
      </View>
    ) : null
  );

  const RemixBadge = () => (
    recipe.remixedFromId ? (
      <View style={{ position: 'absolute', top: recipe.cuisine ? 40 : 8, right: 8, backgroundColor: 'rgba(168, 197, 168, 0.9)', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name="git-branch" size={12} color="#FFFFFF" />
        <RNText style={{ fontSize: 11, fontWeight: '500', color: '#FFFFFF' }} numberOfLines={1}>remix</RNText>
      </View>
    ) : null
  );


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



  const handleChefPress = () => {
    router.push(`/user/${recipe.author}`);
  };



  const getCardStyles = () => {
    const baseStyles = {
      backgroundColor: recipeTokens.color.surface,
      borderRadius: recipeTokens.radius.lg,
      ...recipeTokens.shadow.card,
      overflow: 'hidden' as const,
    };

    if (variant === 'trending') {
      return {
        ...baseStyles,
        width: 280,
      };
    }

    return baseStyles;
  };

  const CardOuter: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <Animated.View
      style={[
        getCardStyles(),
        fadeInUpStyle,
        pressStyle,
      ]}
      accessibilityElementsHidden={false}
    >
      {children}
    </Animated.View>
  );

  const ContentPadding: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <View style={{ 
      padding: variant === 'trending' ? 8 : recipeTokens.spacing.md, 
      gap: variant === 'trending' ? 4 : recipeTokens.spacing.sm, 
      backgroundColor: recipeTokens.color.surface,
      // Add fixed height for trending variant
      ...(variant === 'trending' && { height: 100 })
    }}>
      {children}
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityHint="Double tap to view recipe details"
      accessibilityLabel={metaA11y}
      style={variant === 'trending' ? {} : { marginHorizontal: recipeTokens.spacing.md, marginVertical: recipeTokens.spacing.md }}
    >
      <CardOuter>
        {/* HERO IMAGE */}
        <View style={{ width: '100%', position: 'relative' }}>
          {recipe.imageUrl ? (
            <Image
              source={{ uri: recipe.imageUrl }}
              style={{ 
                width: '100%', 
                aspectRatio: heroAspect,
              }}
              contentFit="cover"
              transition={200}
              cachePolicy="memory-disk"
              priority="high"
            />
          ) : (
            <View style={{ 
              aspectRatio: heroAspect,
              backgroundColor: recipeTokens.color.surfaceMuted, 
              alignItems: 'center', 
              justifyContent: 'center' 
            }}>
              <Ionicons name="restaurant" size={48} color={recipeTokens.color.subtext} />
            </View>
          )}
          
          {/* Top badges */}
          <CuisineBadge />
          <RemixBadge />
          
          {/* Glassmorphic Profile Overlay - only show for non-trending variants */}
          {variant !== 'trending' && (
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handleChefPress();
              }}
              accessibilityRole="button"
              accessibilityLabel={`View ${recipe.authorName}'s profile`}
              accessibilityHint="Double tap to view chef profile"
              style={{
                position: 'absolute',
                top: 12,
                left: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 10,
                paddingVertical: 6,
                backgroundColor: 'rgba(255, 255, 255, 0.65)',
                borderRadius: 20,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 4,
                elevation: 3,
              }}
            >
              {/* Chef avatar */}
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: recipeTokens.color.surfaceMuted, overflow: 'hidden' }}>
                {recipe.authorAvatarUrl ? (
                  <Image source={{ uri: recipe.authorAvatarUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                ) : (
                  <RNText style={{ fontSize: 9, lineHeight: 20, textAlign: 'center', color: recipeTokens.color.subtext }}>
                    {recipe.authorName?.[0]?.toUpperCase() ?? '?'}
                  </RNText>
                )}
              </View>
              
              {/* Chef name */}
              <RNText numberOfLines={1} style={{ fontSize: 13, fontWeight: '500', color: recipeTokens.color.text }}>
                {recipe.authorName}
              </RNText>
            </Pressable>
          )}
        </View>

        {/* CONTENT */}
        <ContentPadding>
          {variant === 'trending' ? (
            // Simplified content for trending variant
            <View style={{ flex: 1, justifyContent: 'space-between' }}>
              <Title>{(recipe.title || '').toLowerCase()}</Title>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
                {/* Time */}
                {totalTime > 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="time-outline" size={16} color={recipeTokens.color.subtext} />
                    <Small>{`${totalTime}m`}</Small>
                  </View>
                )}
                
                {/* Servings */}
                {typeof recipe.servings === 'number' && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Ionicons name="restaurant-outline" size={16} color={recipeTokens.color.subtext} />
                    <Small>{recipe.servings}</Small>
                  </View>
                )}
              </View>
            </View>
          ) : (
            // Full content for other variants
            <>
              <View style={{ gap: 4 }}>
                <Title>{(recipe.title || '').toLowerCase()}</Title>
                {!!recipe.tagline && (
                  <Tagline>"{recipe.tagline}"</Tagline>
                )}
              </View>

              {/* Recipe Details and Actions */}
              <RecipeActionsAndDetails />

              {/* Custom tags */}
              <CustomTagsRow />

              {/* Remixed from (clickable) */}
              {!!recipe.remixedFromTitle && (
                <Pressable
                  onPress={() => {
                    if (recipe.remixedFromId) {
                      router.push(`/recipe/${recipe.remixedFromId}`);
                    }
                  }}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    opacity: pressed ? 0.6 : 1,
                  })}
                  accessibilityRole="button"
                  accessibilityLabel={`View original recipe: ${recipe.remixedFromTitle}`}
                  accessibilityHint="Double tap to view the original recipe"
                >
                  <Ionicons name="git-branch-outline" size={16} color={recipeTokens.color.subtext} />
                  <RNText numberOfLines={1} ellipsizeMode="tail" style={{ fontSize: 14, lineHeight: 20, color: recipeTokens.color.subtext, textDecorationLine: 'underline' }}>
                    Remixed from "{recipe.remixedFromTitle}"
                  </RNText>
                </Pressable>
              )}
              
              {/* Remix count badge */}
              {typeof recipe.remixesCount === 'number' && recipe.remixesCount > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="git-branch" size={16} color={recipeTokens.color.primary} />
                  <Small bold>
                    Remixed {recipe.remixesCount} {recipe.remixesCount === 1 ? 'time' : 'times'}
                  </Small>
                </View>
              )}
            </>
          )}
        </ContentPadding>
      </CardOuter>
    </Pressable>
  );
};
