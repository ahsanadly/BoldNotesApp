import React, {useEffect, useRef} from 'react';
import {Animated, View, StyleSheet, Dimensions} from 'react-native';
import {theme} from '../constants/THEME';

const {width, height} = Dimensions.get('window');
const MAIN_CIRCLE_SIZE = width + 200; // Increased size by adding 100

const Ripple = ({isActive = true}) => {
  // Create animated values for each ripple
  const rippleValues = useRef(
    Array(3)
      .fill(0)
      .map(() => ({
        scale: new Animated.Value(0),
        opacity: new Animated.Value(1),
      })),
  ).current;

  // Store animation references
  const animationsRef = useRef([]);

  // Start or stop animations based on isActive
  useEffect(() => {
    // Stop any existing animations
    animationsRef.current.forEach(anim => anim && anim.stop());
    animationsRef.current = [];

    if (isActive) {
      // Create and start animations for each ripple
      const newAnimations = rippleValues.map((ripple, index) => {
        // Reset values
        ripple.scale.setValue(0);
        ripple.opacity.setValue(1);

        // Create animation sequence
        return Animated.loop(
          Animated.sequence([
            Animated.delay(index * 600),
            Animated.parallel([
              Animated.timing(ripple.scale, {
                toValue: 2.5,
                duration: 2500,
                useNativeDriver: true,
              }),
              Animated.timing(ripple.opacity, {
                toValue: 0,
                duration: 2500,
                useNativeDriver: true,
              }),
            ]),
            Animated.timing(ripple.scale, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(ripple.opacity, {
              toValue: 1,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
        );
      });

      // Start all animations
      newAnimations.forEach(anim => anim.start());
      animationsRef.current = newAnimations;
    } else {
    }

    // Cleanup on unmount or when isActive changes
    return () => {
      animationsRef.current.forEach(anim => anim && anim.stop());
      animationsRef.current = [];
    };
  }, [isActive]);

  return (
    <View style={styles.container}>
      {/* Ripples */}
      {rippleValues.map((ripple, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.ripple,
            {
              transform: [{scale: ripple.scale}],
              opacity: ripple.opacity,
            },
          ]}
        />
      ))}

      <View style={styles.mainCircle} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: -height * 0.45, // Moved higher (was 0.6)
    width: width + 300, // Increased container width
    height: height,
    alignItems: 'center',
  },
  mainCircle: {
    width: MAIN_CIRCLE_SIZE,
    height: MAIN_CIRCLE_SIZE,
    borderRadius: MAIN_CIRCLE_SIZE / 2,
    borderWidth: 3,
    borderColor: theme.colors.primary,
    backgroundColor: 'rgba(255, 255, 255, 0.1)', // Semi-transparent background
    position: 'absolute',
  },
  ripple: {
    position: 'absolute',
    width: MAIN_CIRCLE_SIZE,
    height: MAIN_CIRCLE_SIZE,
    borderRadius: MAIN_CIRCLE_SIZE / 2,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    backgroundColor: 'transparent',
  },
});

export default Ripple;
