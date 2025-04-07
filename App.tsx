import React, {useEffect} from 'react';
import {NavigationContainer, LinkingOptions} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {Provider, useSelector} from 'react-redux';
import {store, persistor, RootState} from './src/store';
import 'react-native-gesture-handler';
import 'react-native-reanimated';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {Platform, StyleSheet, Linking, Alert} from 'react-native';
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
// import Superwall from '@superwall/react-native-superwall';
// import {MyPurchaseController} from './src/utils/SuperwallPurchaseController';

const Stack = createNativeStackNavigator();

function AuthStack() {
  // const onboardingComplete = useSelector(
  //   (state: RootState) => state.auth.onboardingComplete,
  // );
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {!false && (
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      )}
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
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

function RootNavigator() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.auth.isAuthenticated,
  );
  const dispatch = useDispatch();

  useEffect(() => {
    // Listen for auth state changes
    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        // Handle successful sign in
        dispatch(
          setUser({
            email: session.user.email,
            id: session.user.id,
          }),
        );
      } else if (event === 'SIGNED_OUT') {
        // Handle sign out
        dispatch(logout());
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [dispatch]);

  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthStack} />
      ) : (
        <>
          <Stack.Screen name="NotesList" component={NotesListScreen} />
          <Stack.Screen
            name="Recording"
            component={
              Platform.OS === 'ios'
                ? RecordingScreeniOS
                : RecordingScreenAndroid
            }
          />
          <Stack.Screen name="NoteView" component={NoteViewScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  // useEffect(() => {
  //   const purchaseController = new MyPurchaseController();
  //   Superwall.configure({
  //     apiKey: 'pk_5f6ee140f0c84d770c52fbc93cf6118a0647c0a3e1aae636',
  //     purchaseController: purchaseController,
  //   });
  // }, []);

  return (
    <GestureHandlerRootView style={styles.container}>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <NavigationContainer linking={linking}>
            <RootNavigator />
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
});
