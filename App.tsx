import React, {useEffect} from 'react';
import {
  NavigationContainer,
  LinkingOptions,
  DefaultTheme,
  Theme,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {Provider, useSelector} from 'react-redux';
import {store, persistor, RootState} from './src/store';
import 'react-native-gesture-handler';
import 'react-native-reanimated';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {StyleSheet, Linking, StatusBar} from 'react-native';
import {PersistGate} from 'redux-persist/integration/react';
import NotesListScreen from './src/screens/NotesListScreen';
import NoteViewScreen from './src/screens/NoteViewScreen';
import RecordingScreeniOS from './src/screens/RecordingScreen/ios';
import LoginScreen from './src/screens/Login';
import SignupScreen from './src/screens/SignUp';
import ForgotPasswordScreen from './src/screens/ForgotPassword';
import {supabase} from './src/lib/supabase';
import {useDispatch} from 'react-redux';
import {logout, setUser} from './src/store/slices/authSlice';
import BootSplash from 'react-native-bootsplash';
import {PostHogProvider} from 'posthog-react-native';
import Settings from './src/screens/Settings';
import Superwall, {
  LogLevel,
  SuperwallOptions,
} from '@superwall/react-native-superwall';
import IntroScreen from './src/screens/IntroScreen';
import {
  CioLogLevel,
  CioRegion,
  CustomerIO,
  CioConfig,
} from 'customerio-reactnative';
import * as Sentry from '@sentry/react-native';
import {SuperWallDelegateMain} from './src/delegates/SuperWallDelegate';
import {
  CDP_API_KEY_CUSTOMERIO,
  CUSTOMERIO_SITE_ID,
  SENTRY_DSN,
  SUPERWALL_API_KEY,
} from './src/constants/API_KEYS';

Sentry.init({
  dsn: SENTRY_DSN,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1,
  integrations: [Sentry.mobileReplayIntegration()],
});

const Stack = createNativeStackNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="Intro" component={IntroScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
}

const linking: LinkingOptions<any> = {
  prefixes: ['boldnotes://', 'https://boldnotes.com'],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          Signup: 'signup',
          ForgotPassword: 'reset-password',
        },
      },
      NotesList: 'notes',
      Recording: 'recording',
      NoteView: 'note',
    },
  },
  async getInitialURL() {
    // Get the deep link used to open the app
    const url = await Linking.getInitialURL();

    if (url != null) {
      return url;
    }

    return null;
  },
  subscribe(listener) {
    const linkingSubscription = Linking.addEventListener('url', ({url}) => {
      listener(url);
    });

    return () => {
      linkingSubscription.remove();
    };
  },
};

function MainStack() {
  useEffect(() => {
    const delegate = new SuperWallDelegateMain();
    const config: CioConfig = {
      region: CioRegion.US,
      logLevel: CioLogLevel.Debug,
      cdpApiKey: CDP_API_KEY_CUSTOMERIO,
      inApp: {
        siteId: CUSTOMERIO_SITE_ID,
      },
    };
    CustomerIO.initialize(config)
      .then(() => {
        console.log('Customer.io SDK initialized successfully');
      })
      .catch(error => {
        console.error('Error initializing Customer.io SDK:', error);
        Sentry.captureException(error);
      });
    const options = new SuperwallOptions();
    options.logging.level = LogLevel.Warn;
    options.paywalls.shouldPreload = true;
    try {
      Superwall.configure({
        apiKey: SUPERWALL_API_KEY,
        options: options,
      });
      Superwall.shared.setDelegate(delegate);
    } catch (error) {
      Sentry.captureException(error);
      console.error('Error configuring Superwall:', error);
    }
  }, []);

  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="NotesList" component={NotesListScreen} />
      <Stack.Screen name="Recording" component={RecordingScreeniOS} />
      <Stack.Screen name="NoteView" component={NoteViewScreen} />
      <Stack.Screen name="Settings" component={Settings} />
    </Stack.Navigator>
  );
}

function RootNavigator() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );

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
              username: session.user.user_metadata.name,
            });

            dispatch(
              setUser({
                email: session.user.email,
                id: session.user.id,
                name: session.user.user_metadata.name,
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

    init().finally(async () => {
      try {
        await BootSplash.hide({fade: true});
        console.log('BootSplash has been hidden successfully');
      } catch (error) {
        Sentry.captureException(error);
        console.error('Error hiding BootSplash:', error);
      }
    });

    return () => {
      subs?.unsubscribe();
    };
  }, [dispatch]);

  if (!isAuthenticated) {
    return <AuthStack />;
  }

  return <MainStack />;
}

const customNavigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    text: '#000000', // Set your desired text color
  },
};

export default Sentry.wrap(function App() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar backgroundColor="#FFFFFF" barStyle="dark-content" />
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <NavigationContainer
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
            <PostHogProvider
              apiKey="phc_8GZnUYILEevrHIBkZXqK4JOVFgztZ60gujNbRFqTFzF"
              options={{host: 'https://us.i.posthog.com'}}>
              <RootNavigator />
            </PostHogProvider>
          </NavigationContainer>
        </PersistGate>
      </Provider>
    </GestureHandlerRootView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bottomLinks: {
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
    paddingTop: 20,
    marginTop: 'auto',
    alignItems: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    // marginBottom: 12,
  },
  bottomLink: {
    paddingTop: 0,
    paddingBottom: 20,
    paddingHorizontal: 12,
  },
  contactLink: {},
  bottomLinkText: {
    color: '#666666',
    fontSize: 14,
    opacity: 0.8,
    textAlign: 'center',
  },
});
