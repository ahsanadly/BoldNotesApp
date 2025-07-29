import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  Animated,
  TouchableOpacity,
  Image,
} from 'react-native';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import CircularProgress from 'react-native-circular-progress-indicator';
import LogoHeader from './Header/LogoHeader';
import BackIcon from '../assets/Icons/Back.png';
import {useTranslation} from 'react-i18next';
import CrossIcon from '../assets/Icons/Cross.png';

interface ProcessingLoaderProps {
  progress: number;
  message?: string;
  subMessage?: string;
  steps?: Array<{
    label: string;
    completed: boolean;
    current: boolean;
  }>;
  onClose?: () => void;
  showCloseButton?: boolean;
}

const ProcessingLoader: React.FC<ProcessingLoaderProps> = ({
  progress,
  subMessage = 'Long recordings may take a few minutes to summarize, you may close this screen while it processes.',
  steps = [
    {label: 'Processing Your Recording', completed: false, current: false},
    {label: 'Creating Transcript', completed: false, current: true},
    {label: 'Creating Summary', completed: false, current: false},
    {label: 'Saving Note', completed: false, current: false},
  ],
  onClose,
  showCloseButton = false,
}) => {
  const {t} = useTranslation();
  const roundedProgress = Math.floor(progress);

  console.log(
    '📊 ProcessingLoader received progress:',
    progress,
    'rounded:',
    roundedProgress,
  );

  // Find the current step index
  const currentStepIndex = steps.findIndex(step => step.current);

  // Animation for pulsing current step
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Reset the animation value
    pulseAnim.setValue(1);

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.5,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    // Stop animation on cleanup
    return () => {
      loop.stop();
    };
  }, [currentStepIndex, pulseAnim]); // <-- depend on currentStepIndex

  return (
    <View style={styles.container}>
      <SafeAreaView />
      <View style={styles.headerContainer}>
        <View />
        {showCloseButton && onClose && (
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Image source={CrossIcon} style={styles.closeButtonIcon} />
          </TouchableOpacity>
        )}
        <LogoHeader />
        <View />
      </View>
      <View style={styles.content}>
        <View style={styles.progressContainer}>
          <CircularProgress
            value={roundedProgress}
            radius={100}
            duration={300}
            maxValue={100}
            activeStrokeColor={theme.colors.primary}
            inActiveStrokeColor={'rgba(216, 216, 216, 0.27)'}
            inActiveStrokeWidth={30}
            activeStrokeWidth={28}
            progressValueColor={'transparent'}
            progressValueStyle={{opacity: 0}}
            onAnimationComplete={() => {
              console.log(
                '🎯 CircularProgress animation completed for value:',
                roundedProgress,
              );
            }}
          />
          <View style={styles.percentageOverlay}>
            <Text style={styles.percentageText}>{roundedProgress}%</Text>
          </View>
        </View>

        <View style={styles.stepsContainer}>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepRow}>
              {step.current ? (
                <Animated.View
                  style={[
                    styles.stepIndicator,
                    styles.stepCurrent,
                    {transform: [{scale: pulseAnim}]},
                  ]}
                />
              ) : (
                <View
                  style={[
                    styles.stepIndicator,
                    step.completed
                      ? styles.stepCompleted
                      : step.current
                      ? styles.stepCurrent
                      : styles.stepPending,
                  ]}>
                  {step.completed && <View style={styles.checkmark} />}
                </View>
              )}
              <Text
                style={[
                  styles.stepText,
                  step.current && styles.stepTextCurrent,
                  step.completed && styles.stepTextCompleted,
                ]}>
                {step.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.subMessage}>{subMessage}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEFEFE',
    alignItems: 'center',
    paddingTop: 80,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  closeButton: {
    position: 'absolute',
    left: 20,
    zIndex: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EBEAED',
  },
  closeButtonIcon: {
    width: 10,
    height: 10,
    tintColor: '#051D2B',
  },
  title: {
    fontFamily: FONTS.MANROPE.BOLD,
    fontSize: 25,
    color: '#fff',
    marginBottom: 50,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 150,
  },
  progressContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  percentageText: {
    fontFamily: FONTS.MANROPE.BOLD,
    fontSize: 40,
    color: theme.colors.primary,
  },
  stepsContainer: {
    marginTop: 40,
    alignSelf: 'flex-start',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  stepIndicator: {
    width: 10,
    height: 10,
    borderRadius: 10,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCompleted: {
    backgroundColor: '#64CDFF',
  },
  stepCurrent: {
    borderWidth: 2,
    borderColor: '#64CDFF',
    backgroundColor: 'transparent',
  },
  stepPending: {
    borderWidth: 2,
    borderColor: '#B7B7BA',
    backgroundColor: 'transparent',
  },
  checkmark: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: '#fff',
  },
  stepText: {
    color: 'rgba(5, 29, 43, 1)',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
  },
  stepTextCurrent: {
    color: 'rgba(5, 29, 43, 1)',
    fontFamily: FONTS.MANROPE.BOLD,
  },
  stepTextCompleted: {
    color: 'rgba(5, 43, 1)',
    fontFamily: FONTS.MANROPE.BOLD,
  },
  subMessage: {
    color: '#051D2B',
    fontSize: 12,
    fontFamily: FONTS.MANROPE.MEDIUM,
    textAlign: 'center',
    paddingHorizontal: 60,
    marginTop: 150,
  },
});

export default ProcessingLoader;
