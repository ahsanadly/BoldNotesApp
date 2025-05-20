import React, {useEffect, useRef, useMemo, memo} from 'react';
import {Animated, View, StyleSheet, Dimensions} from 'react-native';
import {theme} from '../constants/THEME';

const {width, height} = Dimensions.get('window');
const MAIN_CIRCLE_SIZE = width + 200; // Increased size by adding 100

// Memoize the styles outside the component
const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: -height * 0.4, // Moved higher (was 0.6)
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
    backgroundColor: 'hsla(0, 0.00%, 100.00%, 0.10)', // Semi-transparent background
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

// Create animation configs outside component to prevent recreation
const createAnimationConfig = (ripple, index) => {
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
};

const Ripple = memo(({isActive = true}) => {
  // Memoize ripple values creation
  const rippleValues = useMemo(
    () =>
      Array(3)
        .fill(0)
        .map(() => ({
          scale: new Animated.Value(0),
          opacity: new Animated.Value(1),
        })),
    [],
  );

  const animationsRef = useRef([]);

  useEffect(() => {
    // Stop any existing animations
    animationsRef.current.forEach(anim => anim?.stop());
    animationsRef.current = [];

    if (isActive) {
      // Create and start animations for each ripple
      const newAnimations = rippleValues.map((ripple, index) => {
        ripple.scale.setValue(0);
        ripple.opacity.setValue(1);
        return createAnimationConfig(ripple, index);
      });

      newAnimations.forEach(anim => anim.start());
      animationsRef.current = newAnimations;
    }

    return () => {
      animationsRef.current.forEach(anim => anim?.stop());
      animationsRef.current = [];
    };
  }, [isActive, rippleValues]);

  // Memoize the ripple views
  const rippleViews = useMemo(
    () =>
      rippleValues.map((ripple, idx) => (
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
      )),
    [rippleValues],
  );

  return (
    <View style={styles.container}>
      {rippleViews}
      <View style={styles.mainCircle} />
    </View>
  );
});

Ripple.displayName = 'Ripple';

export default Ripple;
