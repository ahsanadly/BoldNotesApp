import {createNativeStackNavigator} from '@react-navigation/native-stack';
import * as Sentry from '@sentry/react-native';
import {useEffect} from 'react';
import BootSplash from 'react-native-bootsplash';
import {requestTrackingPermission} from 'react-native-tracking-transparency';
import {useDispatch, useSelector} from 'react-redux';
import {useSubscription} from '../hooks/useSubscription';
import {setCustomerId} from '../lib/singular';
import {supabase} from '../lib/supabase';
import {RootState} from '../store';
import {logout, setUser} from '../store/slices/authSlice';
import AuthStack from './AuthStack';
import MainStack from './MainStack';

const Stack = createNativeStackNavigator();

function RootNavigator() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  const {refresh: refreshSubscription} = useSubscription();
  const dispatch = useDispatch();

  useEffect(() => {
    // Listen for auth state changes
    let subs: any = null;
    const init = async () => {
      try {
        const {
          data: {subscription},
        } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (event === 'SIGNED_IN' && session?.user) {
            // Set user identity in Sentry for better error tracking
            Sentry.setUser({
              id: session.user.id,
              email: session.user.email,
              username: session.user.user_metadata?.name,
            });

            // Set Singular customer ID for S2S integration
            await setCustomerId(session.user.id);

            // Update Redux state
            dispatch(
              setUser({
                email: session.user.email,
                id: session.user.id,
                name: session.user.user_metadata?.name,
              }),
            );
          } else if (event === 'SIGNED_OUT') {
            // Clear user data from Sentry when logged out
            Sentry.setUser(null);
            dispatch(logout());
          }
        });
        subs = subscription;
      } catch (error) {
        Sentry.captureException(error);
        console.error('Error setting up auth state change listener:', error);
      }
    };

    const setupApp = async () => {
      await init();
      try {
        if (isAuthenticated) {
          await refreshSubscription();
        }
        await BootSplash.hide({fade: true});
        const trackingStatus = await requestTrackingPermission();
        // try {
        //   if (FacebookSettings) {
        //     FacebookSettings.initializeSDK();
        //     // Enable advertiser tracking if authorized
        //     FacebookSettings.setAdvertiserTrackingEnabled(
        //       trackingStatus === 'authorized',
        //     );
        //     // Ensure app events auto-logging is enabled
        //     FacebookSettings.setAutoLogAppEventsEnabled(true);
        //   }
        // } catch (fbErr) {
        //   console.warn('Facebook SDK init/tracking setup failed:', fbErr);
        // }
      } catch (error) {
        Sentry.captureException(error);
        console.error('Error hiding BootSplash:', error);
      }
    };

    setupApp();

    return () => {
      subs?.unsubscribe();
    };
  }, [dispatch]);

  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthStack} />
      ) : (
        <Stack.Screen name="Main" component={MainStack} />
      )}
    </Stack.Navigator>
  );
}
export default RootNavigator;
