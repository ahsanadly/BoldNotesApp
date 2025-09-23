import analytics from '@react-native-firebase/analytics';
import {CustomerIO} from 'customerio-reactnative';
import {usePostHog} from 'posthog-react-native';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import {setCustomerId, trackEvent as trackSingularEvent} from './singular';

export const identifyUserStandalone = async (
  userId: string,
  attributes?: Record<string, any>,
) => {
  // Firebase Analytics + Meta App Events for sign ups
  const cleanEmail =
    attributes?.email &&
    typeof attributes.email === 'string' &&
    attributes.email.trim() !== ''
      ? attributes.email.trim().toLowerCase()
      : null;
  analytics()
    .setUserId(userId)
    .then(() =>
      analytics().setUserProperties({
        email: cleanEmail || 'unknown',
      }),
    )
    .then(() =>
      analytics().logEvent('sign_up', {
        method: attributes?.auth_provider || 'email',
      }),
    )
    .catch(() => {});
  try {
    AppEventsLogger.setUserID(userId);
    AppEventsLogger.logEvent('CompletedRegistration');
  } catch (_) {}

  CustomerIO.setProfileAttributes({
    email: attributes?.email,
    name: attributes?.name,
    signup_date: attributes?.signup_date,
    last_login: attributes?.last_login,
    location: attributes?.location,
    subscription_status: attributes?.subscription_status,
    subscription_type: attributes?.subscription_type,
    onboarding_completed: attributes?.onboarding_completed,
  });
  CustomerIO.setDeviceAttributes({
    device_type: attributes?.device_type,
    language: attributes?.language,
  });
  CustomerIO.identify({userId, traits: attributes});
  await setCustomerId(userId); // Set Singular customer ID for S2S
  trackSingularEvent('complete_registration', {
    subscription_status: attributes?.subscription_status,
    subscription_type: attributes?.subscription_type,
  });
};

export const identifyUserSuperwall = (
  userId: string,
  attributes?: Record<string, any>,
) => {
  console.log('CustomerIO identifyUserSuperwall called:', {
    userId,
    subscription_status: attributes?.subscription_status,
    subscription_type: attributes?.subscription_type,
    plan: attributes?.plan,
  });

  // Only update subscription-related attributes without affecting email and other profile data
  // Use identify with traits instead of setProfileAttributes to avoid overwriting existing attributes
  CustomerIO.identify({
    userId,
    traits: {
      subscription_status: attributes?.subscription_status,
      subscription_type: attributes?.subscription_type,
      plan: attributes?.plan,
    },
  });
};

export const identifyUserPackage = async (
  userId: string,
  attributes?: Record<string, any>,
) => {
  try {
    await CustomerIO.identify({userId, traits: attributes});
  } catch (e) {
    console.error('Failed to identify user in Customer.io', e);
  }
};

export const identifyUserFirebase = async (token: string) => {
  CustomerIO.registerDeviceToken(token);
};

export function useMarketingServiceHooks() {
  const posthog = usePostHog();

  const identifyUser = async (
    userId: string,
    attributes?: Record<string, any>,
  ) => {
    console.log('CustomerIO identifyUser called:', {
      userId,
      email: attributes?.email,
      hasEmail: !!attributes?.email,
      emailType: typeof attributes?.email,
    });

    // Validate email before sending to CustomerIO
    const cleanEmail =
      attributes?.email &&
      typeof attributes.email === 'string' &&
      attributes.email.trim() !== ''
        ? attributes.email.trim().toLowerCase()
        : null;

    try {
      await analytics().setUserId(userId);
      await analytics().setUserProperties({
        email: cleanEmail || 'unknown',
      });
      await analytics().logEvent('sign_up', {
        method: attributes?.auth_provider || 'email',
      });
    } catch (e) {
      console.warn('Analytics identify/logEvent failed', e);
    }

    try {
      if (AppEventsLogger) {
        AppEventsLogger.setUserID(userId);
        AppEventsLogger.logEvent('CompletedRegistration');
      }
    } catch (e) {
      console.warn('Facebook AppEvents identify/logEvent failed', e);
    }

    posthog.identify(userId, {
      email: cleanEmail,
      name: attributes?.name,
      signup_date: attributes?.signup_date,
      last_login: attributes?.last_login,
    });
    CustomerIO.setProfileAttributes({
      email: cleanEmail,
      name: attributes?.name,
      signup_date: attributes?.signup_date,
      last_login: attributes?.last_login,
      location: attributes?.location,
      onboarding_completed: attributes?.onboarding_completed,
    });
    CustomerIO.setDeviceAttributes({
      device_type: attributes?.device_type,
      language: attributes?.language,
    });
    CustomerIO.identify({userId, traits: {...attributes, email: cleanEmail}});
    await setCustomerId(userId); // Set Singular customer ID for S2S
    trackSingularEvent('complete_registration', {
      email: cleanEmail,
      name: attributes?.name,
      signup_date: attributes?.signup_date,
      last_login: attributes?.last_login,
    });
  };

  const trackEvent = async (name: string, properties?: Record<string, any>) => {
    const safeProps = Object.fromEntries(
      Object.entries(properties || {}).map(([k, v]) => [
        k,
        typeof v === 'string' || typeof v === 'number'
          ? v
          : typeof v === 'boolean'
          ? String(v)
          : v != null
          ? String(v)
          : v,
      ]),
    );
    CustomerIO.track(name, properties);
    posthog.capture(name, properties);
    try {
      await analytics().logEvent(name, safeProps);
    } catch (e) {
      console.warn('Analytics logEvent failed', e);
    }
    try {
      if (AppEventsLogger) {
        AppEventsLogger.logEvent(name, safeProps);
      }
    } catch (e) {
      console.warn('Facebook AppEvents logEvent failed', e);
    }
  };

  const registerDeviceToken = (token: string) => {
    CustomerIO.registerDeviceToken(token);
  };

  return {
    identifyUser,
    trackEvent,
    registerDeviceToken,
  };
}
