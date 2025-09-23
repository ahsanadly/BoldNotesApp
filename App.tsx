/* eslint-disable react-hooks/exhaustive-deps */
import {NavigationContainer} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import React from 'react';
import {StatusBar, StyleSheet} from 'react-native';
import 'react-native-gesture-handler';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import 'react-native-reanimated';
import Toast from 'react-native-toast-message';
import {Provider} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import {useMagicLinkAuth} from './src/hooks/useMagicLinkAuth';
import {useSuperwallSetup} from './src/hooks/useSuperwallSetup';
import {initAppsFlyer} from './src/lib/appsFlyer';
import {initCustomerIO} from './src/lib/customerIO';
import './src/lib/i18n';
import notificationService from './src/lib/notificationService';
import {initSentry} from './src/lib/sentry';
import {ensureCustomerIdForLoggedInUser} from './src/lib/singular';
import {supabase} from './src/lib/supabase';
import RootNavigator from './src/navigators/RootNavigator';
import {customNavigationTheme, linking} from './src/navigators/helpers/linking';
import {navigationRef} from './src/navigators/navigationRef';
import {persistor, store} from './src/store';

// Initialize SDKs at module load
initCustomerIO();
initAppsFlyer();
initSentry();

// Initialize notification service
notificationService.initialize();

// navigationRef moved to src/navigators/navigationRef

export default Sentry.wrap(function App() {
  useSuperwallSetup();
  useMagicLinkAuth();

  // Ensure customer ID is set for already logged-in users
  React.useEffect(() => {
    const checkAndSetCustomerId = async () => {
      try {
        const {
          data: {session},
        } = await supabase.auth.getSession();
        if (session?.user?.id) {
          await ensureCustomerIdForLoggedInUser(session.user.id);
        }
      } catch (error) {
        console.warn(
          'Failed to check and set customer ID for logged-in user:',
          error,
        );
      }
    };

    checkAndSetCustomerId();
  }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar backgroundColor="#FFFFFF" barStyle="dark-content" />
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <NavigationContainer
            ref={navigationRef}
            theme={customNavigationTheme}
            linking={linking}
            onStateChange={state => {
              const currentRouteName = state?.routes[state.index]?.name;
              if (currentRouteName) {
                Sentry.addBreadcrumb({
                  category: 'navigation',
                  message: `Navigated to ${currentRouteName}`,
                  level: 'info',
                });
              }
            }}>
            <RootNavigator />
          </NavigationContainer>
          <Toast />
        </PersistGate>
      </Provider>
    </GestureHandlerRootView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
