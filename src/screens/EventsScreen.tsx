import {useNavigation} from '@react-navigation/native';
import {useFeatureFlag} from 'posthog-react-native';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {authorize} from 'react-native-app-auth';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useDispatch, useSelector} from 'react-redux';
import AIDataConsentModal from '../components/AIDataConsentModal';
import EventCard from '../components/EventCard';
import Header from '../components/Header';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {useAIDataConsent} from '../hooks/useAIDataConsent';
import {useNotes} from '../hooks/useNotes';
import {useNotifications} from '../hooks/useNotifications';
import {refreshGoogleToken} from '../lib/googleAuth';
import googleCalendarService, {GoogleEvent} from '../lib/googleCalendarService';
import notificationService from '../lib/notificationService';
import {RootState} from '../store';
import {setGoogleTokens} from '../store/slices/authSlice';

const EventsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch();
  const {notes, loading: notesLoading, refetch: refetchNotes} = useNotes();
  const {showTestNotification, scheduleMeetingReminders} = useNotifications();
  const {showConsentModal, requireConsent, handleConsent, handleDecline} =
    useAIDataConsent();
  const pendingEventRef = React.useRef<GoogleEvent | null>(null);

  const googleAccessToken = useSelector(
    (state: RootState) => state.auth.googleAccessToken,
  );
  console.log('🚀 ~ EventsScreen ~ googleAccessToken:', googleAccessToken);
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
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const isLiveActivityEnabled = useFeatureFlag('live-activity-recording');

  // Google Calendar connection configuration with longer expiry
  const GOOGLE_CALENDAR_CONFIG = {
    issuer: 'https://accounts.google.com',
    clientId:
      '215714373326-o12tbmv9gqmt50dud0rlrr80g17qgau8.apps.googleusercontent.com',
    redirectUrl: 'com.boldnotes.app:/oauthredirect',
    scopes: [
      'openid',
      'profile',
      'email',
      'https://www.googleapis.com/auth/calendar.readonly', // Google Calendar
      // Additional scope that might be needed for access token
      'https://www.googleapis.com/auth/calendar.events.readonly',
    ],
    useNonce: false,
    additionalParameters: {
      access_type: 'offline',
      prompt: 'consent' as const,
    },
  };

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

      // Debug logging to help identify the issue
      console.log(
        '📅 Total events fetched from Google Calendar:',
        today.length,
      );
      console.log(
        '📅 All events:',
        today.map(e => ({
          id: e.id,
          summary: e.summary,
          hasConferenceData: !!e.conferenceData?.conferenceId,
          conferenceId: e.conferenceData?.conferenceId,
          description: e.description?.substring(0, 100) + '...',
          start: e.start.dateTime || e.start.date,
        })),
      );

      setEvents(today);
    } catch (e: any) {
      // Enhanced error handling for token expiry
      if (e?.response?.status === 401 || e?.message?.includes('401')) {
        setError(
          'Your Google Calendar access has expired. Please reconnect to continue viewing your meetings.',
        );
        // Clear expired tokens to force reconnection
        dispatch(
          setGoogleTokens({
            accessToken: '',
            refreshToken: '',
            expiresAt: null,
          }),
        );
      } else {
        setError("Failed to load today's events");
      }
    } finally {
      setLoading(false);
    }
  }, [googleAccessToken, ensureFreshAccessToken, googleRefreshToken, dispatch]);

  // Connect Google Calendar with longer token expiry
  const connectGoogleCalendar = useCallback(async () => {
    try {
      setConnectingGoogle(true);
      setError(null);

      const authState = await authorize(GOOGLE_CALENDAR_CONFIG);

      if (
        authState.accessToken &&
        authState.refreshToken &&
        authState.accessTokenExpirationDate
      ) {
        // Calculate token expiry duration for user feedback
        const expiryDate = new Date(authState.accessTokenExpirationDate);
        const now = new Date();
        const daysUntilExpiry = Math.ceil(
          (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        );

        // Store tokens with longer expiry
        dispatch(
          setGoogleTokens({
            accessToken: authState.accessToken,
            refreshToken: authState.refreshToken,
            expiresAt: authState.accessTokenExpirationDate
              ? new Date(authState.accessTokenExpirationDate).getTime()
              : null,
          }),
        );

        // Set the token in the service
        googleCalendarService.setAccessToken(authState.accessToken);

        // Fetch events immediately after connection
        await loadEvents();

        console.log(
          `Google Calendar connected successfully! Access token expires in ${daysUntilExpiry} days`,
        );

        // Show success message to user
        setError(null);
        // You could add a success toast here if you have one
      } else {
        setError('Failed to get Google Calendar access');
      }
    } catch (error: any) {
      console.error('Google Calendar connection error:', error);
      // Enhanced error messages for common OAuth issues
      let userFriendlyError = 'Failed to connect Google Calendar';

      if (error.message?.includes('cancelled')) {
        userFriendlyError = 'Google Calendar connection was cancelled';
      } else if (error.message?.includes('network')) {
        userFriendlyError =
          'Network error. Please check your connection and try again';
      } else if (error.message?.includes('invalid_client')) {
        userFriendlyError = 'Authentication error. Please try again';
      }

      setError(
        userFriendlyError +
          (error.message && !userFriendlyError.includes(error.message)
            ? ': ' + error.message
            : ''),
      );
    } finally {
      setConnectingGoogle(false);
    }
  }, [dispatch, loadEvents]);

  // Disconnect Google Calendar
  const disconnectGoogleCalendar = useCallback(() => {
    dispatch(
      setGoogleTokens({
        accessToken: '',
        refreshToken: '',
        expiresAt: null,
      }),
    );
    setEvents([]);
    setError(null);
  }, [dispatch]);

  useEffect(() => {
    if (googleAccessToken && user) {
      setLoading(true);
      loadEvents();
    }
  }, [googleAccessToken, user, loadEvents]);

  // Schedule meeting reminders when events are loaded
  useEffect(() => {
    if (events.length > 0 && googleAccessToken) {
      scheduleMeetingReminders(events);
    }
  }, [events, googleAccessToken, scheduleMeetingReminders]);

  // Reschedule upcoming reminders when app becomes active
  useEffect(() => {
    const handleAppStateChange = () => {
      if (events.length > 0 && googleAccessToken) {
        // Reschedule notifications for meetings that are now within 24 hours
        notificationService.rescheduleUpcomingReminders();
      }
    };

    // Call immediately when component mounts
    handleAppStateChange();

    // You could also listen to app state changes here if needed
    // AppState.addEventListener('change', handleAppStateChange);
    // return () => AppState.removeEventListener('change', handleAppStateChange);
  }, [events, googleAccessToken]);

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

  const sortedEvents = useMemo(() => {
    const now = Date.now();
    const getStart = (e: GoogleEvent) =>
      new Date(e.start.dateTime || (e.start.date as string)).getTime();

    console.log(`📊 Events loaded:`, {
      totalEvents: events.length,
      eventTitles: events.map(m => m.summary),
    });

    return events.sort((a, b) => {
      const aStart = getStart(a);
      const bStart = getStart(b);
      const aPast = aStart < now;
      const bPast = bStart < now;
      if (!aPast && bPast) return -1; // upcoming first
      if (aPast && !bPast) return 1;
      if (!aPast && !bPast) return aStart - bStart; // both upcoming: earliest first
      return bStart - aStart; // both past: latest first
    });
  }, [events]);

  const navigateToRecording = useCallback(
    (event: GoogleEvent) => {
      navigation.navigate('Recording', {
        isLiveActivityEnabled,
        meetingEvent: event,
      });
    },
    [navigation, isLiveActivityEnabled],
  );

  const handleEventPress = useCallback(
    (event: GoogleEvent) => {
      const allNotes = [...notes, ...localNotes];
      const existingNote = allNotes.find(note => note.meetingId === event.id);

      if (existingNote) {
        navigation.navigate('NoteView', {noteId: existingNote.id});
      } else {
        pendingEventRef.current = event;
        requireConsent(() => navigateToRecording(event));
      }
    },
    [navigation, notes, localNotes, requireConsent, navigateToRecording],
  );

  return (
    <View style={styles.container}>
      <AIDataConsentModal
        isVisible={showConsentModal}
        onConsent={() => {
          handleConsent(() => {
            if (pendingEventRef.current) {
              navigateToRecording(pendingEventRef.current);
              pendingEventRef.current = null;
            }
          });
        }}
        onDecline={() => {
          pendingEventRef.current = null;
          handleDecline();
        }}
      />
      <Header
        title="Today's Events"
        titleStyle={styles.headerTitle}
        backIconStyle={styles.headerBackIcon}
        backButtonStyle={styles.headerBackButton}
        showBackButton
        onBackPress={() => navigation.goBack()}
      />

      {/* Google Calendar Connection Status */}
      {!googleAccessToken ? (
        <View style={styles.connectionContainer}>
          <Icon name="calendar-today" size={48} color={theme.colors.primary} />
          <Text style={styles.connectionTitle}>Connect Google Calendar</Text>
          <Text style={styles.connectionSubtitle}>
            Connect your Google Calendar to see and record meetings
          </Text>
          <TouchableOpacity
            style={styles.connectButton}
            onPress={connectGoogleCalendar}
            disabled={connectingGoogle}>
            <Text style={styles.connectButtonText}>
              {connectingGoogle ? 'Connecting...' : 'Connect Google Calendar'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : undefined}

      {/* Events list */}
      {googleAccessToken ? (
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
            <Text style={styles.title}>Today's Events</Text>
            <Text style={styles.subtitle}>
              {googleAccessToken
                ? `${sortedEvents.length} event${
                    sortedEvents.length === 1 ? '' : 's'
                  } scheduled for today`
                : 'Connect Google to see your events'}
            </Text>
          </View>

          {/* Loading indicator */}
          {loading || notesLoading ? (
            <ActivityIndicator size="large" color={theme.colors.primary} />
          ) : (
            <>
              {error && (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorTitle}>Unable to Load Events</Text>
                  <Text style={styles.errorMessage}>{error}</Text>
                  {/* Show reconnect button for token expiry errors */}
                  {error.includes('expired') && (
                    <TouchableOpacity
                      style={styles.reconnectButton}
                      onPress={connectGoogleCalendar}
                      disabled={connectingGoogle}>
                      {connectingGoogle ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Icon name="refresh" size={20} color="#FFFFFF" />
                      )}
                      <Text style={styles.reconnectButtonText}>
                        {connectingGoogle
                          ? 'Reconnecting...'
                          : 'Reconnect Google Calendar'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {googleAccessToken &&
                !loading &&
                !notesLoading &&
                sortedEvents.map(event => {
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
                sortedEvents.length === 0 && (
                  <View style={styles.noEventsContainer}>
                    <Icon
                      name="event-busy"
                      size={48}
                      color={theme.colors.primary}
                    />
                    <Text style={styles.noEventsText}>
                      No events scheduled for today
                    </Text>
                  </View>
                )}
              {googleAccessToken &&
                sortedEvents.length > 0 &&
                !loading &&
                !notesLoading &&
                sortedEvents.every(event =>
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
                      All events for today have been recorded! 🎉
                    </Text>
                  </View>
                )}
            </>
          )}
        </ScrollView>
      ) : (
        <View></View>
      )}

      {/* Test Notification Buttons - Only show when connected to Google Calendar */}
      {/* {googleAccessToken && (
        <View style={styles.testButtonsContainer}>
          <Text style={styles.testButtonsTitle}>Test Notifications</Text>
          <View style={styles.testButtonsRow}>
            <TouchableOpacity
              style={styles.testButton}
              onPress={() => showTestNotification(0)}>
              <Icon name="notifications" size={20} color="#FFFFFF" />
              <Text style={styles.testButtonText}>Test Now</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.testButton}
              onPress={() => showTestNotification(10000)}>
              <Icon name="schedule" size={20} color="#FFFFFF" />
              <Text style={styles.testButtonText}>Test in 10s</Text>
            </TouchableOpacity>
          </View>
        </View>
      )} */}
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
  connectionContainer: {
    alignItems: 'center',
    paddingVertical: 30,
    marginHorizontal: 20,
    marginTop: 40,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  connectionTitle: {
    fontSize: 20,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginTop: 10,
    marginBottom: 5,
  },
  connectionSubtitle: {
    fontSize: 14,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.button.background,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.button.background,
  },
  connectButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.INTER.BOLD,
    marginLeft: 10,
  },
  connectionNote: {
    fontSize: 12,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
    paddingHorizontal: 20,
    marginTop: 10,
  },
  connectedContainer: {
    alignItems: 'center',
    paddingVertical: 30,
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  connectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  connectedTitle: {
    fontSize: 20,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginLeft: 10,
  },
  disconnectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E0E0E0',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  disconnectButtonText: {
    color: theme.text.secondary,
    fontSize: 16,
    fontFamily: FONTS.INTER.BOLD,
    marginLeft: 10,
  },
  noConnectionContainer: {
    alignItems: 'center',
    paddingVertical: 50,
    marginHorizontal: 20,
    marginBottom: 20,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  noConnectionText: {
    fontSize: 16,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  reconnectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.button.background,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.button.background,
    marginTop: 20,
  },
  reconnectButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.INTER.BOLD,
    marginLeft: 10,
  },
  testButtonsContainer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  testButtonsTitle: {
    fontSize: 16,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginBottom: 12,
    textAlign: 'center',
  },
  testButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.button.background,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    minWidth: 120,
  },
  testButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.INTER.BOLD,
    marginLeft: 8,
  },
});

export default EventsScreen;
