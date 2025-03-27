// App.tsx or HomeScreen.tsx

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
// import AudioRecorderPlayer from 'react-native-audio-recorder-player';

// const audioRecorderPlayer = new AudioRecorderPlayer();

export default function App() {
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');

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
        // On iOS, the permission request will be triggered automatically
        // when we call Voice.start() if permissions haven't been granted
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
});
