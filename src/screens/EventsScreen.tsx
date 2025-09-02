import {useNavigation} from '@react-navigation/native';
import {useFeatureFlag} from 'posthog-react-native';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useDispatch, useSelector} from 'react-redux';
import EventCard from '../components/EventCard';
import Header from '../components/Header';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {useNotes} from '../hooks/useNotes';
import {refreshGoogleToken} from '../lib/googleAuth';
import googleCalendarService, {GoogleEvent} from '../lib/googleCalendarService';
import {RootState} from '../store';
import {setGoogleTokens} from '../store/slices/authSlice';

const EventsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const {notes, loading: notesLoading, refetch: refetchNotes} = useNotes();

  const googleAccessToken = useSelector(
    (state: RootState) => state.auth.googleAccessToken,
  );
  const googleRefreshToken = useSelector(
    (state: RootState) => state.auth.googleRefreshToken,
  );
  const tokenExpiresAt = useSelector(
    (state: RootState) => state.auth.googleAccessTokenExpiresAt,
  );
  const user = useSelector((state: RootState) => state.auth.user);
  const localNotes = useSelector((state: RootState) => state.localNotes.notes);

  const [events, setEvents] = useState<GoogleEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLiveActivityEnabled = useFeatureFlag('live-activity-recording');

  const ensureFreshAccessToken = useCallback(async (): Promise<
    string | null
  > => {
    try {
      if (!googleAccessToken) return null;
      // If we have an expiry and it's within 60s, attempt refresh via Supabase if available later
      if (tokenExpiresAt && Date.now() > tokenExpiresAt - 60_000) {
        if (googleRefreshToken) {
          try {
            const refreshed = await refreshGoogleToken(googleRefreshToken);
            const newAccess = refreshed.accessToken;
            const newExpiresAt = refreshed.accessTokenExpirationDate
              ? new Date(refreshed.accessTokenExpirationDate).getTime()
              : null;
            dispatch(
              setGoogleTokens({
                accessToken: newAccess,
                refreshToken: refreshed.refreshToken ?? googleRefreshToken,
                expiresAt: newExpiresAt,
              }),
            );
            return newAccess;
          } catch (e) {
            // Fall back to current token
          }
        }
        // Return the existing token; the service will attempt a single retry via tokenRefresher.
      }
      return googleAccessToken;
    } catch {
      return googleAccessToken;
    }
  }, [googleAccessToken, tokenExpiresAt]);

  const loadEvents = useCallback(async () => {
    if (!googleAccessToken) {
      setEvents([]);
      setError(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const token = await ensureFreshAccessToken();
      if (!token) return;
      googleCalendarService.setAccessToken(token);
      googleCalendarService.setTokenRefresher(async () => {
        if (googleRefreshToken) {
          const refreshed = await refreshGoogleToken(googleRefreshToken);
          const newAccess = refreshed.accessToken;
          const newExpiresAt = refreshed.accessTokenExpirationDate
            ? new Date(refreshed.accessTokenExpirationDate).getTime()
            : null;
          dispatch(
            setGoogleTokens({
              accessToken: newAccess,
              refreshToken: refreshed.refreshToken ?? googleRefreshToken,
              expiresAt: newExpiresAt,
            }),
          );
          return newAccess;
        }
        return token;
      });
      const today = await googleCalendarService.getTodayEvents();
      setEvents(today);
    } catch (e) {
      setError("Failed to load today's events");
    } finally {
      setLoading(false);
    }
  }, [googleAccessToken, ensureFreshAccessToken, googleRefreshToken, dispatch]);

  useEffect(() => {
    if (googleAccessToken && user) {
      setLoading(true);
      loadEvents();
    }
  }, [googleAccessToken, user, loadEvents]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await ensureFreshAccessToken();
      await loadEvents(); // Changed from fetchEvents to loadEvents
    } catch (error) {
      console.error('Error refreshing:', error);
    } finally {
      setRefreshing(false);
    }
  }, [ensureFreshAccessToken, loadEvents]);

  const isMeetingEvent = useCallback((event: GoogleEvent) => {
    const summary = event.summary?.toLowerCase() || '';
    const description = event.description?.toLowerCase() || '';
    const keywords = ['meet', 'zoom', 'teams', 'call', 'hangout', 'conference'];
    const keywordMatch = keywords.some(
      k => summary.includes(k) || description.includes(k),
    );
    return !!event.conferenceData?.conferenceId || keywordMatch;
  }, []);

  const sortedMeetings = useMemo(() => {
    const now = Date.now();
    const meetings = events.filter(e => isMeetingEvent(e));
    const getStart = (e: GoogleEvent) =>
      new Date(e.start.dateTime || (e.start.date as string)).getTime();

    return meetings.sort((a, b) => {
      const aStart = getStart(a);
      const bStart = getStart(b);
      const aPast = aStart < now;
      const bPast = bStart < now;
      if (!aPast && bPast) return -1; // upcoming first
      if (aPast && !bPast) return 1;
      if (!aPast && !bPast) return aStart - bStart; // both upcoming: earliest first
      return bStart - aStart; // both past: latest first
    });
  }, [events, isMeetingEvent]);

  const handleEventPress = useCallback(
    (event: GoogleEvent) => {
      // Check if a note already exists for this meeting
      const allNotes = [...notes, ...localNotes];
      const existingNote = allNotes.find(note => note.meetingId === event.id);

      if (existingNote) {
        // Navigate to existing note summary
        navigation.navigate('NoteView', {noteId: existingNote.id});
      } else {
        // Start recording for new meeting
        navigation.navigate('Recording', {
          isLiveActivityEnabled,
          meetingEvent: event, // Pass meeting data to pre-fill description
        });
      }
    },
    [navigation, isLiveActivityEnabled, notes, localNotes],
  );

  return (
    <View style={styles.container}>
      <Header
        title="Today's Events"
        titleStyle={styles.headerTitle}
        backIconStyle={styles.headerBackIcon}
        backButtonStyle={styles.headerBackButton}
        showBackButton
        onBackPress={() => navigation.goBack()}
      />

      {/* Loading indicator */}
      {/* {(loading || notesLoading) && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>
            {loading
              ? "Loading today's events..."
              : 'Checking which meetings are already recorded...'}
          </Text>
        </View>
      )} */}

      {/* Events list */}
      {loading || notesLoading ? (
        <ActivityIndicator size="large" color={theme.colors.primary} />
      ) : (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.button.background]}
              tintColor={theme.button.background}
            />
          }>
          <View style={styles.sectionHeader}>
            <Text style={styles.title}>Meetings</Text>
            <Text style={styles.subtitle}>
              {googleAccessToken
                ? `${sortedMeetings.length} meeting${
                    sortedMeetings.length === 1 ? '' : 's'
                  }`
                : 'Connect Google to see your meetings'}
            </Text>
          </View>

          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorTitle}>Unable to Load Events</Text>
              <Text style={styles.errorMessage}>{error}</Text>
            </View>
          )}

          {googleAccessToken &&
            !loading &&
            !notesLoading &&
            sortedMeetings.map(event => {
              const existingNote = [...notes, ...localNotes].find(
                note => note.meetingId === event.id,
              );

              return (
                <EventCard
                  key={event.id}
                  event={event}
                  onPress={() => handleEventPress(event)}
                  showTime={false}
                  showDuration={true}
                  isRecorded={!!existingNote}
                />
              );
            })}
          {/* No events message */}
          {googleAccessToken &&
            !loading &&
            !notesLoading &&
            sortedMeetings.length === 0 && (
              <View style={styles.noEventsContainer}>
                <Icon
                  name="event-busy"
                  size={48}
                  color={theme.text.secondary}
                />
                <Text style={styles.noEventsText}>
                  No meetings scheduled for today
                </Text>
              </View>
            )}
          {googleAccessToken &&
            sortedMeetings.length > 0 &&
            !loading &&
            !notesLoading &&
            sortedMeetings.every(event =>
              [...notes, ...localNotes].some(
                note => note.meetingId === event.id,
              ),
            ) && (
              <View style={styles.allRecordedMessage}>
                <Icon
                  name="check-circle"
                  size={24}
                  color={theme.colors.primary}
                />
                <Text style={styles.allRecordedText}>
                  All meetings for today have been recorded! 🎉
                </Text>
              </View>
            )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  headerTitle: {
    color: '#000',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 18,
  },
  headerBackIcon: {
    tintColor: theme.icon.dark,
  },
  headerBackButton: {
    borderWidth: 1,
    borderColor: '#EBEAED',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  sectionHeader: {
    padding: 20,
    paddingBottom: 10,
  },
  title: {
    fontSize: 28,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
  },
  errorContainer: {
    alignItems: 'center',
    padding: 40,
    margin: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
    margin: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
  },
  allRecordedMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  allRecordedText: {
    marginLeft: 10,
    fontSize: 16,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.primary,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  loadingText: {
    marginLeft: 10,
    fontSize: 16,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.primary,
  },
  noEventsContainer: {
    alignItems: 'center',
    paddingVertical: 50,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  noEventsText: {
    marginTop: 10,
    fontSize: 18,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
  },
});

export default EventsScreen;
