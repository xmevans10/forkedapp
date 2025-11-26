import { useState, useEffect } from 'react';
import { View, ScrollView, Alert, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button, Input, TextArea, ComboBox, TagInput, type ComboBoxOption } from '@components/base';
import { useTheme } from '@contexts';
import { useRecipeStore } from '@stores';
import { useAuthStore } from '@stores/authStore';
import { createRecipe } from '@services/recipes';
import { RECIPE_STYLES, DIETARY_TAGS, type GeneratedRecipe } from '@services/recipeGeneration';
import type { RecipeInsert } from '@types';
import { MEAL_TYPES, SPICE_LEVELS, COURSE_TYPES } from '@types';

export default function RecipePreviewScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { currentRecipe, clearCurrentRecipe } = useRecipeStore();
  const { user } = useAuthStore();

  // Parse recipe from params or use current recipe from store
  const [recipe, setRecipe] = useState<GeneratedRecipe | null>(null);
  const [isPosting, setIsPosting] = useState(false);

  // Editable fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [caption, setCaption] = useState('');
  const [style, setStyle] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [mealType, setMealType] = useState('');
  const [spiceLevel, setSpiceLevel] = useState('');
  const [courseType, setCourseType] = useState('');
  const [customTags, setCustomTags] = useState<string[]>([]);

  // Initialize from params or store
  useEffect(() => {
    let recipeData: GeneratedRecipe | null = null;

    // Try to get from params first
    if (params.recipe && typeof params.recipe === 'string') {
      try {
        recipeData = JSON.parse(params.recipe);
      } catch (error) {
        console.error('Failed to parse recipe from params:', error);
      }
    }

    // Fallback to store
    if (!recipeData && currentRecipe) {
      recipeData = currentRecipe;
    }

    if (recipeData) {
      setRecipe(recipeData);
      setTitle(recipeData.prompt || recipeData.title); // Prefer user's original prompt as title
      setDescription(recipeData.description || '');
      setCaption(recipeData.caption || '');
      setStyle(recipeData.style || 'comfort');
      setSelectedTags(recipeData.dietaryTags || []);
      setMealType(recipeData.mealType || '');
      setSpiceLevel(recipeData.spiceLevel || '');
      setCourseType(recipeData.courseType || '');
      setCustomTags(recipeData.customTags || []);
    } else {
      // No recipe found, go back to create
      Alert.alert('oops!', 'no recipe found. please generate a recipe first.');
      router.back();
    }
  }, [params.recipe, currentRecipe]);

  const handleToggleTag = (tagId: string) => {
    if (selectedTags.includes(tagId)) {
      setSelectedTags(selectedTags.filter(t => t !== tagId));
    } else {
      setSelectedTags([...selectedTags, tagId]);
    }
  };

  // Convert constant arrays to ComboBoxOption format
  const styleOptions: ComboBoxOption[] = RECIPE_STYLES.map(s => ({
    id: s.id,
    name: s.name,
    description: s.description,
  }));

  const mealTypeOptions: ComboBoxOption[] = MEAL_TYPES.map(m => ({
    id: m,
    name: m.charAt(0).toUpperCase() + m.slice(1),
  }));

  const spiceLevelOptions: ComboBoxOption[] = SPICE_LEVELS.map(s => ({
    id: s,
    name: s.charAt(0).toUpperCase() + s.slice(1),
  }));

  const courseTypeOptions: ComboBoxOption[] = COURSE_TYPES.map(c => ({
    id: c,
    name: c.charAt(0).toUpperCase() + c.slice(1),
  }));

  const validateRecipe = (): boolean => {
    if (!title.trim()) {
      Alert.alert('missing title', 'please enter a title for your recipe.');
      return false;
    }

    if (title.trim().length < 3) {
      Alert.alert('title too short', 'recipe title must be at least 3 characters.');
      return false;
    }

    if (!description.trim()) {
      Alert.alert('missing description', 'please enter a description for your recipe.');
      return false;
    }

    if (!user?.id) {
      Alert.alert('hey there!', 'you must be logged in to post a recipe.');
      return false;
    }

    // Validate prompt exists (required by database)
    if (!recipe?.prompt || recipe.prompt.trim() === '') {
      Alert.alert('missing prompt', 'recipe must have an original prompt. try generating again?');
      return false;
    }

    return true;
  };

  const handlePostRecipe = async () => {
    if (!validateRecipe() || !recipe || !user) return;

    setIsPosting(true);

    try {
      // Build the recipe insert object
      const recipeInsert: RecipeInsert = {
        user_id: user.id,
        title: title.trim(),
        prompt: recipe.prompt?.trim() || 'Custom recipe', // Fallback to prevent constraint violation
        description: description.trim(),
        caption: caption.trim() || null,
        image_url: recipe.imageUrl || null,
        ingredients: recipe.ingredients.map(ing => ({
          name: ing.name,
          amount: ing.amount,
          unit: ing.unit,
        })),
        steps: recipe.steps.map((step, idx) => ({
          step: idx + 1,
          instruction: step,
        })),
        style: style,
        dietary_tags: selectedTags,
        difficulty: recipe.difficulty ?? 'medium',
        prep_time: recipe.prepTime,
        cook_time: recipe.cookTime,
        servings: recipe.servings,
        meal_type: mealType || null,
        spice_level: spiceLevel || null,
        course_type: courseType || null,
        custom_tags: customTags,
        is_public: true,
      };

      // Save to database
      const savedRecipe = await createRecipe(recipeInsert);

      if (savedRecipe) {
        // Clear current recipe from store
        clearCurrentRecipe();

        // Show success message
        Alert.alert(
          'recipe posted! 🎉',
          `Your ${title} has been shared with the community!`,
          [
            {
              text: 'View in Feed',
              onPress: () => router.push('/(tabs)/'),
            },
            {
              text: 'Go to Cookbook',
              onPress: () => router.push('/(tabs)/cookbook'),
            },
          ]
        );
      } else {
        throw new Error('Failed to save recipe');
      }
    } catch (error) {
      console.error('Error posting recipe:', error);
      Alert.alert(
        'couldn\'t post',
        error instanceof Error ? error.message : 'An error occurred while posting your recipe. Please try again.',
        [{ text: 'OK' }]
      );
      setIsPosting(false);
    }
  };

  const handleDiscard = () => {
    Alert.alert(
      'discard recipe?',
      'Are you sure you want to discard this recipe? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            clearCurrentRecipe();
            router.push('/(tabs)/create');
          },
        },
      ]
    );
  };

  if (!recipe) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text>Loading recipe...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 16,
          paddingBottom: 32,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={{ marginBottom: 24 }}>
          <Text size="xxl" weight="bold" style={{ color: colors.text }}>
            Preview Your Recipe
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary, marginTop: 4 }}>
            Review and edit before sharing
          </Text>
        </View>

        {/* Recipe Preview Card */}
        <View
          style={{
            backgroundColor: colors.backgroundSecondary,
            borderRadius: 16,
            padding: 16,
            marginBottom: 24,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          {/* Image */}
          {recipe.imageUrl ? (
            <Image
              source={{ uri: recipe.imageUrl }}
              style={{
                width: '100%',
                height: 200,
                borderRadius: 12,
                marginBottom: 12,
              }}
              resizeMode="cover"
            />
          ) : (
            <View
              style={{
                width: '100%',
                height: 200,
                borderRadius: 12,
                marginBottom: 12,
                backgroundColor: colors.border,
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Ionicons name="image-outline" size={48} color={colors.textSecondary} />
              <Text size="sm" style={{ color: colors.textSecondary, marginTop: 8 }}>
                No image available
              </Text>
            </View>
          )}

          {/* Recipe Info */}
          <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
            {title}
          </Text>
          <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 12, fontStyle: 'italic' }}>
            {description}
          </Text>

          {/* Meta Info */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
              <Text size="xs" style={{ color: colors.textSecondary }}>
                {(recipe.prepTime || 0) + (recipe.cookTime || 0)} min
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="people-outline" size={16} color={colors.textSecondary} />
              <Text size="xs" style={{ color: colors.textSecondary }}>
                {recipe.servings} servings
              </Text>
            </View>
            {style && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="restaurant-outline" size={16} color={colors.textSecondary} />
                <Text size="xs" style={{ color: colors.textSecondary }}>
                  {RECIPE_STYLES.find(s => s.id === style)?.name || style}
                </Text>
              </View>
            )}
            {mealType && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="sunny-outline" size={16} color={colors.textSecondary} />
                <Text size="xs" style={{ color: colors.textSecondary }}>
                  {mealType}
                </Text>
              </View>
            )}
            {spiceLevel && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text size="xs" style={{ color: colors.textSecondary }}>
                  🌶️ {spiceLevel}
                </Text>
              </View>
            )}
          </View>

          {/* Dietary Tags */}
          {selectedTags.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {selectedTags.map(tagId => {
                const tag = DIETARY_TAGS.find(t => t.id === tagId);
                return tag ? (
                  <View key={tagId} style={styles.dietaryTag}>
                    <Text size="sm" style={{ color: colors.textSecondary }}>{tag.name}</Text>
                  </View>
                ) : null;
              })}
            </View>
          )}

          {/* Custom Tags */}
          {customTags.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {customTags.map(tag => (
                <View key={tag} style={styles.customTag}>
                  <Text size="sm" style={{ color: colors.text }}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Edit Section */}
        <View style={{ marginBottom: 24 }}>
          <Text size="lg" weight="semibold" style={{ color: colors.text, marginBottom: 16 }}>
            Edit Details
          </Text>

          {/* Title */}
          <View style={{ marginBottom: 16 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Recipe Title
            </Text>
            <Input
              value={title}
              onChangeText={setTitle}
              placeholder="Enter recipe title"
              maxLength={100}
            />
          </View>

          {/* Description */}
          <View style={{ marginBottom: 16 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Description
            </Text>
            <TextArea
              value={description}
              onChangeText={setDescription}
              placeholder="Describe your recipe"
              maxLength={200}
            />
          </View>

          {/* Caption */}
          <View style={{ marginBottom: 16 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Caption (Optional)
            </Text>
            <Input
              value={caption}
              onChangeText={setCaption}
              placeholder="Add a short caption"
              maxLength={200}
            />
            <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4 }}>
              {caption.length}/200
            </Text>
          </View>

          {/* Style ComboBox */}
          <View style={{ marginBottom: 16 }}>
            <ComboBox
              label="Cuisine Style"
              value={style}
              onChange={setStyle}
              presets={styleOptions}
              placeholder="Select cuisine style"
            />
          </View>

          {/* Meal Type ComboBox */}
          <View style={{ marginBottom: 16 }}>
            <ComboBox
              label="Meal Type (Optional)"
              value={mealType}
              onChange={setMealType}
              presets={mealTypeOptions}
              placeholder="Select meal type"
            />
          </View>

          {/* Spice Level ComboBox */}
          <View style={{ marginBottom: 16 }}>
            <ComboBox
              label="Spice Level (Optional)"
              value={spiceLevel}
              onChange={setSpiceLevel}
              presets={spiceLevelOptions}
              placeholder="Select spice level"
            />
          </View>

          {/* Course Type ComboBox */}
          <View style={{ marginBottom: 16 }}>
            <ComboBox
              label="Course Type (Optional)"
              value={courseType}
              onChange={setCourseType}
              presets={courseTypeOptions}
              placeholder="Select course type"
            />
          </View>

          {/* Dietary Tags */}
          <View style={{ marginBottom: 16 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Dietary Tags
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DIETARY_TAGS.map(tag => (
                <TouchableOpacity
                  key={tag.id}
                  style={[
                    styles.dietaryTag,
                    {
                      backgroundColor: selectedTags.includes(tag.id) ? colors.accentPrimary : colors.backgroundSecondary,
                      borderColor: selectedTags.includes(tag.id) ? colors.accentPrimary : colors.border,
                    }
                  ]}
                  onPress={() => handleToggleTag(tag.id)}
                >
                  <Text 
                    size="sm" 
                    style={{ 
                      color: selectedTags.includes(tag.id) ? colors.background : colors.text 
                    }}
                  >
                    {tag.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Custom Tags */}
          <View style={{ marginBottom: 16 }}>
            <TagInput
              label="Custom Tags (Optional)"
              tags={customTags}
              onChange={setCustomTags}
              maxTags={10}
              maxLength={50}
              placeholder="Add a custom tag"
            />
          </View>
        </View>

        {/* Action Buttons */}
        <View style={{ gap: 12, marginBottom: 16 }}>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            loading={isPosting}
            disabled={isPosting}
            onPress={handlePostRecipe}
          >
            Post Recipe
          </Button>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            disabled={isPosting}
            onPress={handleDiscard}
          >
            Discard
          </Button>
        </View>

        {/* Original Prompt (for reference) */}
        {recipe.prompt && (
          <View
            style={{
              backgroundColor: colors.backgroundSecondary,
              borderRadius: 12,
              padding: 16,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Ionicons name="bulb-outline" size={16} color={colors.textSecondary} />
              <Text size="sm" weight="medium" style={{ color: colors.textSecondary }}>
                Original Prompt
              </Text>
            </View>
            <Text size="sm" style={{ color: colors.text }}>
              {recipe.prompt}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dietaryTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  customTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(168,197,168,0.15)',
  },
});
