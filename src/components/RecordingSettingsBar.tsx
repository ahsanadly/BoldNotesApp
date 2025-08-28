import * as Sentry from '@sentry/react-native';
import React, {useState} from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import ArrowUpdown from '../assets/Icons/up-down.png';
import transcriptionIcon from '../assets/Settings/transcription.png';
import {FONTS} from '../constants/fonts';
import {
  DEFAULT_RECORDING_TYPE,
  RECORDING_TYPES,
} from '../constants/recordingTypes';
import {getCurrentLanguageName} from '../lib/notes.counthelper';
import LanguageSelector from './LanguageSelector';
import RecordingTypeSelector from './RecordingTypeSelector';
import SettingItem from './SettingItem'; // Adjust path as needed

interface RecordingSettingsBarProps {
  currentLanguage: string;
  onLanguageChange: (language: string) => void;
  meetingDescription?: string;
  onMeetingDescriptionChange?: (description: string) => void;
  recordingType?: string;
  onRecordingTypeChange?: (typeId: string) => void;
}

const RecordingSettingsBar = ({
  currentLanguage,
  onLanguageChange,
  meetingDescription = '',
  onMeetingDescriptionChange,
  recordingType = DEFAULT_RECORDING_TYPE.id,
  onRecordingTypeChange,
}: RecordingSettingsBarProps) => {
  const [expanded, setExpanded] = useState(false);
  const [isNotesLanguageModalVisible, setIsNotesLanguageModalVisible] =
    useState(false);
  const [isRecordingTypeModalVisible, setIsRecordingTypeModalVisible] =
    useState(false);

  const handleNotesLanguageChange = (newLanguage: string) => {
    try {
      // Track notes language change
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Notes language changed',
        level: 'info',
        data: {
          oldLanguage: currentLanguage,
          newLanguage,
        },
      });

      onLanguageChange(newLanguage);
    } catch (error) {
      console.error('Error changing notes language:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'change-notes-language',
        },
        extra: {
          oldLanguage: currentLanguage,
          newLanguage,
        },
      });
    }
  };

  const handleRecordingTypeChange = (newType: string) => {
    try {
      // Track recording type change
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Recording type changed',
        level: 'info',
        data: {
          oldType: recordingType,
          newType,
        },
      });

      onRecordingTypeChange?.(newType);
    } catch (error) {
      console.error('Error changing recording type:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'change-recording-type',
        },
        extra: {
          oldType: recordingType,
          newType,
        },
      });
    }
  };

  const getCurrentTypeName = (typeId: string) => {
    const type = Object.values(RECORDING_TYPES).find(t => t.id === typeId);
    return type ? type.name : DEFAULT_RECORDING_TYPE.name;
  };

  if (!expanded) {
    // Collapsed bar
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}>
        <View style={styles.bar}>
          <Text style={styles.label}>Recording Settings</Text>
          <View style={styles.collapsedSettings}>
            <TouchableOpacity
              style={styles.languageContainer}
              onPress={() => setExpanded(true)}>
              <Text style={styles.language}>
                {getCurrentLanguageName(currentLanguage)}
              </Text>
              <Image source={ArrowUpdown} style={styles.arrowUpdown} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.typeContainer}
              onPress={() => setExpanded(true)}>
              <Text style={styles.typeText}>
                {getCurrentTypeName(recordingType)}
              </Text>
              <Image source={ArrowUpdown} style={styles.arrowUpdown} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Expanded settings
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.keyboardAvoidingView}>
      <View style={styles.bar}>
        <View style={styles.outerContainer}>
          <View style={styles.innerContainer}>
            <Text style={styles.label}>Recording Settings</Text>
            <TouchableOpacity
              style={{padding: 3}}
              onPress={() => {
                setExpanded(false);
                Keyboard.dismiss();
              }}>
              <MaterialIcon
                name="keyboard-arrow-down"
                size={28}
                color="#263556"
              />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.expandedContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <View style={styles.settingsItemContainer}>
              <SettingItem
                icon={transcriptionIcon}
                label="Transcription"
                value={getCurrentLanguageName(currentLanguage)}
                onPress={() => {
                  setIsNotesLanguageModalVisible(true);
                }}
              />
            </View>

            <View style={styles.settingsItemContainer}>
              <SettingItem
                icon={transcriptionIcon}
                label="Note Type"
                value={getCurrentTypeName(recordingType)}
                onPress={() => {
                  setIsRecordingTypeModalVisible(true);
                }}
              />
            </View>

            {/* Meeting Description Section */}
            <View style={styles.meetingDescriptionContainer}>
              <Text style={styles.meetingDescriptionTitle}>
                What is Bold Notes recording?
              </Text>
              <Text style={styles.meetingDescriptionSubtitle}>
                Providing additional context will help Bold Notes create higher
                quality, more accurate summaries.
              </Text>
              <TextInput
                style={styles.meetingDescriptionInput}
                placeholder="e.g., Weekly team standup, Client presentation, Interview..."
                placeholderTextColor="#9CA3AF"
                value={meetingDescription}
                onChangeText={onMeetingDescriptionChange}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                returnKeyType="done"
                blurOnSubmit={true}
              />
            </View>
          </ScrollView>
        </View>
        <LanguageSelector
          onSelectLanguage={handleNotesLanguageChange}
          currentLanguage={currentLanguage}
          isModalVisible={isNotesLanguageModalVisible}
          onCloseModal={() => setIsNotesLanguageModalVisible(false)}
          isAppLanguage={false}
        />
        <RecordingTypeSelector
          currentType={recordingType}
          onSelectType={handleRecordingTypeChange}
          isModalVisible={isRecordingTypeModalVisible}
          onCloseModal={() => setIsRecordingTypeModalVisible(false)}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    zIndex: 1000,
  },
  bar: {
    width: '100%',
    paddingBottom: 50,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#EBEAED',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    justifyContent: 'space-between',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  innerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  outerContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '##263556',
    fontWeight: '600',
  },
  settingsItemContainer: {
    borderWidth: 1,
    borderColor: '#EBEAED',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 15,
  },
  meetingDescriptionContainer: {
    borderWidth: 1,
    borderColor: '#EBEAED',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 15,
  },
  meetingDescriptionTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#263556',
    fontWeight: '600',
    marginBottom: 8,
  },
  meetingDescriptionSubtitle: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#6B7280',
    marginBottom: 12,
    lineHeight: 20,
  },
  meetingDescriptionInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#374151',
    backgroundColor: '#F9FAFB',
    minHeight: 80,
  },
  collapsedSettings: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  languageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEAED',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  language: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#051D2B',
    marginRight: 4,
  },
  typeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEAED',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  typeText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#051D2B',
    marginRight: 4,
  },
  expandedContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 54,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#EBEAED',
  },
  expandedContent: {
    width: '100%',
    marginTop: 20,
    maxHeight: 300, // Limit height to prevent overflow
  },
  collapseButton: {
    alignSelf: 'center',
    marginBottom: 10,
    padding: 4,
    transform: [{rotate: '180deg'}],
  },
  arrowUpdown: {
    width: 8,
    height: 12.33,
  },
  closeIcon: {
    tintColor: '#263556',
    transform: [{rotate: '270deg'}],
  },
});

export default RecordingSettingsBar;
