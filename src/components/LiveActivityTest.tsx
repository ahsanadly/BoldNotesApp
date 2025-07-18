import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet, Platform} from 'react-native';
import NativeAudioSession from '../native/NativeAudioSession';

const LiveActivityTest = () => {
  const testStartLiveActivity = () => {
    if (Platform.OS === 'ios') {
      console.log('🧪 Testing Live Activity start...');
      NativeAudioSession.startLiveActivityTimer();
    }
  };

  const testUpdateLiveActivity = () => {
    if (Platform.OS === 'ios') {
      console.log('🧪 Testing Live Activity update...');
      NativeAudioSession.updateLiveActivityTimer('01:23.45', true);
    }
  };

  const testEndLiveActivity = () => {
    if (Platform.OS === 'ios') {
      console.log('🧪 Testing Live Activity end...');
      NativeAudioSession.endLiveActivityTimer();
    }
  };

  if (Platform.OS !== 'ios') {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Live Activity Test</Text>
      <TouchableOpacity style={styles.button} onPress={testStartLiveActivity}>
        <Text style={styles.buttonText}>Start Live Activity</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.button} onPress={testUpdateLiveActivity}>
        <Text style={styles.buttonText}>Update Timer (01:23.45)</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.button} onPress={testEndLiveActivity}>
        <Text style={styles.buttonText}>End Live Activity</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    margin: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    marginVertical: 5,
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontWeight: '600',
  },
});

export default LiveActivityTest;
