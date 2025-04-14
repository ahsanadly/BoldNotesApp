import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Image,
  ImageSourcePropType,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/Feather';
import {FONTS} from '../constants/fonts';
import ChevronRightIcon from '../assets/Icons/ChevronRight.png';

interface SettingItemProps {
  iconType: 'material' | 'feather';
  iconName: string;
  label: string;
  value?: string;
  iconColor?: string;
  labelColor?: string;
  containerStyle?: object;
  iconContainerStyle?: object;
  image?: ImageSourcePropType;
  onPress?: () => void;
}

const SettingItem = ({
  iconType,
  iconName,
  label,
  value,
  image,
  iconColor = '#212636',
  labelColor = '#212636',
  containerStyle,
  iconContainerStyle,
  onPress,
}: SettingItemProps) => {
  return (
    <TouchableOpacity
      style={[styles.settingItem, containerStyle]}
      onPress={onPress}>
      <View style={styles.settingItemLeft}>
        <View style={[styles.iconContainer, iconContainerStyle]}>
          {image ? (
            <Image source={image} style={styles.iconImage} />
          ) : iconType === 'material' ? (
            <Icon name={iconName} size={22} color={iconColor} />
          ) : (
            <Feather name={iconName} size={22} color={iconColor} />
          )}
        </View>
        <Text style={[styles.settingLabel, {color: labelColor}]}>{label}</Text>
      </View>
      <View style={styles.settingItemRight}>
        {value && <Text style={styles.settingValue}>{value}</Text>}
        <Image source={ChevronRightIcon} style={styles.chevronRightIcon} />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#00000010',
  },
  iconImage: {
    width: 24,
    height: 24,
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    backgroundColor: '#00000010',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderRadius: 12,
  },
  settingLabel: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
  settingItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingValue: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#BFBFBF',
    marginRight: 8,
  },
  chevronRightIcon: {
    tintColor: '#6C6C6C',
    width: 16,
    height: 16,
  },
});

export default SettingItem;
