import * as Sentry from '@sentry/react-native';
import Superwall, {SubscriptionStatus} from '@superwall/react-native-superwall';
import {useCallback, useEffect, useState} from 'react';
import {useDispatch, useSelector} from 'react-redux';
import {
  fetchSubscriptionStatusWithRetry,
  SubscriptionApiError,
} from '../lib/subscriptionApi';
import {RootState} from '../store';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice';

interface SubscriptionDetails {
  isSubscribed: boolean;
  status: SubscriptionStatus | null;
  loading: boolean;
  error: Error | SubscriptionApiError | null;
  refresh: () => Promise<void>;
}

export const useSubscription = (): SubscriptionDetails => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | SubscriptionApiError | null>(null);
  const subscriptionState = useSelector(
    (state: RootState) => state.subscription,
  );
  const {user} = useSelector((state: RootState) => state.auth);

  const fetchSubscriptionStatus = useCallback(async () => {
    if (!user?.email) {
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const subscriptionData = await fetchSubscriptionStatusWithRetry(
        user.email,
      );
      console.log('🚀 ~ useSubscription ~ subscriptionData:', subscriptionData);
      if (!subscriptionData) {
        const superwallStatus = (await Superwall.shared.getSubscriptionStatus())
          .status;
        dispatch(
          setSubscriptionStatus({
            status: superwallStatus,
            isPremium: superwallStatus === 'ACTIVE',
          }),
        );

        return superwallStatus;
      }
      const isPremium = subscriptionData.is_pro;
      const status = isPremium ? 'ACTIVE' : 'INACTIVE';
      dispatch(
        setSubscriptionStatus({
          status,
          isPremium,
        }),
      );
      return status;
    } catch (err) {
      const error =
        err instanceof Error
          ? err
          : new Error('Failed to check subscription status');
      setError(error);
      Sentry.captureException(error, {
        tags: {
          component: 'use-subscription',
          action: 'fetch-status',
        },
        extra: {
          userId: user?.id,
          email: user?.email,
        },
      });

      // Fallback to Superwall default behavior on error
      console.log('Falling back to Superwall default behavior due to error');
      const superwallStatus = (await Superwall.shared.getSubscriptionStatus())
        .status;

      dispatch(
        setSubscriptionStatus({
          status: superwallStatus,
          isPremium: superwallStatus === 'ACTIVE',
        }),
      );

      return superwallStatus;
    } finally {
      setLoading(false);
    }
  }, [user, dispatch]);

  // Check subscription when user logs in
  useEffect(() => {
    if (user?.email) {
      console.log(
        'User logged in, checking subscription status for:',
        user.email,
      );
      fetchSubscriptionStatus();
    }
  }, [user?.email, fetchSubscriptionStatus]);

  // Check subscription when app starts (if user is already logged in)
  useEffect(() => {
    if (user?.email && !loading) {
      console.log(
        'App started, checking subscription status for existing user:',
        user.email,
      );
      fetchSubscriptionStatus();
    }
  }, []); // Only run once on mount

  return {
    isSubscribed: subscriptionState.isPremium,
    status: subscriptionState.status,
    loading,
    error,
    refresh: async () => {
      await fetchSubscriptionStatus();
    },
  };
};
