import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ImageStyle,
} from 'react-native';
import {FONTS} from '../../constants/fonts';
import ShareIcon from '../../assets/Icons/Share.png';
import BackIcon from '../../assets/Icons/ChevronBack.png';
import CrossIcon from '../../assets/Icons/Cross.png';

interface HeaderProps {
  title: string;
  onBackPress?: () => void;
  onRightButtonPress?: () => void;
  rightComponent?: React.ReactNode;
  disabled?: boolean;
  containerStyle?: ViewStyle;
  titleStyle?: TextStyle;
  backButtonStyle?: ViewStyle;
  backIconStyle?: ImageStyle;
  showBackButton?: boolean;
  backIcon?: any; // For custom back icon
  showRightComponent?: boolean;
  middleContent?: React.ReactNode;
  showCross?: boolean;
}

const Header: React.FC<HeaderProps> = ({
  title,
  onBackPress,
  rightComponent,
  onRightButtonPress,
  disabled = false,
  containerStyle,
  titleStyle,
  backButtonStyle,
  backIconStyle,
  showBackButton = true,
  showRightComponent = false,
  middleContent,
  showCross = false,
}) => {
  return (
    <View style={[styles.header, containerStyle]}>
      <View style={styles.leftContainer}>
        {showBackButton ? (
          <TouchableOpacity
            onPress={onBackPress}
            style={[styles.backButton, backButtonStyle]}
            disabled={disabled}>
            {showCross ? (
              <Image source={CrossIcon} style={styles.crossButton} />
            ) : (
              <Image source={BackIcon} style={styles.backIcon} />
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {middleContent ? (
        middleContent
      ) : (
        <View style={styles.titleContainer}>
          <Text style={[styles.headerTitle, titleStyle]}>{title}</Text>
        </View>
      )}

      <View style={styles.rightContainer}>
        {showRightComponent ? (
          rightComponent ? (
            rightComponent
          ) : (
            <TouchableOpacity
              onPress={onRightButtonPress}
              style={[styles.backButton, backButtonStyle]}
              disabled={disabled}>
              <Image
                source={ShareIcon}
                style={[styles.backIcon, backIconStyle]}
              />
            </TouchableOpacity>
          )
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 10,
    zIndex: 100,
  },
  leftContainer: {
    flex: 1,
    alignItems: 'flex-start',
  },
  titleContainer: {
    flex: 2,
    alignItems: 'center',
  },
  rightContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  headerTitle: {
    fontSize: 18,
    color: '#FFF',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontWeight: '500',
    textAlign: 'center',
  },
  backIcon: {
    width: 7.5,
    height: 13.33,
    tintColor: '#212636',
  },
  backButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crossButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',

    width: 10,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 24,
    height: 24,
  },
});

export default Header;
