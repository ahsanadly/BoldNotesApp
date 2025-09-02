# Google Calendar Integration

This document explains how to use the new Google Calendar integration components that display today's events and meetings on the NotesList screen.

## Components Overview

### 1. GoogleCalendarService (`src/lib/googleCalendarService.ts`)

A service class that handles all Google Calendar API interactions:

- Fetches today's events
- Fetches upcoming events
- Fetches meeting events
- Handles event formatting and time calculations

### 2. EventCard (`src/components/EventCard.tsx`)

A reusable component that displays individual calendar events:

- Shows event title, time, duration, location, and attendees
- Different icons for meetings, location-based events, and regular events
- Compact and full-size display modes
- Handles event press actions

### 3. EventsList (`src/components/EventsList.tsx`)

A container component that displays a list of events:

- Configurable title and subtitle
- Pull-to-refresh functionality
- "View All" functionality with expandable lists
- Loading states and empty states
- Error handling

### 4. TodayEventsSection (`src/components/TodayEventsSection.tsx`)

A specialized component for the NotesList screen:

- Shows today's events and meetings
- Compact display mode
- Handles event interactions (join meetings, view details)
- Only renders when there are events or loading states

### 5. useGoogleCalendar Hook (`src/hooks/useGoogleCalendar.ts`)

A custom hook that manages Google Calendar state:

- Automatically fetches events when authenticated
- Handles access token management
- Provides loading, error, and refresh states
- Integrates with Supabase authentication

## Usage

### Basic Integration

The `TodayEventsSection` is automatically integrated into the NotesList screen and will display when:

1. User is authenticated with Google
2. There are events for today
3. The component is in a loading state

### Custom Implementation

To use these components elsewhere in your app:

```tsx
import {useGoogleCalendar} from '../hooks/useGoogleCalendar';
import EventsList from '../components/EventsList';
import EventCard from '../components/EventCard';

const MyComponent = () => {
  const {
    todayEvents,
    upcomingEvents,
    meetingEvents,
    loading,
    refreshing,
    error,
    refreshEvents,
  } = useGoogleCalendar();

  return (
    <View>
      <EventsList
        events={todayEvents}
        title="Today's Events"
        loading={loading}
        onRefresh={refreshEvents}
        onEventPress={event => console.log('Event pressed:', event)}
      />
    </View>
  );
};
```

## Authentication Requirements

The integration requires:

1. Google OAuth authentication (already configured in IntroSlider)
2. Calendar and Meet API scopes (already added)
3. Valid access token from Supabase session

## API Scopes Used

- `https://www.googleapis.com/auth/calendar.readonly` - Read calendar events
- `https://www.googleapis.com/auth/meetings.space.readonly` - Read meeting information
- `https://www.googleapis.com/auth/drive.meet.readonly` - Read meeting files

## Features

### Event Types

- **Regular Events**: Standard calendar events
- **Meetings**: Events with conference data or "meet" in title/description
- **Location Events**: Events with location information

### Display Modes

- **Compact**: Minimal information for space-constrained layouts
- **Full**: Complete event details with all metadata

### Interactions

- **Event Press**: Shows event details or meeting join options
- **Pull to Refresh**: Updates events from Google Calendar
- **View All**: Expands list or navigates to full calendar view

## Error Handling

The components gracefully handle:

- Network errors
- Authentication failures
- Empty event lists
- API rate limiting

## Performance Optimizations

- Events are fetched in parallel
- Components use React.memo and useCallback
- FlatList optimizations for large event lists
- Debounced refresh operations

## Future Enhancements

Potential improvements:

- Event creation and editing
- Meeting recording integration
- Calendar view navigation
- Event reminders and notifications
- Multi-calendar support
