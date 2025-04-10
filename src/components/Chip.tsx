import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
  TextStyle,
} from 'react-native';
import {FONTS} from '../constants/fonts';

interface ChipProps {
  label: string;
  count?: number | string;
  onPress?: () => void;
  style?: ViewStyle;
  labelStyle?: TextStyle;
  countStyle?: TextStyle;
  disabled?: boolean;
  active?: boolean;
}

const Chip: React.FC<ChipProps> = ({
  label,
  count,
  onPress,
  style,
  labelStyle,
  countStyle,
  disabled = false,
  active = false,
}) => {
  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      style={[
        styles.container,
        active && styles.activeContainer,
        disabled && styles.disabledContainer,
        style,
      ]}
      onPress={!disabled ? onPress : undefined}
      activeOpacity={0.7}>
      <Text
        style={[
          styles.label,
          active && styles.activeLabel,
          disabled && styles.disabledLabel,
          labelStyle,
        ]}>
        {label}
      </Text>
      {count !== undefined && (
        <View style={styles.countContainer}>
          <Text
            style={[
              styles.count,
              active && styles.activeCount,
              disabled && styles.disabledCount,
              countStyle,
            ]}>
            {count}
          </Text>
        </View>
      )}
    </Container>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#21263610',
    borderWidth: 1,
    borderColor: '#21263610',
    borderRadius: 100,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  activeContainer: {
    backgroundColor: '#D1D1D6',
  },
  disabledContainer: {
    backgroundColor: '#F2F2F7',
    opacity: 0.7,
  },
  label: {
    fontSize: 14,
    color: '#212636',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
  activeLabel: {
    color: '#000000',
  },
  disabledLabel: {
    color: '#999999',
  },
  countContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 100,
    marginLeft: 8,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  count: {
    fontSize: 12,
    color: '#333333',
    fontFamily: FONTS?.INTER?.SEMI_BOLD || 'System',
  },
  activeCount: {
    color: '#000000',
  },
  disabledCount: {
    color: '#999999',
  },
});

export default Chip;
