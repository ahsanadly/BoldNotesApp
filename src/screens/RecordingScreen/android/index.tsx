import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Animated,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import {useDispatch} from 'react-redux';
import {updateTranscript} from '../../../store/slices/transcriptSlice';
import {addNote} from '../../../store/slices/notesSlice';
import {summarizeTextCohere} from '../../../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../../../constants/THEME';
import RNFS from 'react-native-fs';
import {useNavigation} from '@react-navigation/native';
import type {RootState} from '../../../store';
import {generateUUID} from '../../../utils/idGenerator';
import {TabSelector} from '../../../components/TabSelector';
import {TextInputComponent} from '../../../components/TextInput';
import {decode} from 'base64-arraybuffer';
import {useSelector} from 'react-redux';
import {checkAuthStatus, supabase} from '../../../lib/supabase';

interface RecordingScreeniOSProps {
  hideHeader?: boolean;
}

export default function RecordingScreeniOS({
  hideHeader = false,
}: RecordingScreeniOSProps) {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );

  console.log('🚀 ~ savedTranscript:', savedTranscript);

  const user = useSelector((state: RootState) => state.auth.user);
  const [recording, setRecording] = useState(false);
  const [animation] = useState(new Animated.Value(1));
  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState('voice');
  const [recordingDuration, setRecordingDuration] = useState(0);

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

  // TEMPORARY SHITT ((((((((((((()))))))))))))
  useEffect(() => {
    Voice.onSpeechResults = event => {
      const newText = event.value?.[0] || '';
      if (!savedTranscript?.includes(newText)) {
        const updatedTranscript = savedTranscript
          ? `${savedTranscript}\n${newText}`
          : newText;
        dispatch(updateTranscript(updatedTranscript));
      }
    };

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, [savedTranscript, dispatch]);
  // TEMPORARY SHITT ((((((((((((()))))))))))))

  const startSpeechToText = async () => {
    try {
      await Voice.destroy();
      await Voice.start('en-US'), console.log('Voice recognition started');
    } catch (e) {
      console.error('Error starting Voice:', e);
      if (recording) {
        console.log('Attempting to restart Voice recognition');
        setTimeout(startSpeechToText, 100);
      }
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

  const requestPermissions = async () => {
    try {
      const permissions = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];

      const granted = await PermissionsAndroid.requestMultiple(permissions);

      return Object.values(granted).every(
        permission => permission === PermissionsAndroid.RESULTS.GRANTED,
      );
    } catch (err) {
      console.warn(err);
      return false;
    }
  };

  const handleRecord = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      Alert.alert(
        'Permission Required',
        'Microphone permission is required for recording.',
      );
      return;
    }
    startSpeechToText();
    // if (!recording) {
    //   setRecording(true);
    //   setIsProcessing(false);
    //   const timestamp = new Date().getTime();
    //   const path = Platform.select({
    //     ios: `recording_${timestamp}.m4a`,
    //     android: `${RNFS.CachesDirectoryPath}/recording_${timestamp}.mp3`,
    //   });

    //   try {
    //     audioRecorderPlayer.addRecordBackListener(e => {
    //       setRecordingDuration(Math.floor(e.currentPosition / 1000));
    //     });
    //     await audioRecorderPlayer.startRecorder(path);
    //     await startSpeechToText();
    //   } catch (error) {
    //     console.error('Error starting recording:', error);
    //     Alert.alert('Error', 'Failed to start recording. Please try again.');
    //   }
    // } else {
    //   setRecording(false);

    //   if (!savedTranscript || savedTranscript.trim().length === 0) {
    //     Alert.alert(
    //       'No Speech Detected',
    //       'No speech was detected during the recording. Please try again.',
    //     );
    //     dispatch(updateTranscript(''));
    //     return;
    //   }

    //   setIsProcessing(true);

    //   try {
    //     audioRecorderPlayer.removeRecordBackListener();
    //     const result = await audioRecorderPlayer.stopRecorder();
    //     await stopSpeechToText();
    //     const audioData = await RNFS.readFile(result, 'base64');
    //     const fileName = `${user?.id}/${generateUUID()}.m4a`;

    //     try {
    //       const session = await checkAuthStatus();
    //       if (!session) {
    //         console.error('No valid session found');
    //         throw new Error('Authentication required');
    //       }
    //       const {error: storageError} = await supabase.storage
    //         .from('audio-recordings')
    //         .upload(fileName, decode(audioData), {
    //           contentType: 'audio/m4a',
    //           cacheControl: '3600',
    //           upsert: false,
    //         });

    //       if (storageError) {
    //         console.error('Storage error:', storageError);
    //         throw storageError;
    //       }
    //       const {data: publicURL} = supabase.storage
    //         .from('audio-recordings')
    //         .getPublicUrl(fileName);
    //       const summary = await summarizeTextCohere(savedTranscript);

    //       const {data: noteData, error: dbError} = await supabase
    //         .from('notes')
    //         .insert({
    //           user_id: session?.user.id,
    //           // title: savedTranscript.slice(0, 30) + '...',
    //           title: summary.heading,
    //           text: savedTranscript,
    //           summary: summary.markdown,
    //           audio_url: publicURL.publicUrl,
    //           duration: recordingDuration,
    //         })
    //         .select()
    //         .single();

    //       if (dbError) {
    //         console.error('Database error:', dbError); // Add detailed logging
    //         throw dbError;
    //       }

    //       dispatch(
    //         addNote({
    //           id: noteData.id,
    //           title: noteData.title,
    //           text: noteData.text,
    //           audio_url: publicURL.publicUrl,
    //           created_at: noteData.created_at,
    //           duration: noteData.duration,
    //           summary: noteData.summary,
    //         }),
    //       );

    //       dispatch(updateTranscript(''));
    //       if (hideHeader) {
    //         navigation.navigate('NoteView', {noteId: noteData.id});
    //       } else {
    //         navigation.replace('NoteView', {noteId: noteData.id});
    //       }
    //     } catch (error) {
    //       console.error('Upload error:', error);
    //       throw error;
    //     }
    //   } catch (error) {
    //     console.error('Full error:', error);
    //     setIsProcessing(false);
    //     Alert.alert('Error', 'Failed to save recording. Please try again.');
    //   }
    // }
  };

  const handleTextSubmit = async (text: string) => {
    setIsProcessing(true);
    try {
      const summary = await summarizeTextCohere(text);
      const newNoteId = generateUUID();
      dispatch(
        addNote({
          id: newNoteId,
          title: text.slice(0, 30) + '...',
          text: text,
          created_at: new Date().toISOString(),
          duration: 0,
          audio_url: '',
          summary: summary,
        }),
      );
      navigation.replace('NoteView', {noteId: newNoteId});
    } catch (error) {
      console.error('Error generating summary:', error);
      setIsProcessing(false);
      Alert.alert('Error', 'Failed to generate summary. Please try again.');
    }
  };

  const buttonBackgroundColor = recording ? '#ff4444' : theme.colors.primary;

  return (
    <View style={styles.container}>
      {!hideHeader && (
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            disabled={isProcessing}>
            <Icon name="arrow-left" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New Recording</Text>
        </View>
      )}

      {/* <TabSelector
        tabs={[
          {id: 'voice', label: 'Voice'},
          {id: 'text', label: 'Text'},
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      /> */}

      <View style={styles.contentContainer}>
        {isProcessing ? (
          <View style={styles.loaderOverlay}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loaderText}>
              Processing and generating summary...
            </Text>
          </View>
        ) : activeTab === 'voice' ? (
          <View style={styles.emptyStateContainer}>
            <TouchableOpacity
              onPress={handleRecord}
              style={styles.recordButton}
              disabled={isProcessing}>
              <Animated.View
                style={[
                  styles.recordButtonInner,
                  {
                    transform: [{scale: animation}],
                    backgroundColor: buttonBackgroundColor,
                  },
                ]}>
                <Icon
                  name={recording ? 'microphone' : 'microphone-outline'}
                  size={40}
                  color="white"
                />
              </Animated.View>
            </TouchableOpacity>
            <Text style={styles.emptyStateText}>
              {recording ? 'Recording...' : 'Tap to start recording'}
            </Text>
          </View>
        ) : (
          <TextInputComponent
            onSubmit={handleTextSubmit}
            isProcessing={isProcessing}
          />
        )}
      </View>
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
    paddingHorizontal: 20,
    // paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingTop: 60,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 16,
  },
  backButton: {
    padding: 8,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordButton: {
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
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyStateContainer: {
    alignItems: 'center',
  },
  emptyStateText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  loaderOverlay: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 16,
    fontSize: 16,
    color: theme.colors.primary,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});
