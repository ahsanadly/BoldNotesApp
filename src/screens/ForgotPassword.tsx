import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { theme } from '../constants/THEME';
import { supabase } from '../lib/supabase';
import * as Sentry from '@sentry/react-native';
import AuthHeader from '../components/AuthHeader';
import { useTranslation } from 'react-i18next';

type Props = {
  navigation: NativeStackNavigationProp<any>;
};

type ValidationErrors = {
  email?: string;
  general?: string;
};

export default function ForgotPasswordScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const { t } = useTranslation();
  const validateForm = () => {
    const newErrors: ValidationErrors = {};

    if (!email) {
      newErrors.email = t('email_is_required');
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = t('please_enter_a_valid_email');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleResetPassword = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      setErrors({});

      // Track password reset attempt
      Sentry.addBreadcrumb({
        category: 'auth',
        message: 'Password reset requested',
        level: 'info',
        data: {
          email: email.toLowerCase(),
        },
      });

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'com.boldnotes.app://reset-password/new-password',
      });

      if (error) {
        throw error;
      }

      // Show success message
      setErrors({
        general: t(
          'password_reset_instructions_have_been_sent_to_your_email_address',
        ),
      });

      // Clear form
      setEmail('');

      // Navigate back to login after a delay
      setTimeout(() => {
        navigation.replace('Intro' as never);
      }, 2000);
    } catch (error: any) {
      Sentry.captureException(error, {
        tags: {
          component: 'forgot-password',
          action: 'reset-password',
        },
        extra: {
          email: email.toLowerCase(),
        },
      });

      setErrors({
        general: error?.message || t('an_error_occurred_please_try_again'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (errors.email) {
      setErrors(prev => ({ ...prev, email: undefined }));
    }
  };

  return (
    <View style={styles.container}>
      <AuthHeader showBackButton={true} />
      <Text style={styles.title}>{t('forgot_password')}</Text>
      <Text style={styles.subtitle}>{t('reset_password_description')}</Text>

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

      {errors.general && (
        <Text
          style={[
            styles.generalError,
            errors.general.includes('sent') && styles.successText,
          ]}>
          {errors.general}
        </Text>
      )}

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleResetPassword}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{t('send_reset_link')}</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkButton}
        onPress={() => navigation.goBack()}
        disabled={loading}>
        <Text style={styles.linkText}>{t('back_to_login')}</Text>
      </TouchableOpacity>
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
  successText: {
    color: theme.colors.primary,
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
    textAlign: 'center',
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
});
