# Push Notifications for Meeting Reminders

This document explains the push notification system implemented for meeting reminders in the Bold Notes app.

## Features

### 1. Meeting Reminder Notifications

- Automatically schedules notifications 10 minutes before each meeting
- Notifications appear when the app is in foreground, background, or closed
- Tapping a notification navigates to the calendar screen
- Option to start recording directly from the notification

### 2. Test Notifications

- Two test buttons on the Events screen for testing notifications
- "Test Now" button shows notification immediately
- "Test in 10s" button shows notification after 10 seconds (allows testing background behavior)

### 3. Processing Complete Notifications

- Automatically shows notification when note processing finishes
- Works for audio recordings, file uploads, and YouTube videos
- Tapping notification simply opens the app (user sees their new note naturally)

## Implementation

### Core Components

#### 1. NotificationService (`src/lib/notificationService.ts`)

- Singleton service that manages all notification functionality
- Handles Firebase messaging setup and permissions
- Schedules meeting reminders automatically
- Manages notification state persistence

#### 2. useNotifications Hook (`src/hooks/useNotifications.ts`)

- React hook for easy integration with notification service
- Provides methods for scheduling reminders and showing test notifications
- Manages scheduled notifications state

#### 3. EventsScreen Integration

- Automatically schedules reminders when events are loaded
- Shows test notification buttons when Google Calendar is connected
- Handles navigation from notifications

### Key Methods

#### NotificationService

- `initialize()`: Sets up Firebase messaging and permissions
- `scheduleMeetingReminders(events)`: Schedules 10-minute reminders for all upcoming meetings
- `showTestNotification(delay)`: Shows test notification with optional delay
- `navigateToCalendar()`: Handles navigation to calendar screen from notifications

#### useNotifications Hook

- `showTestNotification(delay)`: Shows test notification
- `scheduleMeetingReminders(events)`: Schedules meeting reminders
- `cancelEventReminder(eventId)`: Cancels specific event reminder

## Usage

### Automatic Scheduling

Meeting reminders are automatically scheduled when:

1. User connects to Google Calendar
2. Events are loaded from Google Calendar API
3. Events are refreshed

### Manual Testing

1. Navigate to the Events screen
2. Ensure Google Calendar is connected
3. Use the test buttons at the bottom:
   - "Test Now": Shows notification immediately
   - "Test in 10s": Shows notification after 10 seconds (push app to background to test)

### Notification Behavior

- **Foreground**: Shows alert dialog with options to start recording or view calendar
- **Background/Closed**: Shows system notification that navigates to calendar when tapped

## Technical Details

### Firebase Integration

- Uses `@react-native-firebase/messaging` for push notifications
- Handles foreground, background, and closed app states
- Manages notification permissions and token handling

### Local Notification Scheduling

- Uses `@notifee/react-native` for reliable local notifications
- **24-hour limit**: Only schedules local notifications for meetings within 24 hours
- **Long-term meetings**: Tracked locally and rescheduled when app opens
- **Background reliability**: Notifications fire even when app is closed

### Navigation

- Uses React Navigation's `navigationRef` for deep linking
- Notifications navigate to the Events screen
- Recording notifications can navigate directly to Recording screen

### State Management

- Scheduled notifications are persisted using AsyncStorage
- Notifications are cleared when events are refreshed
- Singleton pattern ensures consistent state across the app
- **Rescheduling**: Automatically reschedules notifications for meetings now within 24 hours

## Future Enhancements

### Potential Improvements

1. **Local Notifications**: Use a proper local notification library for more reliable scheduling
2. **Backend Integration**: Send push notifications via backend for better reliability
3. **Customizable Timing**: Allow users to set custom reminder times (5, 10, 15 minutes)
4. **Notification History**: Track and display notification history
5. **Smart Scheduling**: Only schedule reminders for meetings that haven't been recorded yet

### Production Considerations

1. **Error Handling**: Add more robust error handling for notification failures
2. **Analytics**: Track notification engagement and effectiveness
3. **User Preferences**: Add settings to enable/disable meeting reminders
4. **Battery Optimization**: Handle Android battery optimization for background notifications

## Testing

### Test Scenarios

1. **Connect Google Calendar**: Verify notifications are scheduled for upcoming meetings
2. **Test Now Button**: Verify immediate notification appears
3. **Test in 10s Button**: Push app to background, verify notification appears after 10 seconds
4. **Notification Tap**: Verify tapping notification navigates to calendar screen
5. **Multiple Meetings**: Verify reminders are scheduled for all upcoming meetings
6. **Event Refresh**: Verify old reminders are cleared and new ones are scheduled

### Debug Information

- Check console logs for notification scheduling and Firebase messaging events
- Verify Firebase configuration in `ios/GoogleService-Info.plist` and `android/app/google-services.json`
- Ensure notification permissions are granted in device settings
