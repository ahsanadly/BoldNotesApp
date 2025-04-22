import {useEffect, useState} from 'react';
import Superwall, {SubscriptionStatus} from '@superwall/react-native-superwall';
import {useDispatch, useSelector} from 'react-redux';
import {RootState} from '../store';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice'; // Assuming this action exists
import {identifyUserStandalone} from '../lib/customerio';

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

  const fetchSubscriptionStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const status = (await Superwall.shared.getSubscriptionStatus()).status;
      dispatch(
        setSubscriptionStatus({
          status,
          isPremium: status === 'ACTIVE',
        }),
      );
      // identifyUserStandalone(user.id, {
      //   plan: status === 'ACTIVE' ? 'premium' : 'free',
      // });
      return status;
    } catch (err) {
      console.error('Error fetching subscription status:', err);
      setError(
        err instanceof Error
          ? err
          : new Error('Failed to fetch subscription status'),
      );
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionStatus();
  }, []);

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
