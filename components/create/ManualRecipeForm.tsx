import { useState } from 'react';
import { View, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Input, TextArea, Button, ComboBox, TagInput, type ComboBoxOption } from '@components/base';
import { useTheme } from '@contexts';
import { RECIPE_STYLES, DIETARY_TAGS } from '@services/recipeGeneration';
import { MEAL_TYPES, SPICE_LEVELS, COURSE_TYPES } from '@types/database';

interface ManualIngredient {
  name: string;
  amount: string;
  unit?: string;
}

interface ManualRecipeData {
  title: string;
  description: string;
  caption?: string;
  ingredients: ManualIngredient[];
  steps: string[];
  style: string;
  dietaryTags: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  prepTime: number;
  cookTime: number;
  servings: number;
  mealType?: string;
  spiceLevel?: string;
  courseType?: string;
  customTags?: string[];
}

interface ManualRecipeFormProps {
  onSaveDraft: (recipe: ManualRecipeData) => Promise<void>;
  onPreview: (recipe: ManualRecipeData) => void;
  isSaving: boolean;
}

export function ManualRecipeForm({ onSaveDraft, onPreview, isSaving }: ManualRecipeFormProps) {
  const { colors } = useTheme();

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [caption, setCaption] = useState('');
  const [ingredients, setIngredients] = useState<ManualIngredient[]>([{ name: '', amount: '', unit: '' }]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [style, setStyle] = useState('comfort');
  const [dietaryTags, setDietaryTags] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [prepTime, setPrepTime] = useState('30');
  const [cookTime, setCookTime] = useState('30');
  const [servings, setServings] = useState('4');
  const [mealType, setMealType] = useState('');
  const [spiceLevel, setSpiceLevel] = useState('');
  const [courseType, setCourseType] = useState('');
  const [customTags, setCustomTags] = useState<string[]>([]);

  // Validation errors
  const [titleError, setTitleError] = useState('');
  const [ingredientsError, setIngredientsError] = useState('');
  const [stepsError, setStepsError] = useState('');

  // UI state
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [showDifficultyPicker, setShowDifficultyPicker] = useState(false);

  // Ingredient management
  const addIngredient = () => {
    setIngredients([...ingredients, { name: '', amount: '', unit: '' }]);
  };

  const removeIngredient = (index: number) => {
    if (ingredients.length > 1) {
      setIngredients(ingredients.filter((_, i) => i !== index));
    }
  };

  const updateIngredient = (index: number, field: 'name' | 'amount' | 'unit', value: string) => {
    const updated = [...ingredients];
    updated[index][field] = value;
    setIngredients(updated);
    setIngredientsError('');
  };

  // Step management
  const addStep = () => {
    setSteps([...steps, '']);
  };

  const removeStep = (index: number) => {
    if (steps.length > 1) {
      setSteps(steps.filter((_, i) => i !== index));
    }
  };

  const updateStep = (index: number, value: string) => {
    const updated = [...steps];
    updated[index] = value;
    setSteps(updated);
    setStepsError('');
  };

  // Validation
  const validateForm = (): boolean => {
    let isValid = true;

    // Title validation
    if (title.trim().length < 3) {
      setTitleError('Title must be at least 3 characters');
      isValid = false;
    } else if (title.trim().length > 200) {
      setTitleError('Title must be less than 200 characters');
      isValid = false;
    } else {
      setTitleError('');
    }

    // Ingredients validation
    const validIngredients = ingredients.filter(ing => ing.name.trim().length > 0);
    if (validIngredients.length === 0) {
      setIngredientsError('Add at least one ingredient');
      isValid = false;
    } else {
      setIngredientsError('');
    }

    // Steps validation
    const validSteps = steps.filter(step => step.trim().length > 0);
    if (validSteps.length === 0) {
      setStepsError('Add at least one step');
      isValid = false;
    } else {
      setStepsError('');
    }

    return isValid;
  };

  // Build recipe data
  const buildRecipeData = (): ManualRecipeData => {
    // Filter out empty ingredients and steps
    const validIngredients = ingredients.filter(ing => ing.name.trim().length > 0);
    const validSteps = steps.filter(step => step.trim().length > 0);

    return {
      title: title.trim(),
      description: description.trim(),
      caption: caption.trim() || undefined,
      ingredients: validIngredients,
      steps: validSteps,
      style,
      dietaryTags,
      difficulty,
      prepTime: parseInt(prepTime) || 0,
      cookTime: parseInt(cookTime) || 0,
      servings: parseInt(servings) || 1,
      mealType: mealType || undefined,
      spiceLevel: spiceLevel || undefined,
      courseType: courseType || undefined,
      customTags: customTags.length > 0 ? customTags : undefined,
    };
  };

  const handleSaveDraft = async () => {
    if (!validateForm()) {
      Alert.alert('validation error', 'please fix the errors before saving.');
      return;
    }

    const recipeData = buildRecipeData();
    await onSaveDraft(recipeData);
  };

  const handlePreview = () => {
    if (!validateForm()) {
      Alert.alert('validation error', 'please fix the errors before previewing.');
      return;
    }

    const recipeData = buildRecipeData();
    onPreview(recipeData);
  };

  const handleDiscard = () => {
    Alert.alert(
      'discard recipe?',
      'Are you sure you want to discard this recipe? All progress will be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            // Reset form
            setTitle('');
            setDescription('');
            setCaption('');
            setIngredients([{ name: '', amount: '', unit: '' }]);
            setSteps(['']);
            setDietaryTags([]);
          },
        },
      ]
    );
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

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text size="sm" style={{ color: colors.textSecondary }}>
          Build your recipe from scratch with complete control.
        </Text>
      </View>

      {/* Title */}
      <View style={styles.section}>
        <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
          Recipe Title *
        </Text>
        <Input
          value={title}
          onChangeText={(text) => {
            setTitle(text);
            setTitleError('');
          }}
          placeholder="e.g., Grandma's Apple Pie"
          maxLength={200}
          error={titleError}
        />
      </View>

      {/* Description */}
      <View style={styles.section}>
        <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
          Description
        </Text>
        <TextArea
          value={description}
          onChangeText={setDescription}
          placeholder="Describe your recipe (optional)"
          maxLength={500}
        />
      </View>

      {/* Caption */}
      <View style={styles.section}>
        <Text size="sm" weight="semibold" style={{ color: colors.text, marginBottom: 8 }}>
          Caption (Optional)
        </Text>
        <Input
          value={caption}
          onChangeText={setCaption}
          placeholder="A short caption for your recipe"
          maxLength={200}
        />
        <Text size="xs" style={{ color: colors.textSecondary, marginTop: 4 }}>
          {caption.length}/200
        </Text>
      </View>

      {/* Ingredients */}
      <View style={styles.section}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text size="sm" weight="semibold" style={{ color: colors.text }}>
            Ingredients *
          </Text>
          <TouchableOpacity onPress={addIngredient} style={styles.addButton}>
            <Ionicons name="add-circle" size={24} color={colors.accentPrimary} />
            <Text size="sm" weight="medium" style={{ color: colors.accentPrimary, marginLeft: 4 }}>
              Add
            </Text>
          </TouchableOpacity>
        </View>
        
        {ingredients.map((ingredient, index) => (
          <View key={index} style={styles.ingredientRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Input
                value={ingredient.amount}
                onChangeText={(text) => updateIngredient(index, 'amount', text)}
                placeholder="Amount"
              />
            </View>
            <View style={{ flex: 0.8, marginRight: 8 }}>
              <Input
                value={ingredient.unit || ''}
                onChangeText={(text) => updateIngredient(index, 'unit', text)}
                placeholder="Unit"
              />
            </View>
            <View style={{ flex: 2, marginRight: 8 }}>
              <Input
                value={ingredient.name}
                onChangeText={(text) => updateIngredient(index, 'name', text)}
                placeholder="Ingredient"
              />
            </View>
            {ingredients.length > 1 && (
              <TouchableOpacity onPress={() => removeIngredient(index)} style={styles.removeButton}>
                <Ionicons name="close-circle" size={24} color={colors.error} />
              </TouchableOpacity>
            )}
          </View>
        ))}
        
        {ingredientsError && (
          <Text size="xs" style={{ color: colors.error, marginTop: 4 }}>
            {ingredientsError}
          </Text>
        )}
      </View>

      {/* Steps */}
      <View style={styles.section}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <Text size="sm" weight="semibold" style={{ color: colors.text }}>
            Steps *
          </Text>
          <TouchableOpacity onPress={addStep} style={styles.addButton}>
            <Ionicons name="add-circle" size={24} color={colors.accentPrimary} />
            <Text size="sm" weight="medium" style={{ color: colors.accentPrimary, marginLeft: 4 }}>
              Add
            </Text>
          </TouchableOpacity>
        </View>
        
        {steps.map((step, index) => (
          <View key={index} style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text size="sm" weight="bold" style={{ color: colors.accentPrimary }}>
                {index + 1}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <TextArea
                value={step}
                onChangeText={(text) => updateStep(index, text)}
                placeholder={`Step ${index + 1}`}
                maxLength={500}
              />
            </View>
            {steps.length > 1 && (
              <TouchableOpacity onPress={() => removeStep(index)} style={styles.removeButton}>
                <Ionicons name="close-circle" size={24} color={colors.error} />
              </TouchableOpacity>
            )}
          </View>
        ))}
        
        {stepsError && (
          <Text size="xs" style={{ color: colors.error, marginTop: 4 }}>
            {stepsError}
          </Text>
        )}
      </View>

      {/* Metadata Section */}
      <View style={styles.section}>
        <Text size="base" weight="semibold" style={{ color: colors.text, marginBottom: 16 }}>
          Details
        </Text>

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

        {/* Difficulty Picker */}
        <View style={{ marginBottom: 16 }}>
          <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
            Difficulty
          </Text>
          <TouchableOpacity
            onPress={() => setShowDifficultyPicker(!showDifficultyPicker)}
            style={[styles.picker, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
          >
            <Text size="base" style={{ color: colors.text }}>
              {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
            </Text>
            <Ionicons
              name={showDifficultyPicker ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {showDifficultyPicker && (
            <View style={[styles.pickerDropdown, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              {(['easy', 'medium', 'hard'] as const).map((level, index) => (
                <TouchableOpacity
                  key={level}
                  onPress={() => {
                    setDifficulty(level);
                    setShowDifficultyPicker(false);
                  }}
                  style={[
                    styles.pickerItem,
                    { borderBottomColor: colors.border },
                    index < 2 && { borderBottomWidth: 1 },
                    difficulty === level && { backgroundColor: colors.accentPrimary + '20' }
                  ]}
                >
                  <Text
                    size="base"
                    weight={difficulty === level ? 'semibold' : 'regular'}
                    style={{ color: difficulty === level ? colors.accentPrimary : colors.text }}
                  >
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Time & Servings */}
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Prep Time (min)
            </Text>
            <Input
              value={prepTime}
              onChangeText={setPrepTime}
              keyboardType="numeric"
              placeholder="30"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Cook Time (min)
            </Text>
            <Input
              value={cookTime}
              onChangeText={setCookTime}
              keyboardType="numeric"
              placeholder="30"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Servings
            </Text>
            <Input
              value={servings}
              onChangeText={setServings}
              keyboardType="numeric"
              placeholder="4"
            />
          </View>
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
                    backgroundColor: dietaryTags.includes(tag.id) ? colors.accentPrimary : colors.backgroundSecondary,
                    borderColor: dietaryTags.includes(tag.id) ? colors.accentPrimary : colors.border,
                  }
                ]}
                onPress={() => {
                  if (dietaryTags.includes(tag.id)) {
                    setDietaryTags(dietaryTags.filter(t => t !== tag.id));
                  } else {
                    setDietaryTags([...dietaryTags, tag.id]);
                  }
                }}
              >
                <Text 
                  size="sm" 
                  style={{ 
                    color: dietaryTags.includes(tag.id) ? colors.background : colors.text 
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
      <View style={styles.actions}>
        <Button
          variant="primary"
          size="lg"
          fullWidth
          loading={isSaving}
          disabled={isSaving}
          onPress={handleSaveDraft}
        >
          Save as Draft
        </Button>
        
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          disabled={isSaving}
          onPress={handlePreview}
        >
          Preview & Publish
        </Button>

        <Button
          variant="ghost"
          size="md"
          fullWidth
          disabled={isSaving}
          onPress={handleDiscard}
        >
          Discard
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  removeButton: {
    padding: 4,
  },
  picker: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  pickerDropdown: {
    borderRadius: 12,
    marginTop: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  pickerItem: {
    padding: 14,
  },
  dietaryTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  actions: {
    gap: 12,
    marginBottom: 32,
  },
});

