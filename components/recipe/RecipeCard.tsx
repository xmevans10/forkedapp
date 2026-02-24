// app/components/RecipeCard.tsx
import React, { useMemo, useCallback } from 'react';
import { Pressable, View, Text as RNText, Animated, TouchableOpacity, useWindowDimensions, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { recipeTokens } from '@constants/recipeTokens';
import { formatLikeCount } from '@utils/formatting';
import { useFadeInUp, usePressFeedback } from '@hooks/useRecipeAnimations';
import { RecipeDifficulty } from '@types';
import { useRecipeStore } from '@stores';
import { OptimizedImage } from '@components/base';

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
  remixesCount?: number; // Number of times this recipe has been forked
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
  variant?: 'default' | 'grid' | 'compact' | 'trending' | 'fullscreen';
  commentCount?: number; // Number of comments on this recipe
  likeCount?: number; // Number of likes for formatting
  index?: number; // For stagger animation
  noHorizontalMargin?: boolean; // Disable built-in horizontal margins for custom parent padding
  itemHeight?: number; // For fullscreen variant
}



const RecipeCardComponent: React.FC<RecipeCardProps> = ({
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
  noHorizontalMargin = false,
}) => {
  const router = useRouter();

  // Animation hooks
  const fadeInUpStyle = useFadeInUp(index);
  const { animatedStyle: pressStyle, onPressIn, onPressOut } = usePressFeedback();

  // Store hook for optimistic like count updates
  const { likeCounts } = useRecipeStore();

  // Use optimistic like count from store, fallback to prop
  const optimisticLikeCount = (likeCounts?.[recipe.id]) ?? likeCount;

  // Memoize derived values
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

  const totalTime = useMemo(() =>
    recipe.timeMinutes ?? ((recipe.prepTime ?? 0) + (recipe.cookTime ?? 0)),
    [recipe.timeMinutes, recipe.prepTime, recipe.cookTime]
  );

  const metaA11y = useMemo(() =>
    `${recipe.title}. ${recipe.description ?? ''} By ${recipe.authorName}. ${totalTime} minutes. ${recipe.servings ?? ''} servings. ${recipe.difficulty ?? ''} difficulty.`,
    [recipe.title, recipe.description, recipe.authorName, totalTime, recipe.servings, recipe.difficulty]
  );

  const Title = useMemo(() => ({ children }: { children: React.ReactNode }) => (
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
  ), [variant]);

  const Tagline = useMemo(() => ({ children, isLight }: { children: React.ReactNode; isLight?: boolean }) => (
    <RNText
      numberOfLines={1}
      ellipsizeMode="tail"
      style={{
        fontSize: 14,
        lineHeight: 20,
        color: isLight ? '#FFFFFF' : recipeTokens.color.subtext,
        fontStyle: 'italic',
        opacity: isLight ? 0.9 : 1,
      }}
    >
      {children}
    </RNText>
  ), []);

  const Small = useMemo(() => ({ children, bold }: { children: React.ReactNode; bold?: boolean }) => (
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
  ), [variant]);

  // Combined Action Bar and Recipe Details
  const RecipeActionsAndDetails = useMemo(() => () => {
    if (variant === 'fullscreen') {
      return (
        <View style={{
          position: 'absolute',
          right: 12,
          bottom: 120, // Sit above the text content
          alignItems: 'center',
          gap: 24,
        }}>
          {/* Like */}
          {onLike && (
            <TouchableOpacity
              onPress={onLike}
              style={{ alignItems: 'center' }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={isLiked ? "heart" : "heart-outline"}
                size={34}
                color={isLiked ? "#FF4B4B" : "#FFFFFF"}
              />
              {typeof optimisticLikeCount === 'number' && optimisticLikeCount > 0 && (
                <RNText style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF', marginTop: 4 }}>
                  {formatLikeCount(optimisticLikeCount)}
                </RNText>
              )}
            </TouchableOpacity>
          )}

          {/* Remix */}
          {onRemix && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onRemix();
              }}
              style={{ alignItems: 'center' }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="git-branch-outline" size={32} color="#FFFFFF" />
              <RNText style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF', marginTop: 4 }}>fork</RNText>
            </TouchableOpacity>
          )}

          {/* Save */}
          {onSave && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onSave();
              }}
              style={{ alignItems: 'center' }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={32}
                color={isSaved ? '#4ECDC4' : '#FFFFFF'}
              />
            </TouchableOpacity>
          )}

          {/* Share */}
          {onShare && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onShare(recipe.id);
              }}
              style={{ alignItems: 'center' }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="share-outline" size={32} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return (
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

          {/* Social proof - only show if no interactive like button */}
          {!onLike && typeof optimisticLikeCount === 'number' && optimisticLikeCount > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Ionicons name="heart" size={variant === 'trending' ? 16 : 20} color={recipeTokens.color.primary} />
              <Small>{formatLikeCount(optimisticLikeCount)}</Small>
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
          gap: 16, // Even spacing between all action icons
          flexShrink: 0,
        }}>
          {/* Like Button */}
          {onLike && (
            <TouchableOpacity
              onPress={onLike}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons
                name={isLiked ? "heart" : "heart-outline"}
                size={24}
                color={isLiked ? recipeTokens.color.primary : recipeTokens.color.text}
              />
              {typeof optimisticLikeCount === 'number' && optimisticLikeCount > 0 && (
                <RNText style={{ fontSize: 14, lineHeight: 24, color: recipeTokens.color.subtext }}>
                  {formatLikeCount(optimisticLikeCount)}
                </RNText>
              )}
            </TouchableOpacity>
          )}

          {/* Remix Button */}
          {onRemix && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onRemix();
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Remix recipe"
            >
              <Ionicons
                name="git-branch-outline"
                size={24}
                color={recipeTokens.color.text}
              />
            </TouchableOpacity>
          )}

          {/* Save Button */}
          {onSave && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onSave();
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Save recipe"
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={24}
                color={isSaved ? '#4ECDC4' : recipeTokens.color.text}
              />
            </TouchableOpacity>
          )}

          {/* Share Button */}
          {onShare && (
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onShare(recipe.id);
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Share recipe"
            >
              <Ionicons
                name="share-outline"
                size={24}
                color={recipeTokens.color.text}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }, [variant, onLike, isLiked, optimisticLikeCount, onRemix, onSave, isSaved, onShare, recipe.id, totalTime, commentCount]);

  const CuisineBadge = useMemo(() => () => (
    recipe.cuisine ? (
      <View style={{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 }}>
        <RNText style={{ fontSize: 11, fontWeight: '500', color: '#FFFFFF' }} numberOfLines={1}>{recipe.cuisine}</RNText>
      </View>
    ) : null
  ), [recipe.cuisine]);

  const ForkBadge = useMemo(() => () => (
    recipe.remixedFromId ? (
      <View style={{ position: 'absolute', top: recipe.cuisine ? 40 : 8, right: 8, backgroundColor: 'rgba(168, 197, 168, 0.9)', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name="git-branch" size={12} color="#FFFFFF" />
        <RNText style={{ fontSize: 11, fontWeight: '500', color: '#FFFFFF' }} numberOfLines={1}>fork</RNText>
      </View>
    ) : null
  ), [recipe.remixedFromId, recipe.cuisine]);


  const CustomTagsRow = useMemo(() => () => {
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
  }, [recipe.customTags]);



  const handleChefPress = useCallback(() => {
    router.push(`/user/${recipe.author}`);
  }, [router, recipe.author]);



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

  const { height: windowHeight } = useWindowDimensions();
  const itemHeight = variant === 'fullscreen' ? windowHeight : undefined;

  if (variant === 'fullscreen') {
    const { LinearGradient } = require('expo-linear-gradient');

    return (
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={{ height: itemHeight, width: '100%', backgroundColor: '#000' }}
      >
        {/* Full Image */}
        {recipe.imageUrl ? (
          <OptimizedImage
            source={recipe.imageUrl}
            style={{ ...StyleSheet.absoluteFillObject }}
            priority="high"
          />
        ) : (
          <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: '#1A1A1A', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="restaurant" size={64} color="#333" />
          </View>
        )}

        {/* Bottom Gradient Overlay */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.85)']}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 300,
            padding: 20,
            paddingBottom: 40,
            justifyContent: 'flex-end',
          }}
        >
          {/* Author Name Overlay */}
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              handleChefPress();
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              marginBottom: 12,
              backgroundColor: 'rgba(255,255,255,0.2)',
              alignSelf: 'flex-start',
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 20,
            }}
          >
            <RNText style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
              {recipe.authorName}
            </RNText>
          </Pressable>

          <RNText style={{
            fontSize: 28,
            fontWeight: '800',
            color: '#FFF',
            marginBottom: 8,
            textShadowColor: 'rgba(0,0,0,0.3)',
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 4
          }}>
            {(recipe.title || '').toLowerCase()}
          </RNText>

          {!!recipe.tagline && (
            <Tagline isLight>{recipe.tagline}</Tagline>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 }}>
            {totalTime > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="time-outline" size={18} color="#FFF" />
                <RNText style={{ color: '#FFF', fontSize: 14 }}>{`${totalTime}m`}</RNText>
              </View>
            )}
            {typeof recipe.servings === 'number' && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="restaurant-outline" size={18} color="#FFF" />
                <RNText style={{ color: '#FFF', fontSize: 14 }}>{recipe.servings}</RNText>
              </View>
            )}
          </View>
        </LinearGradient>

        <RecipeActionsAndDetails />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityHint="Double tap to view recipe details"
      accessibilityLabel={metaA11y}
      style={variant === 'trending' ? {} : {
        marginHorizontal: noHorizontalMargin ? 0 : recipeTokens.spacing.md,
        marginVertical: recipeTokens.spacing.md
      }}
    >
      <CardOuter>
        {/* HERO IMAGE */}
        <View style={{ width: '100%', position: 'relative' }}>
          {recipe.imageUrl ? (
            <OptimizedImage
              source={recipe.imageUrl}
              style={{
                width: '100%',
                aspectRatio: heroAspect,
              }}
              priority="high"
              telemetryContext={{
                component: 'RecipeCard',
                variant,
                recipeId: recipe.id,
              }}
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
          <ForkBadge />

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
                gap: 0,
                paddingHorizontal: 14,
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

              {/* Forked from (clickable) */}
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
                    Forked from "{recipe.remixedFromTitle}"
                  </RNText>
                </Pressable>
              )}

              {/* Fork count badge */}
              {typeof recipe.remixesCount === 'number' && recipe.remixesCount > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="git-branch" size={16} color={recipeTokens.color.primary} />
                  <Small bold>
                    Forked {recipe.remixesCount} {recipe.remixesCount === 1 ? 'time' : 'times'}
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

// Custom equality function for React.memo
const areEqual = (
  prevProps: RecipeCardProps,
  nextProps: RecipeCardProps
): boolean => {
  // Shallow compare key props that affect rendering
  return (
    prevProps.recipe.id === nextProps.recipe.id &&
    prevProps.isLiked === nextProps.isLiked &&
    prevProps.isSaved === nextProps.isSaved &&
    prevProps.likeCount === nextProps.likeCount &&
    prevProps.commentCount === nextProps.commentCount &&
    prevProps.variant === nextProps.variant &&
    prevProps.noHorizontalMargin === nextProps.noHorizontalMargin
  );
};

export const RecipeCard = React.memo(RecipeCardComponent, areEqual);
