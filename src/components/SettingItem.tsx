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
  description?: string;
  value?: string;
  iconColor?: string;
  labelColor?: string;
  containerStyle?: object;
  iconContainerStyle?: object;
  image?: ImageSourcePropType;
  onPress?: () => void;
  rightContent?: React.ReactNode;
  disabled?: boolean;
  icon?: any;
  iconStyle?: object;
  valueStyle?: object;
}

const SettingItem = ({
  iconName,
  label,
  description,
  value,
  iconColor = '#212636',
  containerStyle,
  iconContainerStyle,
  onPress,
  rightContent,
  disabled,
  icon,
  iconStyle,
  valueStyle,
}: SettingItemProps) => {
  return (
    <TouchableOpacity
      disabled={disabled}
      style={[styles.settingItem, containerStyle]}
      onPress={onPress}>
      <View style={[styles.settingItemLeft, description ? {flex: 1, alignItems: 'flex-start'} : undefined]}>
        {icon ? (
          <View style={styles.imageContainer}>
            <Image source={icon} style={[styles.iconImage, iconStyle]} />
          </View>
        ) : (
          <View style={[styles.iconContainer, iconContainerStyle, description ? {marginTop: 2} : undefined]}>
            <Icon name={iconName!} size={22} color={iconColor} />
          </View>
        )}
        <View style={description ? {flex: 1} : undefined}>
          <Text style={[styles.settingLabel]}>{label}</Text>
          {description && (
            <Text style={styles.settingDescription}>{description}</Text>
          )}
        </View>
      </View>
      {rightContent ? (
        rightContent
      ) : (
        <View style={styles.settingItemRight}>
          {value && (
            <Text style={[styles.settingValue, valueStyle]}>{value}</Text>
          )}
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
  },
  imageContainer: {
    justifyContent: 'center',
    gap: 10,
  },
  iconImage: {
    width: 20,
    height: 20,
  },
  settingItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconContainer: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#7E8180',
  },
  settingDescription: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#A0A0A0',
    marginTop: 4,
    lineHeight: 17,
  },
  settingItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingValue: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    color: '#263556',
    marginRight: 8,
    textAlign: 'right',
  },
  chevronRightIcon: {
    tintColor: '#6C6C6C',
    width: 16,
    height: 16,
  },
});

export default SettingItem;
