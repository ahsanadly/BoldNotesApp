import * as Sentry from '@sentry/react-native';
import {supabase} from './supabase';

export interface SubscriptionResponse {
  is_pro: boolean;
  email: string;
  updated_at: string;
  stripe_customer_id?: string;
}

export interface SubscriptionApiError {
  message: string;
  code?: string;
}

/**
 * Fetches subscription status from Supabase subscriptions table
 * @param email User's email address
 * @returns Promise<SubscriptionResponse | null>
 */
export const fetchSubscriptionStatus = async (
  email: string,
): Promise<SubscriptionResponse | null> => {
  if (!email) {
    console.warn('No email provided for subscription check');
    return null;
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    console.warn('Invalid email format provided for subscription check');
    return null;
  }

  try {
    const {data, error} = await supabase
      .from('subscriptions')
      .select('email, is_pro, updated_at, stripe_customer_id')
      .eq('email', email)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Return null to indicate user should use Superwall default
      }
      throw error;
    }

    if (!data) {
      return {
        is_pro: false,
        email: email,
        updated_at: new Date().toISOString(),
      };
    }
    // return {
    //   is_pro: false,
    //   email: email,
    //   updated_at: new Date().toISOString(),
    // };
    return data as SubscriptionResponse;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    const apiError: SubscriptionApiError = {
      message: errorMessage,
      code:
        error instanceof Error && 'code' in error
          ? (error as any).code
          : undefined,
    };

    Sentry.captureException(error, {
      tags: {
        component: 'subscription-api',
        action: 'fetch-status',
      },
      extra: {
        email: email,
        error: apiError,
      },
    });

    throw apiError;
  }
};

/**
 * Retry wrapper for subscription status fetch with exponential backoff
 * @param email User's email address
 * @param maxRetries Maximum number of retry attempts
 * @returns Promise<SubscriptionResponse | null>
 */
export const fetchSubscriptionStatusWithRetry = async (
  email: string,
  maxRetries: number = 1,
): Promise<SubscriptionResponse | null> => {
  let lastError: SubscriptionApiError | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fetchSubscriptionStatus(email);
    } catch (error) {
      lastError = error as SubscriptionApiError;

      // Don't retry on validation errors
      if (error instanceof Error && error.message.includes('Invalid email')) {
        throw error;
      }

      // Don't retry on authentication errors
      if (lastError?.code === 'PGRST301' || lastError?.code === 'PGRST302') {
        throw lastError;
      }

      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        console.log(
          `Retrying subscription fetch in ${delay}ms (attempt ${attempt}/${maxRetries})`,
        );
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
};
