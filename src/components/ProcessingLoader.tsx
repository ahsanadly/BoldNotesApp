import React, {useEffect} from 'react';
import {View, Text, StyleSheet, Animated} from 'react-native';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import CircularProgress from 'react-native-circular-progress-indicator';
import {runOnJS} from 'react-native-reanimated';

interface ProcessingLoaderProps {
  progress: number;
  message?: string;
  subMessage?: string;
  steps?: Array<{
    label: string;
    completed: boolean;
    current: boolean;
  }>;
}

const ProcessingLoader: React.FC<ProcessingLoaderProps> = ({
  progress,
  subMessage = 'You can leave the app open, we will notify you when the analysis is done',
  steps = [
    {label: 'Processing Your Recording', completed: false, current: false},
    {label: 'Creating Transcript', completed: false, current: true},
    {label: 'Creating Summary', completed: false, current: false},
    {label: 'Saving Notes', completed: false, current: false},
  ],
}) => {
  const roundedProgress = Math.floor(progress);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Bold Notes - AI</Text>
        <View style={styles.progressContainer}>
          <CircularProgress
            value={roundedProgress}
            radius={100}
            duration={300}
            maxValue={100}
            activeStrokeColor={'#fff'}
            inActiveStrokeColor={'rgba(255, 255, 255, 0.2)'}
            inActiveStrokeWidth={30}
            activeStrokeWidth={28}
            progressValueColor={'transparent'}
            progressValueStyle={{opacity: 0}}
          />
          <View style={styles.percentageOverlay}>
            <Text style={styles.percentageText}>{roundedProgress}%</Text>
          </View>
        </View>

        <View style={styles.stepsContainer}>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepRow}>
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
              <Text
                style={[
                  styles.stepText,
                  step.current && styles.stepTextCurrent,
                ]}>
                {step.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* <Text style={styles.subMessage}>{subMessage}</Text> */}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.primary, // Green background as shown in screenshot
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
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
    color: '#fff',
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
    backgroundColor: '#fff',
  },
  stepCurrent: {
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: 'transparent',
  },
  stepPending: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    backgroundColor: 'transparent',
  },
  checkmark: {
    width: 6,
    height: 6,
    borderRadius: 5,
    backgroundColor: '#fff',
  },
  stepText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  stepTextCurrent: {
    color: '#fff',
    fontFamily: FONTS.MANROPE.BOLD,
  },
  subMessage: {
    color: '#fff',
    fontSize: 12,
    fontFamily: FONTS.MANROPE.MEDIUM,
    textAlign: 'center',
    paddingHorizontal: 60,
  },
});

export default ProcessingLoader;
