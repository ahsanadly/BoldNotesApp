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
import {
  Platform,
  StyleSheet,
  Linking,
  Alert,
  View,
  TouchableOpacity,
  Text,
  StatusBar,
} from 'react-native';
import {PersistGate} from 'redux-persist/integration/react';
import NotesListScreen from './src/screens/NotesListScreen';
import NoteViewScreen from './src/screens/NoteViewScreen';
import RecordingScreeniOS from './src/screens/RecordingScreen/ios';
import RecordingScreenAndroid from './src/screens/RecordingScreen/android';
import LoginScreen from './src/screens/Login';
import SignupScreen from './src/screens/SignUp';
import ForgotPasswordScreen from './src/screens/ForgotPassword';
import {supabase} from './src/lib/supabase';
import {useDispatch} from 'react-redux';
import {logout, setUser} from './src/store/slices/authSlice';
import OnboardingScreen from './src/screens/OnboardingScreen';
import {createDrawerNavigator} from '@react-navigation/drawer';
import {DrawerItem} from '@react-navigation/drawer';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {resetNotes} from './src/store/slices/notesSlice';
import {resetTranscript} from './src/store/slices/transcriptSlice';
import BootSplash from 'react-native-bootsplash';
import {PostHogProvider, usePostHog} from 'posthog-react-native';
import Settings from './src/screens/Settings';
import Superwall, {
  LogLevel,
  SuperwallOptions,
} from '@superwall/react-native-superwall';
import IntroScreen from './src/screens/IntroScreen';
import {useCustomerIO} from './src/lib/customerio';
// import {MyPurchaseController} from './src/utils/SuperwallPurchaseController';

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();

function AuthStack() {
  // const onboardingComplete = useSelector(
  //   (state: RootState) => state.auth.onboardingComplete,
  // );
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

function CustomDrawerContent({navigation}: any) {
  const dispatch = useDispatch();

  const handleContactUs = () => {
    Linking.openURL('mailto:support@boldnotes.ai');
  };

  return (
    <View style={{flex: 1, padding: 20, paddingTop: 60}}>
      <View style={{flex: 1}}>
        <DrawerItem
          label="Home"
          onPress={() => navigation.navigate('Main', {screen: 'NotesList'})}
          icon={({color, size}) => (
            <Icon name="home" size={size} color={color} />
          )}
        />
        <DrawerItem
          label="Record"
          onPress={() => navigation.navigate('Main', {screen: 'Recording'})}
          icon={({color, size}) => (
            <Icon name="microphone" size={size} color={color} />
          )}
        />
        <DrawerItem
          label="Logout"
          onPress={handleLogout}
          icon={({color, size}) => (
            <Icon name="logout" size={size} color="#FF0000" />
          )}
          labelStyle={{color: '#FF0000'}}
          style={{opacity: 0.8}}
        />
      </View>

      <View style={styles.bottomLinks}>
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={() => Linking.openURL('https://boldnotes.ai/privacy')}
            style={styles.bottomLink}>
            <Text style={styles.bottomLinkText}>Privacy Policy</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Linking.openURL('https://boldnotes.ai/terms')}
            style={styles.bottomLink}>
            <Text style={styles.bottomLinkText}>Terms of Service</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={handleContactUs}
          style={[styles.bottomLink, styles.contactLink]}>
          <Text style={styles.bottomLinkText}>Contact Us</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function MainStack() {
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
      const {
        data: {subscription},
      } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          // Handle successful sign in
          dispatch(
            setUser({
              email: session.user.email,
              id: session.user.id,
              name: session.user.user_metadata.name,
            }),
          );
        } else if (event === 'SIGNED_OUT') {
          // Handle sign out
          dispatch(logout());
        }
      });
      subs = subscription;
    };

    init().finally(async () => {
      await BootSplash.hide({fade: true});
      console.log('BootSplash has been hidden successfully');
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

export default function App() {
  const {initializeCustomerIO} = useCustomerIO();

  useEffect(() => {
    initializeCustomerIO();
    const options = new SuperwallOptions();
    options.logging.level = LogLevel.Warn;
    options.paywalls.shouldPreload = true;

    Superwall.configure({
      apiKey: 'pk_5f6ee140f0c84d770c52fbc93cf6118a0647c0a3e1aae636',
      options: options,
    });
  }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar backgroundColor="#FFFFFF" barStyle="dark-content" />
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <NavigationContainer theme={customNavigationTheme} linking={linking}>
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
}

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
