// src/lib/singular.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Singular, SingularConfig} from 'singular-react-native';
import {SINGULAR_API_KEY, SINGULAR_SECRET} from '../constants/API_KEYS';

const ATTR_KEY = 'singular_attribution_source';

export async function getAttributionSource(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(ATTR_KEY);
  } catch {
    return null;
  }
}

export function initSingular(): void {
  try {
    // Create Singular configuration
    const config = new SingularConfig(SINGULAR_API_KEY, SINGULAR_SECRET);

    // Set up device attribution callback
    config.withDeviceAttributionCallbackHandler(
      (attributes: Map<string, any>) => {
        try {
          console.log('Singular attribution data:', attributes);

          // Extract media source from attribution data
          const mediaSource =
            attributes.get('media_source') ||
            attributes.get('source') ||
            'organic';

          // Normalize the source for better tracking
          let source = mediaSource.toLowerCase();

          // Map common sources to standardized names
          if (
            source.includes('facebook') ||
            source.includes('meta') ||
            source.includes('fb')
          ) {
            source = 'meta';
          } else if (
            source.includes('google') ||
            source.includes('googleads') ||
            source.includes('admob')
          ) {
            source = 'google';
          } else if (
            source.includes('apple') ||
            source.includes('appstore') ||
            source.includes('searchads')
          ) {
            source = 'apple';
          } else if (source.includes('tiktok')) {
            source = 'tiktok';
          } else if (source.includes('snapchat')) {
            source = 'snapchat';
          } else if (
            attributes.get('is_first_session') === true &&
            source === 'organic'
          ) {
            // Keep organic for truly organic installs
            source = 'organic';
          } else if (source === 'organic' && attributes.get('click_time')) {
            // If there's a click time but marked as organic, it might be misattributed
            source = 'unknown_paid';
          }

          // Store the attribution source
          AsyncStorage.setItem(ATTR_KEY, source);

          console.log('Attribution source saved:', source);
        } catch (error) {
          console.warn('Failed to process Singular attribution data:', error);
        }
      },
    );

    // Set up Singular link callback for deep links
    config.withSingularLink(params => {
      try {
        console.log('Singular deep link data:', params);
        // Handle deep link data if needed
      } catch (error) {
        console.warn('Failed to process Singular deep link data:', error);
      }
    });

    // Initialize Singular SDK with configuration
    Singular.init(config);

    console.log('Singular SDK initialized successfully');
  } catch (error) {
    console.error('Failed to initialize Singular SDK:', error);
  }
}

// Track custom events with attribution context
export function trackEvent(eventName: string, eventData?: any): void {
  try {
    if (eventData && Object.keys(eventData).length > 0) {
      Singular.eventWithArgs(eventName, eventData);
    } else {
      Singular.event(eventName);
    }
  } catch (error) {
    console.warn('Failed to track Singular event:', error);
  }
}

// Track revenue events
export function trackRevenue(
  amount: number,
  currency: string = 'USD',
  productId?: string,
): void {
  try {
    if (productId) {
      // Use custom revenue with product ID
      Singular.customRevenue('purchase', currency, amount);
    } else {
      // Use standard revenue tracking
      Singular.revenue(currency, amount);
    }
  } catch (error) {
    console.warn('Failed to track Singular revenue:', error);
  }
}

// Set customer ID for S2S integration
export async function setCustomerId(customerId: string): Promise<void> {
  try {
    Singular.setCustomUserId(customerId);
    // Store customer ID in AsyncStorage for S2S access
    await AsyncStorage.setItem('singular_current_customer_id', customerId);
    console.log('Singular customer ID set:', customerId);
  } catch (error) {
    console.warn('Failed to set Singular customer ID:', error);
  }
}

// Unset customer ID (for logout)
export async function unsetCustomerId(): Promise<void> {
  try {
    Singular.unsetCustomUserId();
    // Clear customer ID from AsyncStorage
    await AsyncStorage.removeItem('singular_current_customer_id');
    console.log('Singular customer ID unset');
  } catch (error) {
    console.warn('Failed to unset Singular customer ID:', error);
  }
}

// Get current customer ID (for S2S integration)
export async function getCurrentCustomerId(): Promise<string | null> {
  try {
    // Note: Singular SDK doesn't provide a direct method to get current customer ID
    // This is a workaround using AsyncStorage to track the current customer ID
    return await AsyncStorage.getItem('singular_current_customer_id');
  } catch (error) {
    console.warn('Failed to get current Singular customer ID:', error);
    return null;
  }
}

// Ensure customer ID is set for already logged-in users
export async function ensureCustomerIdForLoggedInUser(
  userId: string,
): Promise<void> {
  try {
    const currentCustomerId = await getCurrentCustomerId();

    if (currentCustomerId !== userId) {
      console.log(
        'Setting Singular customer ID for already logged-in user:',
        userId,
      );
      await setCustomerId(userId);
    } else {
      console.log('Singular customer ID already set for user:', userId);
    }
  } catch (error) {
    console.warn('Failed to ensure customer ID for logged-in user:', error);
  }
}
