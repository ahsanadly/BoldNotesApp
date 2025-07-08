# React Native Coding Standards & Design Patterns

## 🎯 Component Quality Standards

### Modal Design Patterns

#### 1. **Modal Structure & Layout**

```typescript
// ✅ CORRECT: Professional modal structure
<Modal
  visible={showModal}
  transparent={true}
  animationType="fade"
  onRequestClose={handleClose}>
  <View style={styles.modalOverlay}>
    <View style={styles.modalContainer}>{/* Content */}</View>
  </View>
</Modal>
```

#### 2. **Modal Styling Standards**

```typescript
// ✅ CORRECT: Professional modal styling
modalOverlay: {
  flex: 1,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  justifyContent: 'center',
  alignItems: 'center',
},
modalContainer: {
  backgroundColor: '#fff',
  padding: 24,
  borderRadius: 20,
  width: '85%',
  maxWidth: 400,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.25,
  shadowRadius: 20,
  elevation: 10,
},
```

#### 3. **Icon Integration**

```typescript
// ✅ CORRECT: Icon with background container
<View style={styles.iconContainer}>
  <MaterialIcon name="alert-circle" size={24} color="#FF6B35" />
</View>

iconContainer: {
  width: 40,
  height: 40,
  borderRadius: 20,
  backgroundColor: '#FFF5F5',
  justifyContent: 'center',
  alignItems: 'center',
  marginRight: 12,
},
```

### Typography Standards

#### 1. **Font Hierarchy**

```typescript
// ✅ CORRECT: Consistent font usage
const FONTS = {
  MANROPE: {
    REGULAR: 'Manrope-Regular',
    MEDIUM: 'Manrope-Medium',
    BOLD: 'Manrope-Bold',
  }
};

// Usage patterns:
title: {
  fontSize: 20,
  fontFamily: FONTS.MANROPE.BOLD,
  color: '#333',
},
description: {
  fontSize: 16,
  lineHeight: 24,
  fontFamily: FONTS.MANROPE.REGULAR,
  color: '#666',
},
```

#### 2. **Text Alignment & Spacing**

```typescript
// ✅ CORRECT: Proper text styling
modalDescription: {
  fontSize: 16,
  lineHeight: 24,
  color: '#666',
  fontFamily: FONTS.MANROPE.REGULAR,
  marginBottom: 24,
  textAlign: 'center', // For modal descriptions
},
```

### Button Design Patterns

#### 1. **Button Structure**

```typescript
// ✅ CORRECT: Professional button design
<TouchableOpacity
  style={[styles.button, styles.primaryButton]}
  onPress={handleAction}>
  <Text style={styles.buttonText}>Action</Text>
</TouchableOpacity>
```

#### 2. **Button Styling Standards**

```typescript
// ✅ CORRECT: Button styling patterns
button: {
  flex: 1,
  paddingVertical: 14,
  paddingHorizontal: 20,
  borderRadius: 12,
  alignItems: 'center',
  justifyContent: 'center',
},

// Primary/Destructive button
primaryButton: {
  backgroundColor: '#FF3B30',
  shadowColor: '#FF3B30',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.3,
  shadowRadius: 4,
  elevation: 3,
},

// Secondary/Cancel button
secondaryButton: {
  backgroundColor: '#F5F6F8',
  borderWidth: 1,
  borderColor: '#E0E0E0',
},

buttonText: {
  fontSize: 16,
  fontFamily: FONTS.MANROPE.MEDIUM,
  color: '#fff', // For primary buttons
},
```

### Color Standards

#### 1. **Color Palette**

```typescript
// ✅ CORRECT: Consistent color usage
const COLORS = {
  // Primary colors
  primary: '#FF3B30',
  secondary: '#F5F6F8',

  // Text colors
  textPrimary: '#333',
  textSecondary: '#666',
  textLight: '#999',

  // Background colors
  background: '#fff',
  backgroundLight: '#F5F6F8',

  // Border colors
  border: '#E0E0E0',

  // Status colors
  warning: '#FF6B35',
  success: '#34C759',
  error: '#FF3B30',
};
```

### Spacing & Layout Standards

#### 1. **Consistent Spacing**

```typescript
// ✅ CORRECT: Standard spacing values
const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Usage:
marginBottom: SPACING.xl, // 20
padding: SPACING.xxl,     // 24
gap: SPACING.md,          // 12
```

#### 2. **Layout Patterns**

```typescript
// ✅ CORRECT: Flex layout patterns
container: {
  flex: 1,
  backgroundColor: '#fff',
},
row: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
},
center: {
  justifyContent: 'center',
  alignItems: 'center',
},
```

