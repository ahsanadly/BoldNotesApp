import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {theme} from '../constants/THEME';
import {supabase} from '../lib/supabase';
import * as Sentry from '@sentry/react-native';

type Props = {
  navigation: NativeStackNavigationProp<any>;
  route: any;
};

type ValidationErrors = {
  password?: string;
  confirmPassword?: string;
  general?: string;
};

export default function NewPasswordScreen({navigation, route}: Props) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const {access_token, refresh_token} = route.params || {};

  // useEffect(() => {
  //   const setInitialSession = async () => {
  //     if (!access_token || !refresh_token) return;

  //     const {error} = await supabase.auth.setSession({
  //       access_token,
  //       refresh_token,
  //     });

  //     if (error) {
  //       console.error('Error setting session:', error.message);
  //       Sentry.captureException(error);
  //       Alert.alert(
  //         'Session Error',
  //         'Could not verify your session. Please try again using a fresh link.',
  //       );
  //     }
  //   };
  //   setInitialSession();
  // }, [access_token, refresh_token]);

  const validateForm = () => {
    const newErrors: ValidationErrors = {};

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSetNewPassword = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);
      setErrors({});

      Sentry.addBreadcrumb({
        category: 'auth',
        message: 'New password submitted',
        level: 'info',
      });

      const {access_token, refresh_token} = route.params || {};

      if (!access_token || !refresh_token) {
        throw new Error(
          'Session is missing. Please use the original reset link.',
        );
      }

      // ✅ Step 1: Set session BEFORE updating password
      const {error: sessionError} = await supabase.auth.setSession({
        access_token,
        refresh_token,
      });

      if (sessionError) {
        throw sessionError;
      }

      // ✅ Step 2: Update the password
      const {error: updateError} = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      // ✅ Step 3: Show success message and redirect
      Alert.alert('Success', 'Your password has been updated successfully.', [
        {
          text: 'OK',
          onPress: () => navigation.navigate('Login' as never),
        },
      ]);
    } catch (error: any) {
      Sentry.captureException(error, {
        tags: {
          component: 'new-password',
          action: 'set-new-password',
        },
      });

      setErrors({
        general: error?.message || 'An error occurred. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (errors.password) {
      setErrors(prev => ({...prev, password: undefined}));
    }
  };

  const handleConfirmPasswordChange = (text: string) => {
    setConfirmPassword(text);
    if (errors.confirmPassword) {
      setErrors(prev => ({...prev, confirmPassword: undefined}));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Set New Password</Text>
      <Text style={styles.subtitle}>
        Please enter and confirm your new password.
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>New Password</Text>
        <TextInput
          style={[styles.input, errors.password && styles.inputError]}
          placeholder="Enter new password"
          value={password}
          onChangeText={handlePasswordChange}
          secureTextEntry
          autoCapitalize="none"
          placeholderTextColor="#DDD"
          editable={!loading}
        />
        {errors.password && (
          <Text style={styles.errorText}>{errors.password}</Text>
        )}
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Confirm Password</Text>
        <TextInput
          style={[styles.input, errors.confirmPassword && styles.inputError]}
          placeholder="Confirm new password"
          value={confirmPassword}
          onChangeText={handleConfirmPasswordChange}
          secureTextEntry
          autoCapitalize="none"
          placeholderTextColor="#DDD"
          editable={!loading}
        />
        {errors.confirmPassword && (
          <Text style={styles.errorText}>{errors.confirmPassword}</Text>
        )}
      </View>

      {errors.general && (
        <Text style={styles.generalError}>{errors.general}</Text>
      )}

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleSetNewPassword}
        disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Update Password</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.linkButton}
        onPress={() => navigation.navigate('Login')}
        disabled={loading}>
        <Text style={styles.linkText}>Back to Login</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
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
