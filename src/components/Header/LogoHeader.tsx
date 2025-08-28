import Superwall from '@superwall/react-native-superwall';
import React from 'react';
import {Image, StyleSheet, Text, TouchableOpacity} from 'react-native';
import Logo from '../../assets/Logo/Logo.png';
import {FONTS} from '../../constants/fonts';

const LogoHeader = ({showLogo = true}) => {
  return (
    <TouchableOpacity
      style={styles.logoContainer}
      onPress={async () => {
        await Superwall.shared.register({
          placement: 'TestPaywall',
        });
      }}>
      {showLogo ? (
        <>
          <Image source={Logo} style={styles.logoImage} />
          <Text style={styles.logoText}>Bold Notes</Text>
        </>
      ) : (
        <Text style={styles.logoText}>Bold Notes</Text>
      )}
    </TouchableOpacity>
  );
};

export default LogoHeader;

const styles = StyleSheet.create({
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoImage: {
    width: 30,
    height: 30,
    resizeMode: 'contain',
  },
  logoText: {
    fontSize: 18,
    color: '#263556',
    fontFamily: FONTS.MANROPE.BOLD,
    fontWeight: '700',
  },
});
