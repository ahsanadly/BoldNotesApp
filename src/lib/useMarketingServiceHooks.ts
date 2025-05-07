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
};

export const identifyUserSuperwall = (
  userId: string,
  attributes?: Record<string, any>,
) => {
  CustomerIO.setProfileAttributes({
    subscription_status: attributes?.subscription_status,
    subscription_type: attributes?.subscription_type,
    plan: attributes?.plan,
  });
  CustomerIO.identify({userId, traits: attributes});
};

// export const identifyUserPackage = (
//   userId: string,
//   attributes?: Record<string, any>,
// ) => {
//   const config: CioConfig = {
//     region: CioRegion.US, // Specify your region (US or EU)
//     logLevel: CioLogLevel.None, // Set to DEBUG during development
//     cdpApiKey: '9314520d771aad3d3c58',
//     inApp: {
//       siteId: 'b90d8d0f7a6ebdb4f122',
//     },
//   };
//   CustomerIO.initialize(config);
//   console.log(attributes, 'attributes');
//   console.log(userId, 'userId');
//   CustomerIO.setProfileAttributes(attributes as any);
//   CustomerIO.identify({userId, traits: attributes});
// };

export const identifyUserPackage = async (
  userId: string,
  attributes?: Record<string, any>,
) => {
  console.log(attributes, 'attributes');
  console.log(userId, 'userId');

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
      signup_date: attributes?.signup_date,
      last_login: attributes?.last_login,
    });
    CustomerIO.setProfileAttributes({
      email: attributes?.email,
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
    CustomerIO.identify({userId, traits: attributes});
  };

  const trackEvent = (name: string, properties?: Record<string, any>) => {
    CustomerIO.track(name, properties);
    posthog.capture(name, properties);
    AppEventsLogger.logEvent(name, properties);
  };

  const registerDeviceToken = (token: string) => {
    CustomerIO.registerDeviceToken(token);
  };

  return {
    initializeCustomerIO,
    identifyUser,
    trackEvent,
    registerDeviceToken,
  };
}
