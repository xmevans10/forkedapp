# ESLint Setup for JSX Text Rendering Validation

## Overview
ESLint has been configured to catch JSX text rendering errors before runtime. This will help prevent the "Text strings must be rendered within a <Text> component" errors that React Native throws.

## Configuration Files

### `eslint.config.js`
- Main ESLint configuration using ESLint v9 flat config format
- Configured with TypeScript parser for `.ts` and `.tsx` files
- Includes React Native specific rules

### `.eslintignore`
- Excludes node_modules, build outputs, and platform-specific directories

## Key Rules Enabled

### `react-native/no-raw-text` (ERROR)
**Critical rule for catching text rendering errors**

This rule catches:
- Raw text strings rendered outside `<Text>` components
- Whitespace rendered outside `<Text>` components
- Template literals rendered outside `<Text>` components

**Configuration:**
```javascript
'react-native/no-raw-text': [
  'error',
  {
    skip: ['Text', 'Button'], // Button wraps children in Text internally
  },
]
```

### Other React Native Rules
- `react-native/no-inline-styles`: Warns about inline styles (warn level)
- `react-native/no-unused-styles`: Warns about unused StyleSheet styles
- `react-native/split-platform-components`: Suggests platform-specific components
- `react-native/no-single-element-style-arrays`: Warns about unnecessary style arrays

### React Hooks Rules
- `react-hooks/rules-of-hooks`: Enforces Rules of Hooks (error level)
- `react-hooks/exhaustive-deps`: Warns about missing dependencies (warn level)

## Usage

### Run Linting
```bash
# Lint all files
npm run lint

# Fix auto-fixable issues
npm run lint:fix

# Lint only JSX files with text rendering rule
npm run lint:jsx
```

### Lint Specific Files
```bash
npm run lint -- "path/to/file.tsx"
```

### Pre-commit Hook
ESLint is now part of the precommit script:
```bash
npm run precommit  # Runs tests, import checks, and linting
```

## Current Status

**13 JSX text rendering errors found** across the codebase:
- Most are in component files with raw text or template literals
- Errors are caught before runtime
- Each error needs to be fixed by wrapping text in `<Text>` component

## Common Patterns That Trigger Errors

### ❌ Problematic Patterns
```tsx
// Raw text in View
<View>
  Some text here
</View>

// Raw text in TouchableOpacity
<TouchableOpacity>
  Click me
</TouchableOpacity>

// Template literal outside Text
<View>
  {`Count: ${count}`}
</View>

// Conditional string rendering
{condition && 'some text'}
```

### ✅ Correct Patterns
```tsx
// Text wrapped in Text component
<View>
  <Text>Some text here</Text>
</View>

// Template literal in Text
<Text>{`Count: ${count}`}</Text>

// Conditional rendering with Text
{condition && <Text>some text</Text>}

// Text in Button (Button wraps children in Text)
<Button>Click me</Button>
```

## Integration with CI/CD

To enforce linting in CI/CD, add to your workflow:
```yaml
- name: Run ESLint
  run: npm run lint
```

## Notes

1. **Button Component**: The `Button` component is excluded from the rule because it wraps children in a `Text` component internally.

2. **Whitespace**: The rule also catches whitespace-only text nodes, which can cause React Native errors.

3. **Template Literals**: Template literals are detected and must be wrapped in `Text` components.

4. **False Positives**: If you have a component that wraps text internally but isn't recognized, add it to the `skip` array in the rule configuration.

## Next Steps

1. **Fix Existing Errors**: Review and fix the 13 errors found by ESLint
2. **IDE Integration**: Configure your IDE to show ESLint errors in real-time
3. **Team Training**: Ensure team members understand React Native text rendering requirements

## IDE Integration

### VS Code
Install the ESLint extension and it will show errors in real-time.

### Other IDEs
Most modern IDEs support ESLint. Check your IDE's documentation for setup instructions.



