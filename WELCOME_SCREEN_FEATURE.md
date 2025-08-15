# Welcome Screen Feature

## Overview

The Welcome Screen feature collects data from new users by asking them what they plan to use Bold Notes for. This feature is controlled by a feature flag and only appears for first-time users.

## Features

- **Feature Flag Controlled**: The feature is enabled/disabled via the `welcome-screen-data-collection` feature flag
- **First-Time User Only**: Only shows for users who haven't seen it before
- **Three Options**: Users can choose between Work, School, or Other
- **PostHog Integration**: User choices are recorded as user attributes and events
- **Multi-language Support**: Fully translated into all supported languages
- **Reusable Component**: The modal can be easily integrated into other screens

## Implementation Details

### Components

1. **WelcomeModal** (`src/components/WelcomeModal.tsx`)

   - Reusable modal component
   - Displays welcome message and three options
   - Handles user selection and modal closing

2. **useWelcomeScreen Hook** (`src/hooks/useWelcomeScreen.ts`)
   - Manages welcome screen state
   - Checks if user has seen the welcome screen before
   - Handles PostHog tracking and AsyncStorage persistence

### Integration

The welcome screen is integrated into the `NotesListScreen` and will automatically appear for new users when:

- The feature flag `welcome-screen-data-collection` is enabled
- The user hasn't seen the welcome screen before (checked via AsyncStorage)

### PostHog Tracking

When a user selects an option, the following data is sent to PostHog:

**User Attributes:**

- `use_case`: The selected option ('work', 'school', or 'other')
- `welcome_screen_completed`: Boolean indicating completion
- `welcome_screen_completed_at`: Timestamp of completion

**Event:**

- `welcome_screen_option_selected` with properties:
  - `option`: The selected option
  - `user_id`: The user's ID

### Feature Flag

The feature is controlled by the PostHog feature flag:

- **Flag Name**: `welcome-screen-data-collection`
- **Type**: Boolean flag
- **Default**: Disabled (can be enabled via PostHog dashboard)

### Persistence

The welcome screen state is persisted using AsyncStorage with the key:
`welcome_screen_shown_{userId}`

This ensures the modal only appears once per user.

## Usage

### For New Users

1. User logs in for the first time
2. If the feature flag is enabled, the welcome modal appears
3. User selects one of three options: Work, School, or Other
4. Selection is recorded in PostHog and AsyncStorage
5. Modal closes and user continues to the main app

### For Existing Users

- The welcome modal will not appear for users who have already completed it
- The state is persisted across app sessions

## Testing

The feature includes comprehensive tests:

- **WelcomeModal.test.tsx**: Tests the modal component rendering and interactions
- **useWelcomeScreen.test.tsx**: Tests the hook logic and state management

Run tests with:

```bash
npm test
```

## Internationalization

The welcome screen supports all app languages:

- English: "What do you plan to use Bold Notes for?"
- Spanish: "¿Para qué planeas usar Bold Notes?"
- French: "À quoi prévoyez-vous d'utiliser Bold Notes ?"
- German: "Wofür planen Sie, Bold Notes zu verwenden?"
- Italian: "Per cosa prevedi di utilizzare Bold Notes?"
- Portuguese: "Para que você planeja usar o Bold Notes?"
- Japanese: "Bold Notes を何に使用する予定ですか？"
- Korean: "Bold Notes를 무엇에 사용할 계획인가요?"

## Future Enhancements

Potential improvements for the welcome screen:

1. **Additional Options**: More specific use cases
2. **Custom Input**: Allow users to enter their own use case
3. **Onboarding Flow**: Integrate with a broader onboarding experience
4. **A/B Testing**: Test different question formats or options
5. **Analytics Dashboard**: Create dashboards to analyze user responses

## Troubleshooting

### Common Issues

1. **Modal not appearing**: Check if the feature flag is enabled in PostHog
2. **Modal appearing for existing users**: Check AsyncStorage for the user's completion status
3. **PostHog events not firing**: Verify PostHog configuration and user identification

### Debug Information

The hook includes console logging for debugging:

- Error logging for AsyncStorage operations
- Error logging for PostHog operations

## Security Considerations

- User data is only stored locally and in PostHog
- No sensitive information is collected
- Feature flag ensures controlled rollout
- User consent is implicit through app usage
