import React, {useEffect, useRef} from 'react';
import {
  View,
  TouchableOpacity,
  Image,
  StyleSheet,
  Animated,
} from 'react-native';
import StartRecording from '../assets/Icons/MicList.png';
import PauseRecording from '../assets/Icons/Pause.png';
import {theme} from '../constants/THEME';

const PULSE_SIZE = 340;

const PulseButton = ({
  paused,
  onPress,
}: {
  paused: boolean;
  onPress: () => void;
}) => {
  // Animation values
  const pulseScale = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  // Animation references for cleanup
  const pulseAnimation = useRef<Animated.CompositeAnimation | null>(null);
  const buttonAnimation = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    // Clean up any existing animations
    if (pulseAnimation.current) {
      pulseAnimation.current.stop();
    }
    if (buttonAnimation.current) {
      buttonAnimation.current.stop();
    }

    if (!paused) {
      // Button beating animation
      buttonAnimation.current = Animated.loop(
        Animated.sequence([
          Animated.timing(buttonScale, {
            toValue: 1.1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(buttonScale, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
      );

      // Single pulse animation
      pulseAnimation.current = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(pulseScale, {
              toValue: 1.5,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(pulseOpacity, {
              toValue: 0.3,
              duration: 150,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(pulseOpacity, {
            toValue: 0,
            duration: 650,
            useNativeDriver: true,
          }),
        ]),
      );

      // Start animations with a delay to sync with button
      setTimeout(() => {
        buttonAnimation.current?.start();
        pulseAnimation.current?.start();
      }, 400);
    } else {
      // Reset all values
      pulseScale.setValue(1);
      pulseOpacity.setValue(0);
      buttonScale.setValue(1);
    }

    // Cleanup function
    return () => {
      if (pulseAnimation.current) {
        pulseAnimation.current.stop();
      }
      if (buttonAnimation.current) {
        buttonAnimation.current.stop();
      }
    };
  }, [paused, pulseScale, pulseOpacity, buttonScale]);

  return (
    <View style={styles.wrapper}>
      {/* Single pulse circle */}
      <Animated.View
        style={[
          styles.pulseCircle,
          {
            transform: [{scale: pulseScale}],
            opacity: pulseOpacity,
          },
        ]}
      />

      {/* Button */}
      <Animated.View
        style={[
          styles.buttonContainer,
          {
            transform: [{scale: buttonScale}],
          },
        ]}>
        <TouchableOpacity
          style={styles.button}
          onPress={onPress}
          activeOpacity={0.7}>
          <Image
            source={paused ? StartRecording : PauseRecording}
            style={paused ? styles.recordIcon : styles.pauseIcon}
          />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

export default PulseButton;

const styles = StyleSheet.create({
  wrapper: {
    width: PULSE_SIZE - 50,
    height: PULSE_SIZE - 50,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  pulseCircle: {
    position: 'absolute',
    width: 155,
    height: 155,
    borderRadius: 155 / 2,
    borderWidth: 3,
    borderColor: theme.colors.primary,
  },
  buttonContainer: {
    zIndex: 1,
  },
  button: {
    width: 155,
    height: 155,
    borderRadius: 155 / 2,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.1,
    shadowRadius: 4.84,
  },
  recordIcon: {
    width: 120,
    height: 120,
    resizeMode: 'contain',
  },
  pauseIcon: {
    width: 80,
    height: 80,
    resizeMode: 'contain',
  },
});
