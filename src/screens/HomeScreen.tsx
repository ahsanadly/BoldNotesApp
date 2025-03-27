import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  Animated,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {summarizeTextCohere} from '../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import {updateTranscript} from '../store/slices/transcriptSlice';
import {RootState} from '../store';
import { theme } from '../constants/THEME';
import { logout } from '../store/slices/authSlice';

export default function App() {
  const dispatch = useDispatch();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );

  const [recording, setRecording] = useState(false);
  const [summary, setSummary] = useState('');
  const [animation] = useState(new Animated.Value(1));
  const [selectedText, setSelectedText] = useState('');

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

  const handleLogout = () => {
    dispatch(logout());
  };

  const handleSelectionChange = (event: any) => {
    const {selection} = event.nativeEvent;
    if (selection.start !== selection.end) {
      const selected = savedTranscript.slice(selection.start, selection.end);
      setSelectedText(selected);
    } else {
      setSelectedText('');
    }
  };

  const handleSummarize = async () => {
    const textToSummarize = selectedText || savedTranscript;
    if (!textToSummarize) {
      return;
    }

    if (textToSummarize.length < 250) {
      Alert.alert(
        'Not enough text',
        'Please select at least 250 characters to generate a summary.',
        [{text: 'OK'}],
      );
      return;
    }

    try {
      const result = await summarizeTextCohere(textToSummarize);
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
      await Voice.destroy();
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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bold Notes</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Icon name="logout" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}>
        <TextInput
          style={styles.editor}
          multiline
          value={savedTranscript}
          onChangeText={text => dispatch(updateTranscript(text))}
          onSelectionChange={handleSelectionChange}
          scrollEnabled={true}
          textAlignVertical="top"
          placeholder="Start typing or talking..."
        />

        {selectedText ? (
          <TouchableOpacity
            style={styles.summarizeButton}
            onPress={handleSummarize}>
            <Text style={styles.summarizeButtonText}>Summarize Selection</Text>
          </TouchableOpacity>
        ) : null}

        {summary ? (
          <View style={styles.summaryContainer}>
            <Text style={styles.summaryTitle}>Summary:</Text>
            <Text style={styles.summaryText}>{summary}</Text>
          </View>
        ) : null}
      </ScrollView>

      <TouchableOpacity onPress={handleRecord} style={styles.recordButton}>
        <Animated.View
          style={[
            styles.recordButtonInner,
            {
              transform: [{scale: animation}],
              backgroundColor: recording ? '#ff4444' : theme.colors.primary,
            },
          ]}>
          <Icon
            name={recording ? 'microphone' : 'microphone-outline'}
            size={32}
            color="white"
          />
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  logoutButton: {
    padding: 8,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  editor: {
    flex: 1,
    minHeight: 200,
    fontSize: 16,
    lineHeight: 24,
    padding: 15,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  summarizeButton: {
    backgroundColor: theme.colors.primary,
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  summarizeButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 10,
  },
  summaryText: {
    fontSize: 16,
    lineHeight: 24,
  },
  recordButton: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  recordButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
