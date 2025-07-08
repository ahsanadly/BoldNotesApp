import React from 'react';
import {View, Text, Image, StyleSheet} from 'react-native';
import Logo from '../../assets/Logo/Logo.png';
import {FONTS} from '../../constants/fonts';

const LogoHeader = ({showLogo = true}) => {
  return (
    <View style={styles.logoContainer}>
      {showLogo ? (
        <>
          <Image source={Logo} style={styles.logoImage} />
          <Text style={styles.logoText}>Bold Notes</Text>
        </>
      ) : (
        <Text style={styles.logoText}>Bold Notes</Text>
      )}
    </View>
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
