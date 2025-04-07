import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useDispatch} from 'react-redux';
import {setOnboardingComplete} from '../store/slices/authSlice';

const {width} = Dimensions.get('window');

const onboardingSteps = [
  {
    title: '👋 Welcome to Bold Notes',
    description:
      'Your thoughts, captured perfectly. Transform voice into organized, actionable insights in seconds.',
  },
  {
    title: '🎙️ Record Your Thoughts',
    description:
      'Tap the mic to instantly record meetings, lectures, or your own ideas — hands-free and on the go.',
  },
  {
    title: '📝 Get Instant Transcripts',
    description:
      'Watch your audio turn into clean, structured paragraphs. No more messy notes or forgotten details.',
  },
  {
    title: '✨ Auto-Summarize in Seconds',
    description:
      'AI highlights the key points for you — decisions, action items, and important ideas. Ready to share or review anytime.',
  },
  {
    title: '📁 Organize Everything',
    description:
      'Save your recordings, transcripts, and summaries in custom folders so nothing gets lost again.',
  },
];

type Props = {
  navigation: NativeStackNavigationProp<any>;
};

const OnboardingScreen = ({navigation}: Props) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fadeAnim] = useState(new Animated.Value(1));
  const dispatch = useDispatch();

  const fadeOut = () => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  };

  const fadeIn = () => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  };

  const handleNext = () => {
    if (currentIndex === onboardingSteps.length - 1) {
      dispatch(setOnboardingComplete(true));
      navigation.navigate('Login');
      return;
    }

    fadeOut();
    setTimeout(() => {
      setCurrentIndex(currentIndex + 1);
      fadeIn();
    }, 200);
  };

  const handleBack = () => {
    if (currentIndex === 0) {
      return;
    }

    fadeOut();
    setTimeout(() => {
      setCurrentIndex(currentIndex - 1);
      fadeIn();
    }, 200);
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.content, {opacity: fadeAnim}]}>
        <Text style={styles.title}>{onboardingSteps[currentIndex].title}</Text>
        <Text style={styles.description}>
          {onboardingSteps[currentIndex].description}
        </Text>
      </Animated.View>

      <View style={styles.progressContainer}>
        {onboardingSteps.map((_, index) => (
          <View
            key={index}
            style={[
              styles.progressDot,
              index === currentIndex && styles.progressDotActive,
            ]}
          />
        ))}
      </View>

      <View
        style={[
          styles.buttonContainer,
          currentIndex === 0 ? styles.firstButton : {},
        ]}>
        {currentIndex > 0 ? (
          <TouchableOpacity style={styles.buttonBack} onPress={handleBack}>
            <Text style={styles.buttonTextBack}>Back</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity
          style={[styles.button, styles.primaryButton]}
          onPress={handleNext}>
          <Text style={styles.buttonText}>
            {currentIndex === onboardingSteps.length - 1
              ? 'Get Started'
              : 'Next'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    justifyContent: 'space-between',
    paddingVertical: 60,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#1a1a1a',
  },
  description: {
    fontSize: 18,
    textAlign: 'center',
    color: '#666',
    lineHeight: 24,
    maxWidth: width * 0.8,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ddd',
    marginHorizontal: 4,
  },
  progressDotActive: {
    backgroundColor: '#007AFF',
    width: 16,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    gap: 12,
  },
  button: {
    padding: 10,
    borderRadius: 12,
    minWidth: 120,
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  buttonBack: {
    padding: 10,
    borderRadius: 12,
    minWidth: 120,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#007AFF',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  buttonTextBack: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  primaryButtonText: {
    color: '#fff',
  },
  firstButton: {justifyContent: 'center'},
});

export default OnboardingScreen;
