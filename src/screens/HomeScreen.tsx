import React, {useState, useEffect} from 'react';
import {
  View,
  Button,
  Text,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  Animated,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {summarizeTextCohere} from '../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import {updateTranscript} from '../store/slices/transcriptSlice';
import {RootState} from '../store';

export default function App() {
  const dispatch = useDispatch();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );

  const [recording, setRecording] = useState(false);
  const [inputText, setInputText] = useState('');
  const [summary, setSummary] = useState('');
  const [animation] = useState(new Animated.Value(1));

  useEffect(() => {
    if (recording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(animation, {
            toValue: 1.3,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(animation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      Animated.timing(animation, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [recording, animation]);

  const handleSummarize = async () => {
    if (!savedTranscript) {
      return;
    }

    try {
      const result = await summarizeTextCohere(savedTranscript);
      setSummary(result);
      await AsyncStorage.setItem('last_summary', result);
    } catch (e) {
      console.error('Summarization failed:', e);
    }
  };

  const startSpeechToText = async () => {
    try {
      await Voice.start('en-US');
    } catch (e) {
      console.error('Error starting Voice:', e);
    }
  };

  const stopSpeechToText = async () => {
    try {
      await Voice.stop();
      await Voice.destroy();  // Destroy the instance when stopping
    } catch (e) {
      console.error('Error stopping Voice:', e);
    }
  };

  const handleRecord = async () => {
    await requestPermissions();
    if (!recording) {
      setRecording(true);
      Voice.onSpeechResults = event => {
        const newText = event.value?.[0] || '';
        if (!savedTranscript?.includes(newText)) {
          const updatedTranscript = savedTranscript
            ? `${savedTranscript}\n${newText}`
            : newText;
          dispatch(updateTranscript(updatedTranscript));
        }
      };
      startSpeechToText();
    } else {
      setRecording(false);
      stopSpeechToText();
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      );
    } else if (Platform.OS === 'ios') {
      try {
        await Voice.isAvailable();
      } catch (error) {
        console.error('Error checking voice availability:', error);
      }
    }
  };

  const handleTextSubmit = () => {
    if (!inputText.trim()) {
      return;
    }

    const updatedTranscript = savedTranscript
      ? `${savedTranscript}\n${inputText}`
      : inputText;
    dispatch(updateTranscript(updatedTranscript));
    setInputText(''); // Clear input after submission
  };

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.transcript}>{savedTranscript}</Text>
        <Button title="Summarize" onPress={handleSummarize} />
        <Text style={styles.summaryText}>{summary}</Text>
      </ScrollView>

      <View style={styles.bottomContainer}>
        <TouchableOpacity
          onPress={handleRecord}
          style={styles.recordButton}>
          <Animated.View
            style={[
              styles.recordButtonInner,
              {
                transform: [{scale: animation}],
                backgroundColor: recording ? '#ff4444' : '#007AFF',
              },
            ]}>
            <Icon
              name={recording ? 'microphone' : 'microphone-outline'}
              size={24}
              color="white"
            />
          </Animated.View>
        </TouchableOpacity>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type your text here..."
            multiline
          />
          <TouchableOpacity 
            style={styles.submitButton}
            onPress={handleTextSubmit}>
            <Icon name="send" size={24} color="#007AFF" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100, // Extra padding at bottom to prevent content from being hidden
  },
  transcript: {
    marginTop: 20,
    fontSize: 18,
    textAlign: 'center',
  },
  summaryText: {
    marginTop: 20,
    fontSize: 18,
    textAlign: 'center',
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 30 : 10, // Extra padding for iOS devices
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  recordButton: {
    marginRight: 10,
  },
  recordButtonInner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    padding: 10,
    marginRight: 10,
    maxHeight: 100,
  },
  submitButton: {
    padding: 8,
  },
});
