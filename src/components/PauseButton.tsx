import React, {useEffect, useState} from 'react';
import {View, TouchableOpacity, Image, StyleSheet} from 'react-native';
import Animated, {
  useSharedValue,
  withRepeat,
  withTiming,
  cancelAnimation,
  Easing,
  withSequence,
  withDelay,
} from 'react-native-reanimated';
import {
  Canvas,
  Circle,
  Paint,
  StrokeCap,
  StrokeJoin,
} from '@shopify/react-native-skia';
import StartRecording from '../assets/Icons/MicList.png';

import PauseRecording from '../assets/Icons/Pause.png';
import {theme} from '../constants/THEME';

const PULSE_SIZE = 340;

const PulseButtonSkia = ({
  paused,
  onPress,
}: {
  paused: boolean;
  onPress: () => void;
}) => {
  // Animation values for the 3 pulse circles
  const radius1 = useSharedValue(30);
  const radius2 = useSharedValue(30);
  const radius3 = useSharedValue(30);
  const opacity1 = useSharedValue(0);
  const opacity2 = useSharedValue(0);
  const opacity3 = useSharedValue(0);

  // Button scale animation for beating effect
  const buttonScale = useSharedValue(1);

  const [r1, setR1] = useState(30);
  const [r2, setR2] = useState(30);
  const [r3, setR3] = useState(30);
  const [o1, setO1] = useState(0);
  const [o2, setO2] = useState(0);
  const [o3, setO3] = useState(0);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    let interval: NodeJS.Timer;

    if (!paused) {
      // Button beating animation (800ms total cycle)
      buttonScale.value = withRepeat(
        withSequence(
          withTiming(1.1, {duration: 600, easing: Easing.out(Easing.cubic)}),
          withTiming(1, {duration: 600, easing: Easing.in(Easing.cubic)}),
        ),
        -1,
        false,
      );

      // First circle animation (starts when button bounces)
      radius1.value = withRepeat(
        withDelay(
          400, // Start when button reaches peak
          withTiming(PULSE_SIZE / 2 - 50, {
            duration: 800,
            easing: Easing.out(Easing.cubic),
          }),
        ),
        -1,
        false,
      );
      opacity1.value = withRepeat(
        withDelay(
          400,
          withSequence(
            withTiming(0.08, {duration: 150, easing: Easing.out(Easing.cubic)}),
            withTiming(0, {duration: 650, easing: Easing.linear}),
          ),
        ),
        -1,
        false,
      );

      // Second circle animation (starts after first one ends)
      radius2.value = withRepeat(
        withDelay(
          1200, // 400 + 800
          withTiming(PULSE_SIZE / 2 - 50, {
            duration: 800,
            easing: Easing.out(Easing.cubic),
          }),
        ),
        -1,
        false,
      );
      opacity2.value = withRepeat(
        withDelay(
          1200,
          withSequence(
            withTiming(0.06, {duration: 150, easing: Easing.out(Easing.cubic)}),
            withTiming(0, {duration: 650, easing: Easing.linear}),
          ),
        ),
        -1,
        false,
      );

      // Third circle animation (starts after second one ends)
      radius3.value = withRepeat(
        withDelay(
          2000, // 1200 + 800
          withTiming(PULSE_SIZE / 2 - 50, {
            duration: 800,
            easing: Easing.out(Easing.cubic),
          }),
        ),
        -1,
        false,
      );
      opacity3.value = withRepeat(
        withDelay(
          2000,
          withSequence(
            withTiming(0.04, {duration: 150, easing: Easing.out(Easing.cubic)}),
            withTiming(0, {duration: 650, easing: Easing.linear}),
          ),
        ),
        -1,
        false,
      );

      interval = setInterval(() => {
        setR1(radius1.value);
        setR2(radius2.value);
        setR3(radius3.value);
        setO1(opacity1.value);
        setO2(opacity2.value);
        setO3(opacity3.value);
        setScale(buttonScale.value);
      }, 16);
    } else {
      // Cancel all animations
      cancelAnimation(radius1);
      cancelAnimation(radius2);
      cancelAnimation(radius3);
      cancelAnimation(opacity1);
      cancelAnimation(opacity2);
      cancelAnimation(opacity3);
      cancelAnimation(buttonScale);

      // Reset values
      radius1.value = 30;
      radius2.value = 30;
      radius3.value = 30;
      opacity1.value = 0;
      opacity2.value = 0;
      opacity3.value = 0;
      buttonScale.value = 1;

      setR1(30);
      setR2(30);
      setR3(30);
      setO1(0);
      setO2(0);
      setO3(0);
      setScale(1);
    }

    return () => {
      clearInterval(interval);
    };
  }, [paused]);

  return (
    <View style={styles.wrapper}>
      <Canvas style={styles.canvas}>
        {/* First pulse circle */}
        <Circle
          cx={PULSE_SIZE / 2}
          cy={PULSE_SIZE / 2}
          r={r1}
          opacity={o1}
          color={theme.colors.primary}>
          <Paint
            style="stroke"
            strokeWidth={3}
            color={theme.colors.primary}
            strokeCap="round"
            strokeJoin="round"
          />
        </Circle>

        {/* Second pulse circle */}
        <Circle
          cx={PULSE_SIZE / 2}
          cy={PULSE_SIZE / 2}
          r={r2}
          opacity={o2}
          color={theme.colors.primary}>
          <Paint
            style="stroke"
            strokeWidth={3}
            color={theme.colors.primary}
            strokeCap="round"
            strokeJoin="round"
          />
        </Circle>

        {/* Third pulse circle */}
        <Circle
          cx={PULSE_SIZE / 2}
          cy={PULSE_SIZE / 2}
          r={r3}
          opacity={o3}
          color={theme.colors.primary}>
          <Paint
            style="stroke"
            strokeWidth={3}
            color={theme.colors.primary}
            strokeCap="round"
            strokeJoin="round"
          />
        </Circle>
      </Canvas>

      <Animated.View style={[styles.buttonContainer, {transform: [{scale}]}]}>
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

export default PulseButtonSkia;

const styles = StyleSheet.create({
  wrapper: {
    width: PULSE_SIZE - 50,
    height: PULSE_SIZE - 50,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  canvas: {
    position: 'absolute',
    width: PULSE_SIZE,
    height: PULSE_SIZE,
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
