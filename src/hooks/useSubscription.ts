import {useEffect, useState, useCallback} from 'react';
import Superwall, {SubscriptionStatus} from '@superwall/react-native-superwall';
import {useDispatch, useSelector} from 'react-redux';
import {RootState} from '../store';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice'; // Assuming this action exists
import * as Sentry from '@sentry/react-native';

interface SubscriptionDetails {
  isSubscribed: boolean;
  status: SubscriptionStatus | null;
  loading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
}

export const useSubscription = (): SubscriptionDetails => {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const subscriptionState = useSelector(
    (state: RootState) => state.subscription,
  );
  const {user} = useSelector((state: RootState) => state.auth);

  const fetchSubscriptionStatus = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Track subscription status check
      // Sentry.addBreadcrumb({
      //   category: 'subscription',
      //   message: 'Fetching subscription status',
      //   level: 'info',
      //   data: {
      //     userId: user?.id,
      //   },
      // });

      console.log(
        '🚀 ~ fetchSubscriptionStatus ~ status',
        await Superwall.shared.getSubscriptionStatus(),
      );
      const status = (await Superwall.shared.getSubscriptionStatus()).status;
      console.log('🚀 ~ fetchSubscriptionStatus ~ status:', status);

      dispatch(
        setSubscriptionStatus({
          status,
          isPremium: status === 'ACTIVE',
        }),
      );

      // Track subscription status in Sentry user attributes
      // Sentry.setUser({
      //   ...Sentry.getCurrentScope(),
      //   subscription_status: status,
      //   is_premium: status === 'ACTIVE',
      // });

      return status;
    } catch (err) {
      console.log('🚀 ~ fetchSubscriptionStatus ~ err:', err);
      console.error('Error fetching subscription status:', err);

      const error =
        err instanceof Error
          ? err
          : new Error('Failed to fetch subscription status');

      setError(error);

      Sentry.captureException(error, {
        tags: {
          component: 'use-subscription',
          action: 'fetch-status',
        },
        extra: {
          userId: user?.id,
        },
      });

      return null;
    } finally {
      setLoading(false);
    }
  }, [user, dispatch]);

  useEffect(() => {
    fetchSubscriptionStatus();
  }, [user, fetchSubscriptionStatus]);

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
