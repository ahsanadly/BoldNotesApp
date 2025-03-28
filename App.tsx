import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {Provider} from 'react-redux';
import {store, persistor} from './src/store';
import 'react-native-gesture-handler';
import 'react-native-reanimated';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {Platform, StyleSheet} from 'react-native';
import {PersistGate} from 'redux-persist/integration/react';
import NotesListScreen from './src/screens/NotesListScreen';
import NoteViewScreen from './src/screens/NoteViewScreen';
import RecordingScreeniOS from './src/screens/RecordingScreen/ios';
import RecordingScreenAndroid from './src/screens/RecordingScreen/android';

const Stack = createNativeStackNavigator();

// function AuthStack() {
//   return (
//     <Stack.Navigator screenOptions={{headerShown: false}}>
//       <Stack.Screen name="Login" component={LoginScreen} />
//       <Stack.Screen name="Signup" component={SignupScreen} />
//     </Stack.Navigator>
//   );
// }

function RootNavigator() {
  // const isAuthenticated = useSelector(
  //   (state: RootState) => state.auth.isAuthenticated,
  // );

  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      {/* {!isAuthenticated ? (
        <Stack.Screen name="Auth" component={AuthStack} />
      ) : ( */}
      <Stack.Screen name="NotesList" component={NotesListScreen} />
      <Stack.Screen
        name="Recording"
        component={
          Platform.OS === 'ios' ? RecordingScreeniOS : RecordingScreenAndroid
        }
      />
      <Stack.Screen name="NoteView" component={NoteViewScreen} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <NavigationContainer>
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
