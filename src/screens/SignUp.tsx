import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {useDispatch} from 'react-redux';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {setUser} from '../store/slices/authSlice';
import {theme} from '../constants/THEME';
import {supabase} from '../lib/supabase';
import {usePostHog} from 'posthog-react-native';
import * as Sentry from '@sentry/react-native';
import AuthHeader from '../components/AuthHeader';
import * as RNLocalize from 'react-native-localize';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';

type Props = {
  navigation: NativeStackNavigationProp<any>;
};

type ValidationErrors = {
  email?: string;
  password?: string;
  general?: string;
};

export const checkEmailExists = async (email: string): Promise<boolean> => {
  try {
    const {error} = await supabase.auth.signInWithPassword({
      email: email,
      password: 'dummy-password-for-check', // Use a dummy password
    });
    // If we get an invalid credentials error, the email exists
    if (error?.message?.includes('Invalid login credentials')) {
      return true;
    }

    // Any other error means the email doesn't exist
    return false;
  } catch (error) {
    return false;
  }
};

export default function SignupScreen({navigation}: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [verificationSent, setVerificationSent] = useState(false);
  const posthog = usePostHog();

  const validateForm = () => {
    const newErrors: ValidationErrors = {};

    // Email validation
    if (!email) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }

    // Password validation
    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setErrors({});

      // Track signup attempt
      Sentry.addBreadcrumb({
        category: 'auth',
        message: 'Signup attempt',
        level: 'info',
        data: {
          email: email.toLowerCase(),
        },
      });
      posthog.capture('signup_attempt', {
        email: email.toLowerCase(),
      });
      const {data, error} = await supabase.auth.signUp({
        email,
        password,
      });

      console.log('🚀 ~ handleSignup ~ data:', data);
      if (error) {
        throw error;
      }

      // Show verification message
      setVerificationSent(true);

      // Navigate to login after 3 seconds
      // setTimeout(() => {
      //   setVerificationSent(false);
      // }, 5000);
    } catch (error: any) {
      console.error('Signup error:', error);

      Sentry.captureException(error, {
        tags: {
          component: 'signup-screen',
          action: 'signup',
        },
        extra: {
          email: email.toLowerCase(),
        },
      });

      posthog.capture('signup_error', {
        error: error.message,
      });

      setErrors({
        general: error?.message || 'An error occurred during signup',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    // Clear email error when user starts typing
    if (errors.email) {
      setErrors(prev => ({...prev, email: undefined}));
    }
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    // Clear password error when user starts typing
    if (errors.password) {
      setErrors(prev => ({...prev, password: undefined}));
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 50 : 0}>
      <AuthHeader showBackButton={true} />
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.formContainer}>
          <Text style={styles.title}>
            {verificationSent ? 'Verify Your Email' : 'Create Account'}
          </Text>
          {!verificationSent && (
            <Text style={styles.subtitle}>
              Sign up to start recording and summarizing your notes
            </Text>
          )}

          {verificationSent ? (
            <>
              <View style={styles.verificationContainer}>
                <Text style={styles.verificationTitle}>{email}</Text>
                <Text style={styles.verificationText}>
                  Please check your inbox and verify your account.
                </Text>
                {/* <Text style={styles.redirectText}>
                Redirecting to login in a moment...
              </Text> */}
              </View>
              <TouchableOpacity
                style={{marginTop: 20}}
                onPress={() => navigation.replace('Login')}>
                <Text style={styles.emailHighlight}>Return to Sign In</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={[styles.input, errors.email && styles.inputError]}
                  placeholder="Enter your email"
                  value={email}
                  onChangeText={handleEmailChange}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor="#DDD"
                />
                {errors.email && (
                  <Text style={styles.errorText}>{errors.email}</Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={[styles.input, errors.password && styles.inputError]}
                  placeholder="Enter your password"
                  value={password}
                  onChangeText={handlePasswordChange}
                  secureTextEntry
                  placeholderTextColor="#DDD"
                />
                {errors.password && (
                  <Text style={styles.errorText}>{errors.password}</Text>
                )}
              </View>

              {errors.general && (
                <Text style={styles.generalError}>{errors.general}</Text>
              )}

              <TouchableOpacity
                style={[styles.button, loading && styles.buttonDisabled]}
                onPress={handleSignup}
                disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>Sign Up</Text>
                )}
              </TouchableOpacity>

              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account?</Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Login' as never)}>
                  <Text style={styles.loginLink}>Login</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  formContainer: {
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
    textAlign: 'center',
    fontFamily: 'Manrope',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 30,
    fontFamily: 'Manrope',
  },
  inputContainer: {
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
    fontFamily: 'Manrope',
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    fontSize: 16,
    fontFamily: 'Manrope',
  },
  inputError: {
    borderColor: '#ff4444',
  },
  errorText: {
    color: '#ff4444',
    fontSize: 12,
    marginTop: 5,
    marginLeft: 5,
    fontFamily: 'Manrope',
  },
  generalError: {
    textAlign: 'center',
    marginBottom: 15,
    fontSize: 14,
    color: '#ff4444',
    fontFamily: 'Manrope',
  },
  button: {
    backgroundColor: theme.colors.primary,
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 15,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Manrope',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  loginText: {
    color: '#333',
    fontSize: 16,
    fontFamily: 'Manrope',
  },
  loginLink: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 5,
    fontFamily: 'Manrope',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  verificationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    marginVertical: 20,
    backgroundColor: '#f0f9ff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cce5ff',
  },
  verificationTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: theme.colors.primary,
    marginBottom: 15,
    fontFamily: 'Manrope',
  },
  verificationText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 15,
    lineHeight: 24,
    fontFamily: 'Manrope',
  },
  emailHighlight: {
    fontWeight: 'bold',
    color: theme.colors.primary,
    fontFamily: 'Manrope',
    textAlign: 'center',
  },
  redirectText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
    fontFamily: 'Manrope',
  },
  redirectLoader: {
    marginTop: 10,
  },
});