### State Management Standards

#### 1. **Modal State Pattern**

```typescript
// ✅ CORRECT: Modal state management
const [showModal, setShowModal] = useState(false);

const openModal = () => setShowModal(true);
const closeModal = () => setShowModal(false);
const confirmAction = () => {
  // Perform action
  closeModal();
};
```

#### 2. **Event Handler Naming**

```typescript
// ✅ CORRECT: Clear event handler names
const handleConfirmAction = () => {
  /* ... */
};
const handleCancelAction = () => {
  /* ... */
};
const handleModalClose = () => {
  /* ... */
};
```

### Component Organization Standards

#### 1. **Import Order**

```typescript
// ✅ CORRECT: Organized imports
// 1. React imports
import React, {useState, useRef, useEffect} from 'react';

// 2. React Native imports
import {View, Text, StyleSheet, TouchableOpacity, Modal} from 'react-native';

// 3. Third-party libraries
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// 4. Local imports
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
```

#### 2. **Component Structure**

```typescript
// ✅ CORRECT: Component organization
export default function ComponentName() {
  // 1. State declarations
  const [state, setState] = useState(initialValue);

  // 2. Refs
  const ref = useRef(null);

  // 3. Effects
  useEffect(() => {
    // Effect logic
  }, [dependencies]);

  // 4. Event handlers
  const handleAction = () => {
    // Handler logic
  };

  // 5. Render helpers
  const renderItem = () => {
    // Render logic
  };

  // 6. Main render
  return <View style={styles.container}>{/* Component content */}</View>;
}
```

### Accessibility Standards

#### 1. **Touch Targets**

```typescript
// ✅ CORRECT: Minimum touch target size
button: {
  minHeight: 44, // iOS minimum
  minWidth: 44,
  paddingVertical: 14,
  paddingHorizontal: 20,
},
```

#### 2. **Modal Accessibility**

```typescript
// ✅ CORRECT: Accessible modal
<Modal
  visible={showModal}
  transparent={true}
  animationType="fade"
  onRequestClose={handleClose} // Android back button
  accessible={true}
  accessibilityLabel="Confirmation modal">
```

### Performance Standards

#### 1. **Style Optimization**

```typescript
// ✅ CORRECT: StyleSheet usage
const styles = StyleSheet.create({
  // All styles here
});

// ❌ AVOID: Inline styles
<View style={{ backgroundColor: '#fff', padding: 20 }}>
```

#### 2. **Event Handler Optimization**

```typescript
// ✅ CORRECT: Memoized handlers for performance
const handleAction = useCallback(() => {
  // Handler logic
}, [dependencies]);
```

### Error Handling Standards

#### 1. **Try-Catch Patterns**

```typescript
// ✅ CORRECT: Proper error handling
const handleAction = async () => {
  try {
    setIsLoading(true);
    await performAction();
  } catch (error) {
    console.error('Action failed:', error);
    // Show user-friendly error message
  } finally {
    setIsLoading(false);
  }
};
```

### Testing Standards

#### 1. **Component Testing**

```typescript
// ✅ CORRECT: Test structure
describe('ComponentName', () => {
  it('should render correctly', () => {
    // Test logic
  });

  it('should handle user interactions', () => {
    // Test logic
  });
});
```

## 🚀 Quality Checklist

Before submitting any component, ensure:

- [ ] **Typography**: Uses consistent font families and sizes
- [ ] **Colors**: Follows the established color palette
- [ ] **Spacing**: Uses consistent spacing values
- [ ] **Layout**: Proper flex layouts and alignment
- [ ] **Accessibility**: Minimum touch targets and proper labels
- [ ] **Performance**: Uses StyleSheet and optimized handlers
- [ ] **Error Handling**: Proper try-catch blocks
- [ ] **State Management**: Clean state patterns
- [ ] **Code Organization**: Proper import order and structure
- [ ] **Documentation**: Clear comments for complex logic

## 📝 Naming Conventions

- **Components**: PascalCase (`ComponentName`)
- **Functions**: camelCase (`handleAction`)
- **Constants**: UPPER_SNAKE_CASE (`API_ENDPOINT`)
- **Styles**: camelCase (`modalContainer`)
- **Files**: kebab-case (`component-name.tsx`)

## 🎨 Design Principles

1. **Consistency**: Use established patterns and styles
2. **Clarity**: Clear visual hierarchy and user feedback
3. **Accessibility**: Inclusive design for all users
4. **Performance**: Optimized for smooth interactions
5. **Maintainability**: Clean, readable, and well-organized code

---

_This document should be updated as new patterns emerge and standards evolve._
