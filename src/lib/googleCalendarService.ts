import axios from 'axios';
import moment from 'moment';

export interface GoogleEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
  location?: string;
  attendees?: Array<{
    email: string;
    displayName?: string;
    responseStatus?: string;
  }>;
  conferenceData?: {
    conferenceId?: string;
    entryPoints?: Array<{
      uri: string;
      entryPointType: string;
    }>;
  };
  htmlLink?: string;
}

export interface CalendarEventsResponse {
  items: GoogleEvent[];
  nextPageToken?: string;
}

class GoogleCalendarService {
  private accessToken: string | null = null;
  private baseURL = 'https://www.googleapis.com/calendar/v3';
  private tokenRefresher?: () => Promise<string>;

  setAccessToken(token: string) {
    this.accessToken = token;
  }

  setTokenRefresher(refresher: () => Promise<string>) {
    this.tokenRefresher = refresher;
  }

  private async makeRequest(
    endpoint: string,
    params: Record<string, any> = {},
  ) {
    if (!this.accessToken) {
      throw new Error('Access token not set');
    }

    try {
      const response = await axios.get(`${this.baseURL}${endpoint}`, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        params: {
          ...params,
          // Remove the key parameter as it's not needed for authenticated requests
        },
      });
      return response.data;
    } catch (error: any) {
      // Attempt one refresh on 401 if a refresher is set
      if (
        (error?.response?.status === 401 || error?.status === 401) &&
        this.tokenRefresher
      ) {
        try {
          const newToken = await this.tokenRefresher();
          this.accessToken = newToken;
          const retry = await axios.get(`${this.baseURL}${endpoint}`, {
            headers: {
              Authorization: `Bearer ${this.accessToken}`,
              'Content-Type': 'application/json',
            },
            params: {
              ...params,
            },
          });
          return retry.data;
        } catch (refreshErr) {
          console.error('Google token refresh failed:', refreshErr);
          throw refreshErr;
        }
      }
      console.error('Google Calendar API request failed:', error);
      throw error;
    }
  }

  async getTodayEvents(calendarId: string = 'primary'): Promise<GoogleEvent[]> {
    const now = moment();
    const startOfDay = now.clone().startOf('day').toISOString();
    const endOfDay = now.clone().endOf('day').toISOString();

    try {
      const response: CalendarEventsResponse = await this.makeRequest(
        `/calendars/${encodeURIComponent(calendarId)}/events`,
        {
          timeMin: startOfDay,
          timeMax: endOfDay,
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 50,
        },
      );

      return response.items || [];
    } catch (error) {
      console.error("Failed to fetch today's events:", error);
      return [];
    }
  }

  async getPastEvents(
    calendarId: string = 'primary',
    daysBack: number = 30,
  ): Promise<GoogleEvent[]> {
    const now = moment();
    const startDate = now
      .clone()
      .subtract(daysBack, 'days')
      .startOf('day')
      .toISOString();
    const endDate = now.clone().endOf('day').toISOString();

    try {
      const response: CalendarEventsResponse = await this.makeRequest(
        `/calendars/${encodeURIComponent(calendarId)}/events`,
        {
          timeMin: startDate,
          timeMax: endDate,
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 100,
        },
      );

      return response.items || [];
    } catch (error) {
      console.error('Failed to fetch past events:', error);
      return [];
    }
  }

  async getMeetingEvents(
    calendarId: string = 'primary',
    maxResults: number = 20,
  ): Promise<GoogleEvent[]> {
    const now = moment();
    const endOfDay = now.clone().endOf('day').toISOString();

    try {
      const response: CalendarEventsResponse = await this.makeRequest(
        `/calendars/${encodeURIComponent(calendarId)}/events`,
        {
          timeMin: now.toISOString(),
          timeMax: endOfDay,
          singleEvents: true,
          orderBy: 'startTime',
          maxResults,
          q: 'meet', // Search for events with "meet" in the title/description
        },
      );

      // Filter for events that are likely meetings (have conference data or meet in title)
      return (response.items || []).filter(
        event =>
          event.conferenceData?.conferenceId ||
          event.summary?.toLowerCase().includes('meet') ||
          event.description?.toLowerCase().includes('meet'),
      );
    } catch (error) {
      console.error('Failed to fetch meeting events:', error);
      return [];
    }
  }

  isEventNow(event: GoogleEvent): boolean {
    const now = moment();
    const eventStart = moment(event.start.dateTime || event.start.date);
    const eventEnd = moment(event.end.dateTime || event.end.date);

    return now.isBetween(eventStart, eventEnd, 'minute', '[]');
  }

  isEventUpcoming(event: GoogleEvent, minutes: number = 15): boolean {
    const now = moment();
    const eventStart = moment(event.start.dateTime || event.start.date);
    const timeUntilEvent = eventStart.diff(now, 'minutes');

    return timeUntilEvent > 0 && timeUntilEvent <= minutes;
  }

  formatEventTime(event: GoogleEvent): string {
    if (event.start.dateTime) {
      return moment(event.start.dateTime).format('h:mm A');
    }
    return 'All day';
  }

  formatEventDuration(event: GoogleEvent): string {
    if (event.start.dateTime && event.end.dateTime) {
      const start = moment(event.start.dateTime);
      const end = moment(event.end.dateTime);
      const duration = moment.duration(end.diff(start));

      if (duration.asHours() < 1) {
        return `${Math.round(duration.asMinutes())}m`;
      } else if (duration.asHours() < 24) {
        return `${Math.round(duration.asHours())}h`;
      } else {
        return `${Math.round(duration.asDays())}d`;
      }
    }
    return '';
  }
}

export default new GoogleCalendarService();
