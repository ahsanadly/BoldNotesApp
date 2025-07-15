import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Image,
} from 'react-native';
import SettingItem from './SettingItem'; // Adjust path as needed
import {useSelector, useDispatch} from 'react-redux';
import {RootState} from '../store';
import {setShowAppLogo, setNotesLanguage} from '../store/slices/settingsSlice';
import {FONTS} from '../constants/fonts';
import TranscriptionIcon from '../assets/Icons/Transcript.png';
import AppLogoIcon from '../assets/Icons/LogoOption.png';
import LanguageSelector from './LanguageSelector';
import * as Sentry from '@sentry/react-native';
import {getCurrentLanguageName} from '../lib/notes.counthelper';
import ArrowUpdown from '../assets/Icons/up-down.png';
import transcriptionIcon from '../assets/Settings/transcription.png';
import logoIcon from '../assets/Settings/logo.png';
import {theme} from '../constants/THEME';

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
      <View style={styles.bar}>
        <Text style={styles.label}>Recording Settings</Text>
        <TouchableOpacity
          style={styles.languageContainer}
          onPress={() => setExpanded(true)}>
          <Text style={styles.language}>
            {getCurrentLanguageName(notesLanguage)}
          </Text>
          <Image source={ArrowUpdown} style={styles.arrowUpdown} />
        </TouchableOpacity>
      </View>
    );
  }

  // Expanded settings
  return (
    <View style={styles.bar}>
      <View style={styles.outerContainer}>
        <View style={styles.innerContainer}>
          <Text style={styles.label}>Recording Settings</Text>
          <TouchableOpacity
            style={styles.languageContainer}
            onPress={() => setExpanded(false)}>
            <Text style={styles.language}>
              {getCurrentLanguageName(notesLanguage)}
            </Text>
            <Image source={ArrowUpdown} style={styles.arrowUpdown} />
          </TouchableOpacity>
        </View>

        <View style={styles.expandedContent}>
          {/* <TouchableOpacity
            style={styles.collapseButton}
            onPress={() => setExpanded(false)}
            activeOpacity={0.7}>
            <MaterialIcons name="keyboard-arrow-up" size={24} color="#0A1A2A" />
          </TouchableOpacity> */}
          <View style={styles.settingsItemContainer}>
            <View>
              <SettingItem
                icon={transcriptionIcon}
                label="Transcription"
                value={getCurrentLanguageName(notesLanguage)}
                onPress={() => {
                  setIsNotesLanguageModalVisible(true);
                }}
              />
              {/* <View style={styles.divider} />

              <SettingItem
                image={AppLogoIcon}
                label="Show app logo while recording"
                icon={logoIcon}
                rightContent={
                  <Switch
                    trackColor={{false: '#B7B7BA', true: theme.colors.primary}}
                    value={showAppLogo}
                    onValueChange={value => {
                      dispatch(setShowAppLogo(value));
                    }}
                  />
                }
              /> */}
            </View>
          </View>
        </View>
        <LanguageSelector
          onSelectLanguage={handleNotesLanguageChange}
          currentLanguage={notesLanguage}
          isModalVisible={isNotesLanguageModalVisible}
          onCloseModal={() => setIsNotesLanguageModalVisible(false)}
          isAppLanguage={false}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingBottom: 50,
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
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
    color: '#051D2B',
  },
  settingsItemContainer: {
    borderWidth: 1,
    borderColor: '#EBEAED',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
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
  expandedContent: {width: '100%', marginTop: 20},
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
});

export default RecordingSettingsBar;
