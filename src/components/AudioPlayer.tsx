import React, {useEffect, useRef, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Animated} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import CustomAlert from './CustomAlert';

interface AudioPlayerProps {
  audioUrl?: string;
  duration: number;
  currentPosition: number;
  isPlaying: boolean;
  audioRecorderPlayer: AudioRecorderPlayer;
  onPlayPause: () => void;
  onSeek?: (position: number) => void;
  messageAlert: string;
  messageAlertVisible: boolean;
  setMessageAlertVisible: (visible: boolean) => void;
}

const AudioPlayer = ({
  duration,
  currentPosition,
  isPlaying,
  onPlayPause,
  onSeek,
  messageAlert,
  messageAlertVisible,
  setMessageAlertVisible,
}: AudioPlayerProps) => {
  // Create fixed waveform heights using useRef to prevent regeneration on each render
  const waveformHeights = React.useRef(
    Array(25)
      .fill(0)
      .map(() => 10 + Math.random() * 20),
  ).current;

  // Animation value for progress
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Calculate progress percentage
  const progressPercentage = duration > 0 ? currentPosition / duration : 0;

  // Update animation when progress changes
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progressPercentage,
      duration: 300, // Smooth transition over 300ms
      useNativeDriver: false,
    }).start();
  }, [progressPercentage, progressAnim]);

  // Helper function to format duration
  const formatDuration = (seconds: number) => {
    // Convert to whole seconds
    const wholeSeconds = Math.floor(seconds);

    // Calculate minutes and remaining seconds
    const minutes = Math.floor(wholeSeconds / 60);
    const remainingSeconds = wholeSeconds % 60;

    // Format with leading zeros
    const formattedMinutes = String(minutes).padStart(2, '0');
    const formattedSeconds = String(remainingSeconds).padStart(2, '0');

    // Return in format "00:00"
    return `${formattedMinutes}:${formattedSeconds}`;
  };

  // Add state to track waveform width
  const [waveformWidth, setWaveformWidth] = useState(0);

  // Handle seeking when user taps on the waveform
  const handleSeek = (event: any) => {
    if (!onSeek || waveformWidth === 0) return;

    // Get the touch position from the native event
    const touchX = event.nativeEvent.locationX;

    // Calculate the tap position relative to the waveform width
    const seekPosition = touchX / waveformWidth;

    // Ensure the position is between 0 and 1
    const clampedPosition = Math.max(0, Math.min(1, seekPosition));

    // Calculate the new position in seconds
    const newPosition = clampedPosition * duration;

    // Call the onSeek callback with the new position
    onSeek(newPosition);
  };

  return (
    <View style={styles.audioPlayerWrapper}>
      <View style={styles.audioPlayerContainer}>
        <View style={styles.waveformContainer}>
          <Text style={styles.currentTimeText}>
            {formatDuration(currentPosition)}
          </Text>
          <TouchableOpacity
            style={styles.waveform}
            onPress={handleSeek}
            activeOpacity={0.7}
            onLayout={event => {
              // Store the width of the waveform container
              setWaveformWidth(event.nativeEvent.layout.width);
            }}>
            {waveformHeights.map((height, i) => {
              // Calculate bar position as a percentage of total bars
              const barPosition = i / (waveformHeights.length - 1);

              // Adjust the interpolation to ensure all bars fill up by the end
              const opacity = progressAnim.interpolate({
                inputRange: [Math.max(0, barPosition - 0.05), barPosition],
                outputRange: [0.3, 1],
                extrapolate: 'clamp',
              });

              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.waveformBar,
                    {
                      height,
                      opacity,
                    },
                  ]}
                />
              );
            })}
          </TouchableOpacity>
          <TouchableOpacity onPress={onPlayPause} style={styles.playButton}>
            <Icon
              name={isPlaying ? 'pause' : 'play'}
              size={24}
              color="#FEFEFE"
            />
          </TouchableOpacity>
        </View>
        <CustomAlert
          message={messageAlert}
          visible={messageAlertVisible}
          onClose={() => {
            setMessageAlertVisible(false);
          }}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  audioPlayerWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  audioPlayerContainer: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFF',
  },
  currentTimeText: {
    fontSize: 20,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    color: '#7E8180',
    width: 60,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 30,
  },
  waveform: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
  },
  waveformBar: {
    width: 2.5,
    backgroundColor: theme.colors.primary,
    borderRadius: 1.5,
    marginHorizontal: 2,
  },
  playButton: {
    backgroundColor: '#7E8180',
    width: 30,
    height: 30,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default AudioPlayer;
