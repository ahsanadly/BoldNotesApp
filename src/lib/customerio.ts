import React, {useEffect} from 'react';
import {
  CioLogLevel,
  CioRegion,
  CustomerIO,
  CioConfig,
} from 'customerio-reactnative';

export const identifyUserStandalone = (
  userId: string,
  attributes?: Record<string, any>,
) => {
  CustomerIO.identify({userId, traits: attributes});
};

export function useCustomerIO() {
  const initializeCustomerIO = () => {
    const config: CioConfig = {
      region: CioRegion.US, // Specify your region (US or EU)
      logLevel: CioLogLevel.Debug, // Set to DEBUG during development
      cdpApiKey: 'a7330cb66cb3a8130286',
      inApp: {
        siteId: 'b90d8d0f7a6ebdb4f122',
      },
    };
    CustomerIO.initialize(config)
      .then(() => {
        console.log('Customer.io SDK initialized successfully');
      })
      .catch(error => {
        console.error('Error initializing Customer.io SDK:', error);
      });
    return () => {
      // Add any cleanup if needed
    };
  };

  const identifyUser = (userId: string, attributes?: Record<string, any>) => {
    CustomerIO.identify({userId, traits: attributes});
  };

  const trackEvent = (name: string, properties?: Record<string, any>) => {
    CustomerIO.track(name, properties);
  };

  return {
    initializeCustomerIO,
    identifyUser,
    trackEvent,
  };
}
