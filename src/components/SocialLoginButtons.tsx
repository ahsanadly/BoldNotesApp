import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
  Platform,
} from 'react-native';
import GoogleIcon from '../assets/Icons/Google.png';
import AppleIcon from '../assets/Icons/Apple.png';
import {theme} from '../constants/THEME';
import {useTranslation} from 'react-i18next';
interface SocialLoginButtonsProps {
  onGooglePress: () => void;
  onApplePress: () => void;
  onSignUpPress: () => void;
  googleLoading: boolean;
  appleLoading: boolean;
  showSignUp?: boolean;
}

const SocialLoginButtons: React.FC<SocialLoginButtonsProps> = ({
  onGooglePress,
  onApplePress,
  onSignUpPress,
  googleLoading,
  appleLoading,
  showSignUp = true,
}) => {
  const {t} = useTranslation();
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.googleButton}
        onPress={onGooglePress}
        activeOpacity={0.8}
        disabled={googleLoading}>
        <Image source={GoogleIcon} style={styles.googleIcon} />
        <Text style={styles.googleButtonText}>
          {googleLoading ? t('loading') : t('sign_in_with_google')}
        </Text>
      </TouchableOpacity>

      {Platform.OS === 'ios' && (
        <TouchableOpacity
          style={styles.appleButton}
          onPress={onApplePress}
          activeOpacity={0.8}
          disabled={appleLoading}>
          <Image source={AppleIcon} style={styles.appleIcon} />
          <Text style={styles.appleButtonText}>
            {appleLoading ? t('loading') : t('sign_in_with_apple')}
          </Text>
        </TouchableOpacity>
      )}
      {showSignUp && (
        <View style={styles.signUpContainer}>
          <Text style={styles.accountText}>{t('dont_have_an_account')} </Text>
          <TouchableOpacity
            onPress={onSignUpPress}
            disabled={googleLoading || appleLoading}
            activeOpacity={0.8}>
            <Text style={styles.signUpText}>{t('sign_up')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const {width} = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: 20,
    marginBottom: 30,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderRadius: 100,
    width: width - 40,
    height: 56,
    borderWidth: 1,
    borderColor: theme.button.border,
  },
  googleIcon: {
    width: 24,
    height: 24,
    marginRight: 12,
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
  },
  appleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.button.border,
    borderRadius: 100,
    width: width - 40,
    height: 56,
  },
  appleIcon: {
    width: 24,
    height: 24,
    marginRight: 12,
    tintColor: 'white',
  },
  appleButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'white',
  },
  signUpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accountText: {
    fontSize: 16,
    color: '#333333',
  },
  signUpText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.primary, // Green color for Sign Up text
  },
});

export default SocialLoginButtons;
