/* eslint-disable react-hooks/exhaustive-deps */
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
import {StyleSheet, Linking, StatusBar, Alert} from 'react-native';
import {PersistGate} from 'redux-persist/integration/react';
import NotesListScreen from './src/screens/NotesListScreen';
import NoteViewScreen from './src/screens/NoteViewScreen';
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
import {NavigationContainerRef} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import {SuperWallDelegateMain} from './src/delegates/SuperWallDelegate';
import {
  APPSFLYER_APP_ID,
  APPSFLYER_DEV_KEY,
  POSTHOG_API_KEY,
  POSTHOG_HOST,
  SENTRY_DSN,
  SUPERWALL_API_KEY,
} from './src/constants/API_KEYS';
import RecordingScreen from './src/screens/RecordingScreen';
import FileUploadScreen from './src/screens/FileUploadScreen';
import NewPasswordScreen from './src/screens/NewPassword';
import {identifyUserSuperwall} from './src/lib/useMarketingServiceHooks';
import {
  CioLogLevel,
  CioRegion,
  CustomerIO,
  CioConfig,
} from 'customerio-reactnative';
import appsFlyer from 'react-native-appsflyer';
import {useSubscription} from './src/hooks/useSubscription';
import FolderScreen from './src/screens/FolderScreen';
import Toast from 'react-native-toast-message';
import {Settings as FacebookSettings} from 'react-native-fbsdk-next';
import YoutubeLinkScreen from './src/screens/YoutubeLinkScreen';
import './src/lib/i18n';
import {requestTrackingPermission} from 'react-native-tracking-transparency';

appsFlyer.initSdk(
  {
    devKey: APPSFLYER_DEV_KEY,
    isDebug: true,
    appId: APPSFLYER_APP_ID,
    onInstallConversionDataListener: true,
    onDeepLinkListener: true,
    timeToWaitForATTUserAuthorization: 10, // iOS 14.5+ only
  },
  result => {
    console.log('AppsFlyer SDK initialized:', result);
  },
  error => {
    console.error('AppsFlyer SDK initialization error:', error);
  },
);

if (__DEV__) {
  // Skip Sentry initialization in development
  console.log('Sentry disabled in development mode');
} else {
  Sentry.init({
    dsn: SENTRY_DSN,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    integrations: [Sentry.mobileReplayIntegration()],
  });
}

const Stack = createNativeStackNavigator();
export const navigationRef = React.createRef<NavigationContainerRef<any>>();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="Intro" component={IntroScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="NewPassword" component={NewPasswordScreen} />
    </Stack.Navigator>
  );
}

const linking: LinkingOptions<any> = {
  prefixes: ['com.boldnotes.app://', 'https://boldnotes.com'],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          Signup: 'signup',
          ForgotPassword: 'reset-password',
          NewPassword: 'verify', // or reset-password/new-password
        },
      },
      Main: {
        screens: {
          NotesList: 'notes',
          Recording: 'recording',
          NoteView: 'note',
        },
      },
    },
  },
  async getInitialURL() {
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
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="NotesList" component={NotesListScreen} />
      <Stack.Screen name="Recording" component={RecordingScreen} />
      <Stack.Screen name="FileUpload" component={FileUploadScreen} />
      <Stack.Screen name="FolderScreen" component={FolderScreen} />
      <Stack.Screen name="YoutubeLink" component={YoutubeLinkScreen} />
      <Stack.Screen name="NoteView" component={NoteViewScreen} />
      <Stack.Screen name="Settings" component={Settings} />
    </Stack.Navigator>
  );
}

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
              username: session.user.user_metadata.name,
            });

            // dispatch(
            //   setUser({
            //     email: session.user.email,
            //     id: session.user.id,
            //     name: session.user.user_metadata.name,
            //   }),
            // );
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
        FacebookSettings.initializeSDK();
        await refreshSubscription();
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

const customNavigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    text: '#000000', // Set your desired text color
  },
};

