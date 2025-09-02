/* eslint-disable react-hooks/exhaustive-deps */
import {
  createNavigationContainerRef,
  DefaultTheme,
  LinkingOptions,
  NavigationContainer,
  Theme,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import * as Sentry from '@sentry/react-native';
import Superwall, {
  LogLevel,
  SuperwallOptions,
} from '@superwall/react-native-superwall';
import {
  CioConfig,
  CioLogLevel,
  CioRegion,
  CustomerIO,
} from 'customerio-reactnative';
import React, {useEffect} from 'react';
import {Alert, Linking, StatusBar, StyleSheet} from 'react-native';
import appsFlyer from 'react-native-appsflyer';
import BootSplash from 'react-native-bootsplash';
import 'react-native-gesture-handler';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import 'react-native-reanimated';
import Toast from 'react-native-toast-message';
import {Provider, useDispatch, useSelector} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import {
  APPSFLYER_APP_ID,
  APPSFLYER_DEV_KEY,
  SENTRY_DSN,
  SUPERWALL_API_KEY,
} from './src/constants/API_KEYS';
import {SuperWallDelegateMain} from './src/delegates/SuperWallDelegate';
import {useSubscription} from './src/hooks/useSubscription';
import {supabase} from './src/lib/supabase';
import EventsScreen from './src/screens/EventsScreen';
import FileUploadScreen from './src/screens/FileUploadScreen';
import FolderScreen from './src/screens/FolderScreen';
import ForgotPasswordScreen from './src/screens/ForgotPassword';
import IntroScreen from './src/screens/IntroScreen';
import LoginScreen from './src/screens/Login';
import NewPasswordScreen from './src/screens/NewPassword';
import NotesListScreen from './src/screens/NotesListScreen';
import NoteViewScreen from './src/screens/NoteViewScreen';
import ProcessingScreen from './src/screens/ProcessingScreen';
import RecordingScreen from './src/screens/RecordingScreen';
import Settings from './src/screens/Settings';
import SignupScreen from './src/screens/SignUp';
import {persistor, RootState, store} from './src/store';
import {logout, setUser} from './src/store/slices/authSlice';
// import {Settings as FacebookSettings} from 'react-native-fbsdk-next';
import {requestTrackingPermission} from 'react-native-tracking-transparency';
import {withPosthog} from './src/components/withPosthog';
import './src/lib/i18n';
import YoutubeLinkScreen from './src/screens/YoutubeLinkScreen';

// Initialize CustomerIO immediately when the module loads
const customerIOConfig: CioConfig = {
  region: CioRegion.US,
  logLevel: CioLogLevel.None,
  cdpApiKey: '9314520d771aad3d3c58',
  inApp: {
    siteId: 'b90d8d0f7a6ebdb4f122',
  },
};

// Initialize CustomerIO at module level
try {
  CustomerIO.initialize(customerIOConfig);
  // console.log('CustomerIO initialized successfully');
} catch (error) {
  console.error('Failed to initialize CustomerIO:', error);
}

if (__DEV__) {
  // console.log('AppsFlyer disabled in development mode');
} else {
  // Delay AppsFlyer initialization to prevent startup conflicts
  setTimeout(() => {
    try {
      appsFlyer.initSdk(
        {
          devKey: APPSFLYER_DEV_KEY,
          isDebug: false,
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
    } catch (error) {
      console.error('Failed to initialize AppsFlyer:', error);
    }
  }, 1000); // Delay by 1 second
}

try {
  Sentry.init({
    dsn: SENTRY_DSN,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    integrations: [Sentry.mobileReplayIntegration()],
  });
} catch (error) {
  console.error('Failed to initialize Sentry:', error);
}

const Stack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="Intro" component={withPosthog(IntroScreen)} />
      <Stack.Screen name="Signup" component={withPosthog(SignupScreen)} />
      <Stack.Screen name="Login" component={withPosthog(LoginScreen)} />
      <Stack.Screen
        name="ForgotPassword"
        component={withPosthog(ForgotPasswordScreen)}
      />
      <Stack.Screen
        name="NewPassword"
        component={withPosthog(NewPasswordScreen)}
      />
    </Stack.Navigator>
  );
}

const linking: LinkingOptions<any> = {
  prefixes: [
    'com.boldnotes.app://',
    'boldnotes://',
    'https://join.boldnotes.ai/download',
    'https://hwdfktdtqtoketbohsuz.supabase.co',
  ],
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
      <Stack.Screen name="NotesList" component={withPosthog(NotesListScreen)} />
      <Stack.Screen name="Recording" component={withPosthog(RecordingScreen)} />
      <Stack.Screen
        name="FileUpload"
        component={withPosthog(FileUploadScreen)}
      />
      <Stack.Screen name="FolderScreen" component={withPosthog(FolderScreen)} />
      <Stack.Screen
        name="YoutubeLink"
        component={withPosthog(YoutubeLinkScreen)}
      />
      <Stack.Screen name="NoteView" component={withPosthog(NoteViewScreen)} />
      <Stack.Screen
        name="Processing"
        component={withPosthog(ProcessingScreen)}
      />
      <Stack.Screen name="Settings" component={withPosthog(Settings)} />
      <Stack.Screen name="Events" component={withPosthog(EventsScreen)} />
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
          console.log('🔐 Auth state change:', event, session?.user?.email);

          if (event === 'SIGNED_IN' && session?.user) {
            // Set user identity in Sentry for better error tracking
            Sentry.setUser({
              id: session.user.id,
              email: session.user.email,
              username: session.user.user_metadata?.name,
            });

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
        await requestTrackingPermission();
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

const customNavigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    text: '#000000', // Set your desired text color
  },
};

export default Sentry.wrap(function App() {
  useEffect(() => {
    try {
      const delegate = new SuperWallDelegateMain();
      const options = new SuperwallOptions();
      options.logging.level = LogLevel.None;
      options.paywalls.shouldPreload = true;
      Superwall.configure({
        apiKey: SUPERWALL_API_KEY,
        options: options,
      });
      Superwall.shared.setDelegate(delegate);
    } catch (error) {
      console.error('🔍 App: Error initializing SuperWall:', error);
    }
  }, []);

  // Handle initial URL when app is opened via deep link
  useEffect(() => {
    const handleInitialURL = async () => {
      try {
        const url = await Linking.getInitialURL();
        if (url) {
          console.log('🔗 Initial URL received:', url);

          // Handle magic link authentication
          if (
            url.includes('type=magiclink') ||
            url.includes('access_token=') ||
            url.includes('error=access_denied')
          ) {
            console.log('🔐 Processing initial magic link...');
            console.log('🔍 Initial URL:', url);

            // Check for expired/invalid magic link errors
            if (
              url.includes('error=access_denied') &&
              url.includes('error_code=otp_expired')
            ) {
              console.error('❌ Initial magic link expired (from URL error)');
              Alert.alert(
                'Link Expired',
                'This login link has expired. Please request a new magic link.',
                [
                  {
                    text: 'OK',
                    onPress: () => {
                      // Navigate to login screen to request a new link
                      if (navigationRef.current?.isReady()) {
                        (navigationRef.current as any).navigate('Auth', {
                          screen: 'Login',
                        });
                      }
                    },
                  },
                ],
              );
              return;
            }

            try {
              // Parse the URL to extract tokens from fragment
              let accessToken, refreshToken, expiresAt;

              // Method 1: Try URL object parsing
              try {
                const urlObj = new URL(url);
                console.log('🔍 Initial URL object created successfully');
                console.log('🔍 Initial URL hash:', urlObj.hash);

                const fragment = urlObj.hash.substring(1); // Remove the # symbol
                console.log('🔍 Initial fragment:', fragment);

                const params = new URLSearchParams(fragment);
                console.log('🔍 Initial URLSearchParams created');

                accessToken = params.get('access_token');
                refreshToken = params.get('refresh_token');
                expiresAt = params.get('expires_at');
              } catch (urlError) {
                console.log(
                  '🔍 Initial URL object parsing failed, trying manual parsing',
                );

                // Method 2: Manual parsing for TestFlight compatibility
                const hashIndex = url.indexOf('#');
                if (hashIndex !== -1) {
                  const fragment = url.substring(hashIndex + 1);
                  console.log('🔍 Initial manual fragment:', fragment);

                  // Parse manually
                  const pairs = fragment.split('&');
                  for (const pair of pairs) {
                    const [key, value] = pair.split('=');
                    if (key === 'access_token')
                      accessToken = decodeURIComponent(value);
                    if (key === 'refresh_token')
                      refreshToken = decodeURIComponent(value);
                    if (key === 'expires_at')
                      expiresAt = decodeURIComponent(value);
                  }
                }
              }

              console.log('🔍 Initial access token exists:', !!accessToken);
              console.log('🔍 Initial refresh token exists:', !!refreshToken);
              console.log('🔍 Initial expires at:', expiresAt);

              if (accessToken && refreshToken) {
                console.log('🔑 Tokens extracted from initial magic link');

                // Set the session with the tokens
                const {data, error} = await supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                });

                if (error) {
                  console.error(
                    '❌ Initial magic link session setting failed:',
                    error,
                  );
                  console.error(
                    '❌ Initial error details:',
                    JSON.stringify(error, null, 2),
                  );
                  return;
                }

                if (data.user) {
                  console.log(
                    '✅ Initial magic link authentication successful',
                  );
                  console.log('✅ Initial user:', data.user.email);
                } else {
                  console.error(
                    '❌ No user data returned from initial setSession',
                  );
                }
              } else {
                console.error('❌ No tokens found in initial magic link');
                console.error(
                  '❌ Initial access token:',
                  accessToken ? 'exists' : 'missing',
                );
                console.error(
                  '❌ Initial refresh token:',
                  refreshToken ? 'exists' : 'missing',
                );
              }
            } catch (error: any) {
              console.error('❌ Error processing initial magic link:', error);
              console.error('❌ Initial error stack:', error.stack);
              console.error('❌ Initial error message:', error.message);
            }
          }
        }
      } catch (error) {
        console.error('Error handling initial URL:', error);
      }
    };

    handleInitialURL();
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

    const sub = Linking.addEventListener('url', async ({url}) => {
      console.log('🔗 Deep link received:', url);
      if (
        url.includes('type=magiclink') ||
        url.includes('access_token=') ||
        url.includes('error=access_denied') ||
        url.includes('join.boldnotes.ai/download')
      ) {
        console.log('🔐 Magic link received, processing authentication...');
        console.log('🔍 Full URL:', url);

        // Check for expired/invalid magic link errors
        if (
          url.includes('error=access_denied') &&
          url.includes('error_code=otp_expired')
        ) {
          console.error('❌ Magic link expired (from URL error)');
          Alert.alert(
            'Link Expired',
            'This login link has expired. Please request a new magic link.',
            [
              {
                text: 'OK',
                onPress: () => {
                  // Navigate to login screen to request a new link
                  if (navigationRef.current?.isReady()) {
                    (navigationRef.current as any).navigate('Auth', {
                      screen: 'Login',
                    });
                  }
                },
              },
            ],
          );
          return;
        }

        try {
          // Parse the URL to extract tokens from fragment
          let accessToken, refreshToken, expiresAt;

          // Method 1: Try URL object parsing
          try {
            const urlObj = new URL(url);
            console.log('🔍 URL object created successfully');
            console.log('🔍 URL hash:', urlObj.hash);

            const fragment = urlObj.hash.substring(1); // Remove the # symbol
            console.log('🔍 Fragment:', fragment);

            const params = new URLSearchParams(fragment);
            console.log('🔍 URLSearchParams created');

            accessToken = params.get('access_token');
            refreshToken = params.get('refresh_token');
            expiresAt = params.get('expires_at');
          } catch (urlError) {
            console.log('🔍 URL object parsing failed, trying manual parsing');

            // Method 2: Manual parsing for TestFlight compatibility
            const hashIndex = url.indexOf('#');
            if (hashIndex !== -1) {
              const fragment = url.substring(hashIndex + 1);
              console.log('🔍 Manual fragment:', fragment);

              // Parse manually
              const pairs = fragment.split('&');
              for (const pair of pairs) {
                const [key, value] = pair.split('=');
                if (key === 'access_token')
                  accessToken = decodeURIComponent(value);
                if (key === 'refresh_token')
                  refreshToken = decodeURIComponent(value);
                if (key === 'expires_at') expiresAt = decodeURIComponent(value);
              }
            }
          }

          console.log('🔍 Access token exists:', !!accessToken);
          console.log('🔍 Refresh token exists:', !!refreshToken);
          console.log('🔍 Expires at:', expiresAt);

          if (accessToken && refreshToken) {
            console.log('🔑 Tokens extracted from magic link');

            // Set the session with the tokens
            const {data, error} = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

            if (error) {
              console.error('❌ Magic link session setting failed:', error);
              console.error(
                '❌ Error details:',
                JSON.stringify(error, null, 2),
              );
              Alert.alert(
                'Authentication Error',
                `Failed to verify your login link: ${error.message}`,
              );
              return;
            }

            if (data.user) {
              console.log('✅ Magic link authentication successful');
              console.log('✅ User:', data.user.email);
              // The auth state change listener in supabase.ts will handle the rest
              // Navigate to main app
              if (navigationRef.current?.isReady()) {
                (navigationRef.current as any).navigate('Main', {
                  screen: 'NotesList',
                });
              }
            } else {
              console.error('❌ No user data returned from setSession');
              Alert.alert(
                'Authentication Error',
                'No user data received. Please try again.',
              );
            }
          } else {
            console.error('❌ No tokens found in magic link');
            console.error(
              '❌ Access token:',
              accessToken ? 'exists' : 'missing',
            );
            console.error(
              '❌ Refresh token:',
              refreshToken ? 'exists' : 'missing',
            );
            Alert.alert(
              'Authentication Error',
              'Invalid magic link format. Please try again.',
            );
          }
        } catch (error: any) {
          console.error('❌ Error processing magic link:', error);
          console.error('❌ Error stack:', error.stack);
          console.error('❌ Error message:', error.message);
          Alert.alert(
            'Authentication Error',
            `Failed to process your login link: ${
              error.message || 'Unknown error'
            }`,
          );
        }
        return;
      }

      // Handle signup verification
      if (url.includes('type=signup')) {
        if (navigationRef.current?.isReady()) {
          (navigationRef.current as any).navigate('Auth', {
            screen: 'Login',
          });
        }
        return;
      }

      // Handle password recovery
      if (url.includes('type=recovery')) {
        const urlObject = new URL(url);
        const fragmentParams = parseFragment(urlObject.hash);
        const access_token = fragmentParams.access_token;
        const refresh_token = fragmentParams.refresh_token;

        if (navigationRef.current?.isReady()) {
          (navigationRef.current as any).navigate('Auth', {
            screen: 'NewPassword',
            params: {
              access_token,
              refresh_token,
            },
          });
        }
      }
    });

    return () => sub.remove();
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
