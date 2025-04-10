import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
} from 'react-native';
import GoogleIcon from '../assets/Icons/Google.png';
import AppleIcon from '../assets/Icons/Apple.png';
import {theme} from '../constants/THEME';

interface SocialLoginButtonsProps {
  onGooglePress: () => void;
  onApplePress: () => void;
  onSignUpPress: () => void;
}

const SocialLoginButtons: React.FC<SocialLoginButtonsProps> = ({
  onGooglePress,
  onApplePress,
  onSignUpPress,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.googleButton}
        onPress={onGooglePress}
        activeOpacity={0.8}>
        <Image source={GoogleIcon} style={styles.googleIcon} />
        <Text style={styles.googleButtonText}>Sign in with Google</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.appleButton}
        onPress={onApplePress}
        activeOpacity={0.8}>
        <Image source={AppleIcon} style={styles.appleIcon} />
        <Text style={styles.appleButtonText}>Sign in with Apple</Text>
      </TouchableOpacity>

      <View style={styles.signUpContainer}>
        <Text style={styles.accountText}>Don't have an Account? </Text>
        <TouchableOpacity onPress={onSignUpPress}>
          <Text style={styles.signUpText}>Sign Up</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const {width} = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    gap: 20,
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
    color: '#4CAF50', // Green color for Sign Up text
  },
});

export default SocialLoginButtons;
