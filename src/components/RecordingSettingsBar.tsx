import React, {useState} from 'react';
import {View, Text, TouchableOpacity, StyleSheet, Switch} from 'react-native';
import SettingItem from './SettingItem'; // Adjust path as needed
import {useSelector, useDispatch} from 'react-redux';
import {RootState} from '../store';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import {setShowAppLogo, setNotesLanguage} from '../store/slices/settingsSlice';
import {FONTS} from '../constants/fonts';
import TranscriptionIcon from '../assets/Icons/Transcript.png';
import AppLogoIcon from '../assets/Icons/LogoOption.png';
import LanguageSelector from './LanguageSelector';
import * as Sentry from '@sentry/react-native';
import {getCurrentLanguageName} from '../screens/Settings';

const RecordingSettingsBar = () => {
  const [expanded, setExpanded] = useState(false);
  const {notesLanguage, showAppLogo} = useSelector(
    (state: RootState) => state.settings,
  );
  const [isNotesLanguageModalVisible, setIsNotesLanguageModalVisible] =
    useState(false);
  const dispatch = useDispatch();
  const handleNotesLanguageChange = (newLanguage: string) => {
    try {
      // Track notes language change
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Notes language changed',
        level: 'info',
        data: {
          oldLanguage: notesLanguage,
          newLanguage,
        },
      });

      dispatch(setNotesLanguage(newLanguage));
    } catch (error) {
      console.error('Error changing notes language:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'change-notes-language',
        },
        extra: {
          oldLanguage: notesLanguage,
          newLanguage,
        },
      });
    }
  };

  if (!expanded) {
    // Collapsed bar
    return (
      <TouchableOpacity
        style={styles.bar}
        onPress={() => setExpanded(true)}
        activeOpacity={0.8}>
        <Text style={styles.label}>Recording Settings</Text>
        <View style={styles.languageContainer}>
          <Text style={styles.language}>
            {getCurrentLanguageName(notesLanguage)}
          </Text>
          <MaterialIcons name="keyboard-arrow-down" size={24} color="#0A1A2A" />
        </View>
      </TouchableOpacity>
    );
  }

  // Expanded settings
  return (
    <View style={styles.expandedContainer}>
      <View style={styles.expandedContent}>
        <TouchableOpacity
          style={styles.collapseButton}
          onPress={() => setExpanded(false)}
          activeOpacity={0.7}>
          <MaterialIcons name="keyboard-arrow-up" size={24} color="#0A1A2A" />
        </TouchableOpacity>
        <SettingItem
          image={TranscriptionIcon}
          label="Transcription"
          value={getCurrentLanguageName(notesLanguage)}
          onPress={() => {
            setIsNotesLanguageModalVisible(true);
          }}
        />
        {/* <SettingItem
          image={AppLogoIcon}
          label="Show app logo while recording"
          rightContent={
            <Switch
              trackColor={{false: '#B7B7BA', true: '#64CDFF'}}
              value={showAppLogo}
              onValueChange={value => {
                dispatch(setShowAppLogo(value));
              }}
            />
          }
        /> */}
      </View>
      <LanguageSelector
        onSelectLanguage={handleNotesLanguageChange}
        currentLanguage={notesLanguage}
        isModalVisible={isNotesLanguageModalVisible}
        onCloseModal={() => setIsNotesLanguageModalVisible(false)}
        isAppLanguage={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 54,
    left: 16,
    right: 16,
    backgroundColor: '#F8F7FA',
    borderWidth: 1,
    borderColor: '#F2EFF1',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 15,
    justifyContent: 'space-between',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  label: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#051D2B',
  },
  languageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  language: {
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
  expandedContent: {
    paddingBottom: 8,
  },
  collapseButton: {
    alignSelf: 'center',
    marginBottom: 10,
    padding: 4,
    transform: [{rotate: '180deg'}],
  },
});

export default RecordingSettingsBar;