export default Sentry.wrap(function App() {
  const updateUserPlan = async () => {
    const status = (await Superwall.shared.getSubscriptionStatus()).status;
    const user = store.getState().auth.user;
    if (user?.id) {
      if (status === 'ACTIVE') {
        identifyUserSuperwall(user.id, {
          plan: status === 'ACTIVE' ? 'premium' : 'free',
          subscription_status: status,
          subscription_type: 'superwall',
        });
      } else {
        identifyUserSuperwall(user.id, {
          plan: 'free',
          subscription_status: status,
          subscription_type: 'superwall',
          plan_id: 'NONE',
          subscription_id: 'NONE',
          subscription_period: 'NONE',
        });
      }
    }
  };

  useEffect(() => {
    const delegate = new SuperWallDelegateMain();
    const options = new SuperwallOptions();
    options.logging.level = LogLevel.Warn;
    options.paywalls.shouldPreload = true;
    Superwall.configure({
      apiKey: SUPERWALL_API_KEY,
      options: options,
    });
    const config: CioConfig = {
      region: CioRegion.US, // Specify your region (US or EU)
      logLevel: CioLogLevel.None, // Set to DEBUG during development
      cdpApiKey: '9314520d771aad3d3c58',
      inApp: {
        siteId: 'b90d8d0f7a6ebdb4f122',
      },
    };
    CustomerIO.initialize(config);
    Superwall.shared.setDelegate(delegate);
    updateUserPlan();
  }, []);

  useEffect(() => {
    const parseFragment = (fragment: string) => {
      return Object.fromEntries(
        fragment
          .replace(/^#/, '')
          .split('&')
          .map(kv => kv.split('=').map(decodeURIComponent)),
      );
    };

    const handleInitialDeepLink = async () => {
      const url = await Linking.getInitialURL();
      if (url) {
        // Handle signup verification
        if (url.includes('type=signup')) {
          navigationRef.current?.navigate('Auth', {
            screen: 'Login',
          });
          return;
        }

        // Handle password recovery
        if (url.includes('type=recovery')) {
          const urlObject = new URL(url);
          const fragmentParams = parseFragment(urlObject.hash);
          const access_token = fragmentParams.access_token;
          const refresh_token = fragmentParams.refresh_token;
          navigationRef.current?.navigate('Auth', {
            screen: 'NewPassword',
            params: {
              access_token,
              refresh_token,
            },
          });
        }

        if (
          url.includes('error=access_denied') &&
          url.includes('otp_expired')
        ) {
          Alert.alert(
            'Link Expired',
            'Your password reset link has expired. Please request a new one.',
          );
        }
      }
    };

    handleInitialDeepLink();

    const sub = Linking.addEventListener('url', ({url}) => {
      // Handle signup verification
      if (url.includes('type=signup')) {
        navigationRef.current?.navigate('Auth', {
          screen: 'Login',
        });
        return;
      }

      // Handle password recovery
      if (url.includes('type=recovery')) {
        const urlObject = new URL(url);
        const fragmentParams = parseFragment(urlObject.hash);
        const access_token = fragmentParams.access_token;
        const refresh_token = fragmentParams.refresh_token;

        navigationRef.current?.navigate('Auth', {
          screen: 'NewPassword',
          params: {
            access_token,
            refresh_token,
          },
        });
      }
    });

    return () => sub.remove();
  }, []);

  useEffect(() => {
    const unsubscribe = appsFlyer.onDeepLink(res => {
      if (res.deepLinkStatus === 'FOUND') {
        const screen = res.data.deep_link_value;
        const params = res.data.click_event;
        navigationRef.current?.navigate(screen, params);
      } else {
        console.warn('No deep link found:', res);
      }
    });

    return () => {
      // Clean up the listener when the component unmounts
      unsubscribe && unsubscribe();
    };
  }, []);

  useEffect(() => {
    const requestATT = async () => {
      const status = await requestTrackingPermission();
      console.log('ATT Permission status:', status);
    };

    requestATT();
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
            <PostHogProvider
              apiKey={POSTHOG_API_KEY}
              options={{host: POSTHOG_HOST}}>
              <RootNavigator />
              <Toast />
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
