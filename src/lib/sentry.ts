import * as Sentry from '@sentry/react-native';
import {SENTRY_DSN} from '../constants/API_KEYS';

export function initSentry(): void {
  try {
    Sentry.init({
      dsn: SENTRY_DSN,
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1,
      integrations: [Sentry.mobileReplayIntegration()],
    });
  } catch (error) {
    console.error('Failed to initialize Sentry:', error);
  }
}
