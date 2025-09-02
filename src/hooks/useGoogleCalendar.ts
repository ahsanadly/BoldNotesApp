import {useCallback, useEffect, useState} from 'react';
import {useSelector} from 'react-redux';
import {fetchMeetTranscript} from '../features/meetTranscript';
import {
  GoogleEvent,
  default as googleCalendarService,
} from '../lib/googleCalendarService';
import {RootState} from '../store';

interface UseGoogleCalendarReturn {
  pastEvents: GoogleEvent[];
  meetingEvents: GoogleEvent[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refreshEvents: () => Promise<void>;
  setAccessToken: (token: string) => void;
}

export const useGoogleCalendar = (): UseGoogleCalendarReturn => {
  const [pastEvents, setPastEvents] = useState<GoogleEvent[]>([]);
  const [meetingEvents, setMeetingEvents] = useState<GoogleEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessTokenState] = useState<string | null>(null);

  // Get Google access token from Redux store
  const googleAccessToken = useSelector(
    (state: RootState) => state.auth.googleAccessToken,
  );

  const setAccessToken = useCallback((token: string) => {
    setAccessTokenState(token);
    googleCalendarService.setAccessToken(token);
  }, []);

  const fetchEvents = useCallback(async () => {
    if (!accessToken) {
      console.log('No access token available for Google Calendar');
      return;
    }

    try {
      setError(null);
      console.log('Fetching Google Calendar events...');

      // Fetch events in parallel
      const [past, meetings] = await Promise.all([
        googleCalendarService.getPastEvents(),
        googleCalendarService.getMeetingEvents(),
      ]);
      console.log('🚀 ~ useGoogleCalendar ~ past:', past);

      console.log('Fetched events:', {
        past: past.length,
        meetings: meetings.length,
      });

      setPastEvents(past);
      setMeetingEvents(meetings);
    } catch (err) {
      console.error('Failed to fetch Google Calendar events:', err);
      setError('Failed to load calendar events');
    }
  }, [accessToken]);

  const refreshEvents = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setRefreshing(true);
    try {
      await fetchEvents();
    } finally {
      setRefreshing(false);
    }
  }, [accessToken, fetchEvents]);

  // Update access token when Redux store changes
  useEffect(() => {
    console.log('🚀 ~ getMeetingsTranscripts ~ res:', googleAccessToken);
    const getMeetingsTranscripts = async () => {
      // from your event JSON:
      const meetCode = 'ihq-fvpj-ido';
      const startUtc = '2025-08-04T20:00:00Z';
      const endUtc = '2025-08-04T20:30:00Z';

      // accessToken should belong to the organizer (Justin) or a user who has access to the transcript file
      const res = await fetchMeetTranscript({
        accessToken: googleAccessToken ?? '',
        startUtc,
        endUtc,
        meetCode,
      });

      console.log('🚀 ~ getMeetingsTranscripts ~ res:', res);

      if (res.hasTranscript) {
        // res.transcriptText → pass to your summarizer
      } else {
        // Handle: res.reason === 'No transcript artifacts' | 'No conference record in window' | 'No access...'
      }
    };
    if (googleAccessToken) getMeetingsTranscripts();
    // console.log('Redux googleAccessToken changed:', {
    //   hasToken: !!googleAccessToken,
    //   tokenLength: googleAccessToken?.length,
    //   currentToken: !!accessToken,
    // });

    // if (googleAccessToken && googleAccessToken !== accessToken) {
    //   console.log('Setting Google Calendar access token from Redux');
    //   setAccessToken(googleAccessToken);
    // }
  }, [googleAccessToken, accessToken, setAccessToken]);

  // Fetch events when access token changes
  useEffect(() => {
    if (accessToken) {
      setLoading(true);
      fetchEvents().finally(() => setLoading(false));
    }
  }, [accessToken, fetchEvents]);

  return {
    pastEvents,
    meetingEvents,
    loading,
    refreshing,
    error,
    refreshEvents,
    setAccessToken,
  };
};
