import React, {useEffect} from 'react';
import {
  CioLogLevel,
  CioRegion,
  CustomerIO,
  CioConfig,
} from 'customerio-reactnative';

export function useCustomerIO() {
  useEffect(() => {
    const config = {
      cdpApiKey: '9314520d771aad3d3c58',
      inApp: {
        siteId: 'YOUR_SITE_ID',
      },
    };
    console.log('🚀 ~ useEffect ~ config:', config);
    CustomerIO.initialize(config);

    return () => {
      // Add any cleanup if needed
    };
  }, []);

  // You can add additional CustomerIO-related functions here
  // For example:
  const identifyUser = (userId: string, attributes?: Record<string, any>) => {
    CustomerIO.identify(userId, attributes);
  };

  const trackEvent = (name: string, properties?: Record<string, any>) => {
    CustomerIO.track(name, properties);
  };

  return {
    identifyUser,
    trackEvent,
  };
}
