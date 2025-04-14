import React, {useEffect, useRef} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Animated} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';

interface AudioPlayerProps {
  audioUrl?: string;
  duration: number;
  currentPosition: number;
  isPlaying: boolean;
  audioRecorderPlayer: AudioRecorderPlayer;
  onPlayPause: () => void;
  onSeek?: (position: number) => void;
}

const AudioPlayer = ({
  duration,
  currentPosition,
  isPlaying,
  onPlayPause,
}: AudioPlayerProps) => {
  // Create fixed waveform heights using useRef to prevent regeneration on each render
  const waveformHeights = React.useRef(
    Array(20)
      .fill(0)
      .map(() => 4 + Math.random() * 16),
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

  return (
    <View style={styles.audioPlayerWrapper}>
      <View style={styles.audioPlayerContainer}>
        <View style={styles.waveformContainer}>
          <Text style={styles.currentTimeText}>
            {formatDuration(currentPosition)}
          </Text>
          <View style={styles.waveform}>
            {waveformHeights.map((height, i) => {
              const barPosition = i / 15;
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
          </View>
          <TouchableOpacity onPress={onPlayPause} style={styles.playButton}>
            <Icon
              name={isPlaying ? 'pause' : 'play'}
              size={24}
              color={theme.colors.primary}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  audioPlayerWrapper: {
    padding: 16,
    paddingBottom: 30,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  audioPlayerContainer: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 22,
  },
  currentTimeText: {
    fontSize: 20,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#FFFFFF90',
    width: 60,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  waveform: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
  },
  waveformBar: {
    width: 3,
    backgroundColor: '#fff',
    borderRadius: 1.5,
    marginHorizontal: 2,
  },
  playButton: {
    backgroundColor: 'rgb(255,255,255)',
    width: 35,
    height: 35,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default AudioPlayer;
