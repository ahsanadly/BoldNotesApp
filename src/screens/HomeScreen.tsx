import React, {useState} from 'react';
import {
  View,
  Button,
  Text,
  StyleSheet,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { summarizeTextCohere } from '../utils/summariseText';

export default function App() {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [summary, setSummary] = useState('');

  const handleSummarize = async () => {
    if (!transcript) return;

    try {
      const result = await summarizeTextCohere(transcript);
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
    } catch (e) {
      console.error('Error stopping Voice:', e);
    }
  };

  Voice.onSpeechResults = event => {
    setTranscript(event.value?.[0] || '');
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

  const handleRecord = async () => {
    await requestPermissions();

    if (!recording) {
      setRecording(true);
      startSpeechToText();
    } else {
      setRecording(false);
      stopSpeechToText();
    }
  };

  return (
    <View style={styles.container}>
      <Button
        title={recording ? 'Stop Recording' : 'Start Recording'}
        onPress={handleRecord}
      />
      <Text style={styles.transcript}>{transcript}</Text>
      <Button title="Summarize" onPress={handleSummarize} />
      <Text style={styles.summaryText}>{summary}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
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
});
