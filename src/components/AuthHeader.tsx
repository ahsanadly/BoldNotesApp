import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {useNavigation} from '@react-navigation/native';
import {theme} from '../constants/THEME';

type AuthHeaderProps = {
  title?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
};

const AuthHeader: React.FC<AuthHeaderProps> = ({
  title,
  showBackButton = true,
  onBackPress,
}) => {
  const navigation = useNavigation();

  const handleBackPress = () => {
    if (onBackPress) {
      onBackPress();
    } else {
      navigation.goBack();
    }
  };

  return (
    <View style={styles.header}>
      {showBackButton && (
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBackPress}
          hitSlop={{top: 20, bottom: 20, left: 20, right: 20}}>
          <Icon name="chevron-left" size={25} color={theme.colors.primary} />
        </TouchableOpacity>
      )}
      {title && <Text style={styles.headerTitle}>{title}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    position: 'absolute',
    top: 100,
    left: 25,
    right: 0,
    zIndex: 100,
  },
  backButton: {
    padding: 1,
    borderRadius: 10,
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 16,
    fontFamily: 'Manrope',
    color: '#333',
  },
});

export default AuthHeader;
