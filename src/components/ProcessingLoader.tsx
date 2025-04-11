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
}

const ProcessingLoader: React.FC<ProcessingLoaderProps> = ({
  progress,
  message = 'Processing Your Recording',
  subMessage = 'you can leave the app open we will notify you when the analysis is done',
}) => {
  const roundedProgress = Math.floor(progress);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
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

        <View style={styles.messageContainer}>
          <View style={styles.outerDot}>
            <View style={styles.dot} />
          </View>
          <Text style={styles.message}>{message}</Text>
        </View>
      </View>

      {/* <Text style={styles.subMessage}>{subMessage}</Text> */}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#4CAF50', // Green background as shown in screenshot
    justifyContent: 'center',
    alignItems: 'center',
    // paddingVertical: 100,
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
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 40,
    gap: 5,
  },
  outerDot: {
    width: 12,
    height: 12,
    borderRadius: 10,
    backgroundColor: '#4CAF50',
    borderWidth: 1,
    borderColor: '#fff',
    padding: 1,
  },
  dot: {
    padding: 4,
    borderRadius: 12315,
    backgroundColor: '#fff',
    marginRight: 10,
  },
  message: {
    color: '#fff',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.BOLD,
  },
  subMessage: {
    color: '#fff',
    fontSize: 12,
    fontFamily: FONTS.MANROPE.MEDIUM,
    textAlign: 'center',
    paddingHorizontal: 60,
    marginTop: 100,
  },
});

export default ProcessingLoader;
