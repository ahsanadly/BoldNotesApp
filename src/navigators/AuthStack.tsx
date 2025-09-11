import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {withPosthog} from '../components/withPosthog';
import ForgotPasswordScreen from '../screens/ForgotPassword';
import IntroScreen from '../screens/IntroScreen';
import LoginScreen from '../screens/Login';
import NewPasswordScreen from '../screens/NewPassword';
import SignupScreen from '../screens/SignUp';

const Stack = createNativeStackNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="Intro" component={withPosthog(IntroScreen) as any} />
      <Stack.Screen
        name="Signup"
        component={withPosthog(SignupScreen) as any}
      />
      <Stack.Screen name="Login" component={withPosthog(LoginScreen) as any} />
      <Stack.Screen
        name="ForgotPassword"
        component={withPosthog(ForgotPasswordScreen) as any}
      />
      <Stack.Screen
        name="NewPassword"
        component={withPosthog(NewPasswordScreen) as any}
      />
    </Stack.Navigator>
  );
}

export default AuthStack;
