import {
  CioLogLevel,
  CioRegion,
  CustomerIO,
  CioConfig,
} from 'customerio-reactnative';
import {usePostHog} from 'posthog-react-native';
import {AppEventsLogger} from 'react-native-fbsdk-next';

export const identifyUserStandalone = (
  userId: string,
  attributes?: Record<string, any>,
) => {
  CustomerIO.identify({userId, traits: attributes});
};

export function useMarketingServiceHooks() {
  const posthog = usePostHog();
  const initializeCustomerIO = () => {
    const config: CioConfig = {
      region: CioRegion.US, // Specify your region (US or EU)
      logLevel: CioLogLevel.None, // Set to DEBUG during development
      cdpApiKey: '9314520d771aad3d3c58',
      inApp: {
        siteId: 'b90d8d0f7a6ebdb4f122',
      },
    };
    CustomerIO.initialize(config);
    return () => {
      // Add any cleanup if needed
    };
  };
  const identifyUser = (userId: string, attributes?: Record<string, any>) => {
    AppEventsLogger.setUserID(userId);
    AppEventsLogger.setUserData({
      email: attributes?.email,
      name: attributes?.name,
    });
    posthog.identify(userId, {
      email: attributes?.email,
      name: attributes?.name,
    });
    CustomerIO.identify({userId, traits: attributes});
  };

  const trackEvent = (name: string, properties?: Record<string, any>) => {
    CustomerIO.track(name, properties);
    posthog.capture(name, properties);
    AppEventsLogger.logEvent(name, properties);
  };

  return {
    initializeCustomerIO,
    identifyUser,
    trackEvent,
  };
}
