import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import * as Sentry from '@sentry/react-native';
import {usePostHog} from 'posthog-react-native';
import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as RNLocalize from 'react-native-localize';
import {useDispatch} from 'react-redux';
import AuthHeader from '../components/AuthHeader';
import {theme} from '../constants/THEME';
import {supabase} from '../lib/supabase';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {setUser} from '../store/slices/authSlice';
// import Icon from 'react-native-vector-icons/MaterialCommunityIcons';  // Commented as not needed right now

type Props = {
  navigation: NativeStackNavigationProp<any>;
};

type ValidationErrors = {
  email?: string;
  password?: string;
  general?: string;
};

export default function LoginScreen({navigation}: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const dispatch = useDispatch();
  const {identifyUser} = useMarketingServiceHooks();
  const posthog = usePostHog();
  const {t} = useTranslation();
  const validateForm = () => {
    const newErrors: ValidationErrors = {};

    // Email validation
    if (!email) {
      newErrors.email = t('email_is_required');
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = t('please_enter_a_valid_email');
    }

    // Password validation
    if (!password) {
      newErrors.password = t('password_is_required');
    } else if (password.length < 8) {
      newErrors.password = t('password_must_be_at_least_8_characters');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setErrors({});
      posthog.capture('auth_started', {
        provider: 'email',
      });
      // Track login attempt
      Sentry.addBreadcrumb({
        category: 'auth',
        message: 'Login attempt',
        level: 'info',
        data: {
          email: email.toLowerCase(),
        },
      });

      const {data, error} = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      if (data.user) {
        const user = data.user;
        const locales = RNLocalize.getLocales();
        const language = locales[0]?.languageTag;
        const country = RNLocalize.getCountry();
        posthog.capture('auth_completed', {
          provider: 'email',
          email: user.email || '',
          signup_date: user.created_at,
        });
        identifyUser(user.id, {
          email: user.email,
          name: user.user_metadata?.name,
          accountType: 'password',
          signup_date: user.created_at,
          last_login: user.last_sign_in_at,
          device_type: Platform.OS,
          location: country,
          language: language,
        });

        Sentry.setUser({
          id: user.id,
          email: user.email,
          username: user.user_metadata?.name,
        });

        dispatch(
          setUser({
            email: user.email,
            id: user.id,
            name: user.user_metadata?.name,
          }),
        );
      }
    } catch (error: any) {
      Sentry.captureException(error, {
        tags: {
          component: 'login-screen',
          action: 'login',
        },
        extra: {
          email: email.toLowerCase(),
        },
      });

      setErrors({
        general: error?.message || t('an_error_occurred_during_login'),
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

  const handleMagicLinkLogin = async () => {
    if (!email) {
      setErrors({email: t('email_is_required')});
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setErrors({email: t('please_enter_a_valid_email')});
      return;
    }

    try {
      setLoading(true);
      setErrors({});

      posthog.capture('magic_link_requested', {
        email: email.toLowerCase(),
      });

      const {error} = await supabase.auth.signInWithOtp({
        email: email.toLowerCase(),
        options: {
          emailRedirectTo: 'https://join.boldnotes.ai/download',
        },
      });

      if (error) {
        throw error;
      }

      // Show success message
      Alert.alert(
        'Magic Link Sent!',
        'Check your email and click the link to sign in.',
        [{text: 'OK'}],
      );
    } catch (error: any) {
      Sentry.captureException(error, {
        tags: {
          component: 'login-screen',
          action: 'magic-link-login',
        },
        extra: {
          email: email.toLowerCase(),
        },
      });

      setErrors({
        general:
          error?.message || 'Failed to send magic link. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <AuthHeader showBackButton={true} />
      <Text style={styles.title}>Bold Notes!</Text>
      <Text style={styles.subtitle}>{t('sign_in_description')}</Text>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>{t('email')}</Text>
        <TextInput
          style={[styles.input, errors.email && styles.inputError]}
          placeholder={t('enter_your_email')}
          value={email}
          onChangeText={handleEmailChange}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholderTextColor="#DDD"
          editable={!loading}
        />
        {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>{t('password')}</Text>
        <TextInput
          style={[styles.input, errors.password && styles.inputError]}
          placeholder={t('enter_your_password')}
          placeholderTextColor="#DDD"
          value={password}
          onChangeText={handlePasswordChange}
          secureTextEntry
          editable={!loading}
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
        onPress={handleLogin}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{t('login')}</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.magicLinkButton, loading && styles.buttonDisabled]}
        onPress={handleMagicLinkLogin}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.magicLinkButtonText}>Login with Magic Link</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkButton}
        onPress={() => navigation.navigate('ForgotPassword')}
        disabled={loading}>
        <Text style={styles.linkText}>{t('forgot_password')}</Text>
      </TouchableOpacity>

      <View style={styles.signupContainer}>
        <Text style={styles.signupText}>{t('dont_have_an_account')}</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Signup')}
          disabled={loading}>
          <Text style={styles.signupLink}>{t('sign_up')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 40,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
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
    color: 'black',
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
    color: '#ff4444',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 15,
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
  magicLinkButton: {
    backgroundColor: '#6c757d',
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  magicLinkButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Manrope',
  },
  linkButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  linkText: {
    color: theme.colors.primary,
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Manrope',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  signupText: {
    color: '#333',
    fontSize: 16,
    fontFamily: 'Manrope',
  },
  signupLink: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 5,
    fontFamily: 'Manrope',
  },
  /* Commented social login styles
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#ddd',
  },
  dividerText: {
    marginHorizontal: 10,
    color: '#666',
    fontSize: 14,
  },
  socialButton: {
    flexDirection: 'row',
    height: 50,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  googleButton: {
    marginTop: 10,
  },
  appleButton: {
    backgroundColor: '#fff',
  },
  socialButtonText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#000',
    fontWeight: '500',
  },
  */
});
