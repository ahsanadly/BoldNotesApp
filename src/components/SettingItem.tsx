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
import {FONTS} from '../constants/fonts';
import ChevronRightIcon from '../assets/Icons/ChevronRight.png';

interface SettingItemProps {
  iconName?: string;
  label: string;
  value?: string;
  iconColor?: string;
  labelColor?: string;
  containerStyle?: object;
  iconContainerStyle?: object;
  image?: ImageSourcePropType;
  onPress?: () => void;
  rightContent?: React.ReactNode;
  disabled?: boolean;
}

const SettingItem = ({
  iconName,
  label,
  value,
  image,
  iconColor = '#212636',
  labelColor = '#212636',
  containerStyle,
  iconContainerStyle,
  onPress,
  rightContent,
  disabled,
}: SettingItemProps) => {
  return (
    <TouchableOpacity
      disabled={disabled}
      style={[styles.settingItem, containerStyle]}
      onPress={onPress}>
      <View style={styles.settingItemLeft}>
        <View style={[styles.iconContainer, iconContainerStyle]}>
          {image ? (
            <Image source={image} style={styles.iconImage} />
          ) : (
            <Icon name={iconName!} size={22} color={iconColor} />
          )}
        </View>
        <Text style={[styles.settingLabel, {color: labelColor}]}>{label}</Text>
      </View>
      {rightContent ? (
        rightContent
      ) : (
        <View style={styles.settingItemRight}>
          {value && <Text style={styles.settingValue}>{value}</Text>}
          <Image source={ChevronRightIcon} style={styles.chevronRightIcon} />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  iconImage: {
    width: 20,
    height: 20,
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
