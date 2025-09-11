import {
  CioConfig,
  CioLogLevel,
  CioRegion,
  CustomerIO,
} from 'customerio-reactnative';

const customerIOConfig: CioConfig = {
  region: CioRegion.US,
  logLevel: CioLogLevel.None,
  cdpApiKey: '9314520d771aad3d3c58',
  inApp: {
    siteId: 'b90d8d0f7a6ebdb4f122',
  },
};

export function initCustomerIO(): void {
  try {
    CustomerIO.initialize(customerIOConfig);
  } catch (error) {
    console.error('Failed to initialize CustomerIO:', error);
  }
}
