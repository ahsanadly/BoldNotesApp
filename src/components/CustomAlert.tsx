import React from 'react';
import {View, Text, StyleSheet, Image, TouchableOpacity} from 'react-native';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import {FONTS} from '../constants/fonts';

const AlertCheck = require('../assets/Icons/AlertCheck.png');

interface CustomAlertProps {
  message: string;
  visible: boolean;
  onClose: () => void;
}

const CustomAlert: React.FC<CustomAlertProps> = ({
  message,
  visible,
  onClose,
}) => {
  if (!visible) {
    return null;
  }
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Image source={AlertCheck} style={styles.icon} resizeMode="contain" />
      </View>
      <Text style={styles.message}>{message}</Text>
      <TouchableOpacity
        onPress={onClose}
        style={styles.closeButton}
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
        <MaterialIcon name="close" size={22} color="#263556" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E5FFF1',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 15,
    width: '100%',
    marginTop: 10,
  },
  iconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  icon: {
    width: 20,
    height: 20,
  },
  message: {
    flex: 1,
    color: '#263556',
    fontSize: 14,
    fontWeight: '500',
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  closeButton: {
    marginLeft: 12,
    padding: 2,
  },
});

export default CustomAlert;
