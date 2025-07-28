import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useNavigation, useRoute, NavigationProp } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../store';
import { ProcessingNote, removeProcessingNote } from '../store/slices/notesSlice';
import { theme } from '../constants/THEME';
import { FONTS } from '../constants/fonts';
import ProcessingLoader from '../components/ProcessingLoader';
import LogoHeader from '../components/Header/LogoHeader';
import BackIcon from '../assets/Icons/Back.png';
import { useTranslation } from 'react-i18next';

interface ProcessingScreenRouteParams {
  processingNoteId: string;
}

type RootStackParamList = {
  Processing: { processingNoteId: string };
};

export default function ProcessingScreen() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const route = useRoute();
  const dispatch = useDispatch();
  const { t } = useTranslation();
  
  const { processingNoteId } = route.params as ProcessingScreenRouteParams;
  
  // Get the processing note from Redux
  const processingNotes = useSelector((state: RootState) => state.notes.processingNotes);
  const processingNote = processingNotes.find(note => note.id === processingNoteId);
  
  console.log('📊 ProcessingScreen - processingNoteId:', processingNoteId);
  console.log('📊 ProcessingScreen - processingNotes count:', processingNotes.length);
  console.log('📊 ProcessingScreen - found processingNote:', processingNote);
  
  const [progress, setProgress] = useState(processingNote?.progress || 0);
  const [steps, setSteps] = useState(processingNote?.steps || [
    { label: 'Processing Your Recording', completed: false, current: true },
    { label: 'Creating Transcript', completed: false, current: false },
    { label: 'Creating Summary', completed: false, current: false },
    { label: 'Saving Note', completed: false, current: false },
  ]);

  // Update progress and steps when processing note changes
  useEffect(() => {
    if (processingNote) {
      setProgress(processingNote.progress);
      setSteps(processingNote.steps);
    }
  }, [processingNote]);

  // Handle case when processing note is removed (completed or failed)
  useEffect(() => {
    if (!processingNote && processingNoteId) {
      console.log('📊 Processing note was removed, navigating back');
      // If the processing note was removed (completed or failed), go back
      setTimeout(() => {
        navigation.goBack();
      }, 1000); // Give user a moment to see the completion
    }
  }, [processingNote, processingNoteId, navigation]);

  const handleClose = () => {
    navigation.goBack();
  };

  const handleRemoveProcessingNote = () => {
    if (processingNoteId) {
      dispatch(removeProcessingNote(processingNoteId));
    }
    navigation.goBack();
  };

  // If no processing note found, show error
  if (!processingNote) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Processing Note Not Found</Text>
          <Text style={styles.errorMessage}>
            The processing note you're looking for is no longer available.
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRemoveProcessingNote}>
            <Text style={styles.retryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* <SafeAreaView />
      <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
        <Image source={BackIcon} style={styles.closeButtonIcon} />
      </TouchableOpacity> */}
      {/* <LogoHeader /> */}
      <ProcessingLoader
        progress={progress || 0}
        steps={steps}
        subMessage="Your recording is being processed in the background. You can close this screen and continue using the app."
        onClose={handleClose}
        showCloseButton={true}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  closeButton: {
    position: 'absolute',
    top: 60,
    left: 20,
    zIndex: 1000,
    padding: 10,
  },
  closeButtonIcon: {
    width: 24,
    height: 24,
    tintColor: theme.icon.dark,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorTitle: {
    fontSize: 24,
    fontFamily: FONTS.MANROPE.BOLD,
    color: theme.colors.primary,
    marginBottom: 16,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
  },
  retryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
}); 