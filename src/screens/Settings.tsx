import {
  NavigationProp,
  ParamListBase,
  useNavigation,
} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import deleteIcon from '../assets/Settings/delete.png';
import emailIcon from '../assets/Settings/email.png';
import nameIcon from '../assets/Settings/name.png';
import signoutIcon from '../assets/Settings/signout.png';
import summaryIcon from '../assets/Settings/summary.png';
import transcriptionIcon from '../assets/Settings/transcription.png';
import CustomAlert from '../components/CustomAlert';
import Header from '../components/Header';
import LanguageSelector from '../components/LanguageSelector';
import Screen from '../components/Screen';
import SettingItem from '../components/SettingItem';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {languages} from '../lib/i18n';
import {getCurrentLanguageName} from '../lib/notes.counthelper';
import {unsetCustomerId} from '../lib/singular';
import {supabase} from '../lib/supabase';
import {RootState} from '../store';
import {logout, resetAuth, updateUser} from '../store/slices/authSlice';
import {resetNotes} from '../store/slices/notesSlice';
import {
  setAiDataConsent,
  setCustomVocabulary,
  setDefaultMeetingDescription,
  setGenerateShareUrls,
  setLanguage,
  setNotesLanguage,
} from '../store/slices/settingsSlice';
import {resetSubscription} from '../store/slices/subscriptionSlice';
import {resetTranscript} from '../store/slices/transcriptSlice';

import {usePostHog} from 'posthog-react-native';
import shareIcon from '../assets/Icons/Share.png';
import feedbackIcon from '../assets/Settings/feedback.png';
import helpIcon from '../assets/Settings/help.png';
import privacyIcon from '../assets/Settings/privacy.png';
import termsIcon from '../assets/Settings/term.png';

const Settings = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const [isNameModalVisible, setIsNameModalVisible] = useState(false);
  const {i18n, t} = useTranslation();
  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [newName, setNewName] = useState(name || '');
  const [isUpdatingName, setIsUpdatingName] = useState(false);
  const posthog = usePostHog();
  const {
    language,
    notesLanguage,
    generateShareUrls,
    customVocabulary,
    defaultMeetingDescription,
    aiDataConsent,
    aiDataConsentDate,
  } = useSelector((state: RootState) => state.settings);
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const [isNotesLanguageModalVisible, setIsNotesLanguageModalVisible] =
    useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSuccessModalVisible, setIsSuccessModalVisible] = useState(false);
  const [isAppLanguageModalVisible, setIsAppLanguageModalVisible] =
    useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [isDeleteAccountModalVisible, setIsDeleteAccountModalVisible] =
    useState(false);
  const [isCustomVocabularyModalVisible, setIsCustomVocabularyModalVisible] =
    useState(false);
  const [customVocabularyText, setCustomVocabularyText] = useState(
    customVocabulary || '',
  );
  const [isUpdatingCustomVocabulary, setIsUpdatingCustomVocabulary] =
    useState(false);
  const [
    isDefaultMeetingDescriptionModalVisible,
    setIsDefaultMeetingDescriptionModalVisible,
  ] = useState(false);
  const [defaultMeetingDescriptionText, setDefaultMeetingDescriptionText] =
    useState(defaultMeetingDescription || '');
  const [
    isUpdatingDefaultMeetingDescription,
    setIsUpdatingDefaultMeetingDescription,
  ] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      t('logout'),
      t('are_you_sure_you_want_to_logout'),
      [
        {
          text: t('cancel'),
          style: 'cancel',
        },
        {
          text: t('logout'),
          style: 'destructive',
          onPress: async () => {
            setIsLoggingOut(true);
            try {
              Sentry.addBreadcrumb({
                category: 'auth',
                message: 'Logout initiated',
                level: 'info',
              });
              Sentry.setUser(null);

              dispatch(resetAuth());
              // Clear all app state
              dispatch(logout());
              dispatch(resetNotes());
              dispatch(resetTranscript());
              dispatch(resetSubscription());

              // Sign out from Supabase
              await supabase.auth.signOut();
              await supabase.auth.setSession({
                access_token: '',
                refresh_token: '',
              });

              // Unset Singular customer ID
              await unsetCustomerId();

              console.log(
                '✅ Logout completed successfully - all tokens and data cleared',
              );
            } catch (error) {
              console.error('Error during logout process:', error);
              Sentry.captureException(error, {
                tags: {
                  component: 'settings',
                  action: 'logout',
                },
              });
              Alert.alert(
                t('logout_error'),
                t('there_was_an_issue_logging_out_please_try_again'),
              );
            } finally {
              setIsLoggingOut(false);
            }
          },
        },
      ],
      {cancelable: true},
    );
  };

  const handleUpdateName = async () => {
    setIsUpdatingName(true);
    try {
      // Track name update attempt
      Sentry.addBreadcrumb({
        category: 'profile',
        message: 'Name update initiated',
        level: 'info',
        data: {
          oldName: name,
          newName,
        },
      });

      const {error} = await supabase.auth.updateUser({
        data: {
          name: newName,
        },
      });
      if (error) {
        throw error;
      }

      dispatch(updateUser({name: newName}));
      setIsNameModalVisible(false);
      setSuccessMessage(t('name_changed_successfully'));
      setIsSuccessModalVisible(true);
      setTimeout(() => {
        setIsSuccessModalVisible(false);
      }, 3000);

      // Update user name in Sentry
      Sentry.setUser({
        username: newName,
      });
    } catch (error) {
      console.error('Error updating name:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'update-name',
        },
        extra: {
          oldName: name,
          newName,
        },
      });
      Alert.alert(t('error'), t('failed_to_update_name_please_try_again'));
    } finally {
      setIsUpdatingName(false);
    }
  };

  const handleUpdateCustomVocabulary = async () => {
    setIsUpdatingCustomVocabulary(true);
    try {
      // Track custom vocabulary update attempt
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Custom vocabulary update initiated',
        level: 'info',
        data: {
          oldVocabulary: customVocabulary,
          newVocabulary: customVocabularyText,
        },
      });

      dispatch(setCustomVocabulary(customVocabularyText));
      setIsCustomVocabularyModalVisible(false);
      setSuccessMessage(t('custom_vocabulary_updated_successfully'));
      posthog.capture('added_custom_vocabulary');
      setIsSuccessModalVisible(true);
      setTimeout(() => {
        setIsSuccessModalVisible(false);
      }, 3000);
    } catch (error) {
      console.error('Error updating custom vocabulary:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'update-custom-vocabulary',
        },
        extra: {
          oldVocabulary: customVocabulary,
          newVocabulary: customVocabularyText,
        },
      });
      Alert.alert(
        t('error'),
        t('failed_to_update_custom_vocabulary_please_try_again'),
      );
    } finally {
      setIsUpdatingCustomVocabulary(false);
    }
  };

  const handleUpdateDefaultMeetingDescription = async () => {
    setIsUpdatingDefaultMeetingDescription(true);
    try {
      // Track default meeting description update attempt
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Default meeting description update initiated',
        level: 'info',
        data: {
          oldDescription: defaultMeetingDescription,
          newDescription: defaultMeetingDescriptionText,
        },
      });

      dispatch(setDefaultMeetingDescription(defaultMeetingDescriptionText));
      setIsDefaultMeetingDescriptionModalVisible(false);
      setSuccessMessage(t('default_meeting_description_updated_successfully'));
      posthog.capture('default_meeting_description_updated');
      setIsSuccessModalVisible(true);
      setTimeout(() => {
        setIsSuccessModalVisible(false);
      }, 3000);
    } catch (error) {
      console.error('Error updating default meeting description:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'update-default-meeting-description',
        },
        extra: {
          oldDescription: defaultMeetingDescription,
          newDescription: defaultMeetingDescriptionText,
        },
      });
      Alert.alert(
        t('error'),
        t('failed_to_update_default_meeting_description_please_try_again'),
      );
    } finally {
      setIsUpdatingDefaultMeetingDescription(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      t('delete_account'),
      t('delete_account_description'),
      [
        {
          text: t('cancel'),
          style: 'cancel',
        },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              // Track account deletion attempt
              Sentry.addBreadcrumb({
                category: 'account',
                message: 'Account deletion initiated',
                level: 'info',
              });

              const response = await supabase.rpc('delete_user');
              if (response.status !== 204) {
                throw response.error;
              }

              // Sign out and clear local state
              await supabase.auth.signOut();

              // Clear user data from Sentry
              Sentry.setUser(null);

              // Unset Singular customer ID
              await unsetCustomerId();

              dispatch(logout());
              dispatch(resetNotes());
              dispatch(resetTranscript());

              Alert.alert(
                t('success'),
                t('your_account_has_been_deleted_successfully'),
              );
            } catch (error: any) {
              console.error('Error deleting account:', error);
              Alert.alert(
                t('error'),
                t(
                  'failed_to_delete_your_account_please_try_again_or_contact_support',
                ),
              );
            }
          },
        },
      ],
      {cancelable: true},
    );
  };

  const handleSendFeedback = async () => {
    if (!feedbackText.trim()) {
      Alert.alert(
        t('error'),
        t('please_enter_your_feedback_before_submitting'),
      );
      return;
    }

    setIsSendingFeedback(true);
    try {
      // Track feedback submission
      Sentry.addBreadcrumb({
        category: 'feedback',
        message: 'Feedback submission initiated',
        level: 'info',
        data: {
          feedbackLength: feedbackText.length,
        },
      });

      const url = `mailto:support@boldnotes.ai?subject=${encodeURIComponent(
        'Feedback',
      )}&body=${encodeURIComponent(feedbackText)}`;
      const canOpen = await Linking.canOpenURL(url);

      if (canOpen) {
        await Linking.openURL(url);
        setFeedbackText('');
        setIsFeedbackModalVisible(false);
      } else {
        // This will happen on simulator or devices without mail apps
        Alert.alert(t('success'), t('feedback_submitted_successfully'), [
          {
            text: 'OK',
            onPress: () => {
              setFeedbackText('');
              setIsFeedbackModalVisible(false);
            },
          },
        ]);
      }
    } catch (error) {
      console.error('Error sending feedback:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'send-feedback',
        },
        extra: {
          feedbackLength: feedbackText.length,
        },
      });
      Alert.alert(
        'Error',
        'Could not open email client. Please send your feedback directly to support@boldnotes.ai',
      );
    } finally {
      setIsSendingFeedback(false);
    }
  };

  const handleLanguageChange = (newLanguage: string) => {
    try {
      // Track language change
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Recording language changed',
        level: 'info',
        data: {
          oldLanguage: language,
          newLanguage,
        },
      });

      dispatch(setLanguage(newLanguage));
    } catch (error) {
      console.error('Error changing language:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'change-language',
        },
        extra: {
          oldLanguage: language,
          newLanguage,
        },
      });
    }
  };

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

  const getCurrentAppLanguageName = (code: string) => {
    const localLanguage = languages.find(lang => lang.code === code);
    return localLanguage ? localLanguage.nativeName : 'English';
  };

  const AppLanguageModal = () => {
    return (
      <Modal
        visible={isAppLanguageModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsAppLanguageModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('select_app_language')}</Text>
              <TouchableOpacity
                onPress={() => setIsAppLanguageModalVisible(false)}
                style={styles.closeButton}>
                <Icon name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.languageList}>
              {languages.map(language => (
                <TouchableOpacity
                  key={language.code}
                  style={[
                    styles.languageOption,
                    i18n.language === language.code && styles.selectedLanguage,
                  ]}
                  onPress={() => {
                    i18n.changeLanguage(language.code);
                    setIsAppLanguageModalVisible(false);
                  }}>
                  <Text style={styles.languageName}>{language.nativeName}</Text>
                  <Text style={styles.languageNameEnglish}>
                    ({language.name})
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <Screen>
      <Header
        title={t('settings')}
        titleStyle={styles.headerTitle}
        backIconStyle={styles.headerBackIcon}
        backButtonStyle={styles.headerBackButton}
        showBackButton
        onBackPress={() => navigation.goBack()}
      />

      <CustomAlert
        visible={isSuccessModalVisible}
        message={successMessage}
        onClose={() => setIsSuccessModalVisible(false)}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.profileSection}>
          <Text style={styles.sectionTitle}>{t('personal_info')}</Text>
          <View style={styles.settingsItemContainer}>
            <SettingItem
              iconName="account-outline"
              icon={nameIcon}
              label={t('name')}
              value={name ?? '-'}
              onPress={() => setIsNameModalVisible(true)}
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="email-outline"
              label={t('email')}
              icon={emailIcon}
              iconStyle={{width: 20, height: 18}}
              value={email}
              disabled={true}
            />
          </View>
        </View>

        {/* Preference Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('preferences')}</Text>
          <View style={styles.settingsItemContainer}>
            <SettingItem
              icon={transcriptionIcon}
              iconName="microphone-settings"
              label={t('recording_language')}
              value={getCurrentLanguageName(language)}
              onPress={() => setIsLanguageModalVisible(true)}
            />
            <View style={styles.divider} />
            <SettingItem
              iconName="note-outline"
              icon={summaryIcon}
              label={t('output_language')}
              value={getCurrentLanguageName(notesLanguage)}
              onPress={() => setIsNotesLanguageModalVisible(true)}
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="translate"
              icon={transcriptionIcon}
              label={t('app_language')}
              value={getCurrentAppLanguageName(i18n.language)}
              onPress={() => setIsAppLanguageModalVisible(true)}
            />
            <View style={[styles.divider, {marginBottom: -5}]} />

            <SettingItem
              label={t('generate_share_urls')}
              icon={shareIcon}
              rightContent={
                <Switch
                  onValueChange={value => {
                    dispatch(setGenerateShareUrls(value));
                  }}
                  style={{transform: [{scaleX: 0.7}, {scaleY: 0.7}]}}
                  value={generateShareUrls}
                />
              }
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="text-recognition"
              label={t('custom_vocabulary')}
              iconColor="#7E8180"
              value={
                customVocabulary
                  ? `${customVocabulary.split(',').length} terms`
                  : 'Not set'
              }
              onPress={() => {
                setCustomVocabularyText(customVocabulary || '');
                setIsCustomVocabularyModalVisible(true);
              }}
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="microphone-settings"
              label="Recording Info"
              iconColor="#7E8180"
              value={
                defaultMeetingDescription
                  ? defaultMeetingDescription.split(' ').slice(0, 2).join(' ') +
                    '...'
                  : 'Not set'
              }
              onPress={() => {
                setDefaultMeetingDescriptionText(
                  defaultMeetingDescription || '',
                );
                setIsDefaultMeetingDescriptionModalVisible(true);
              }}
            />
            {/* <View style={styles.divider} />

            <SettingItem
              label={t('show_app_logo')}
              icon={logoIcon}
              image={AppLogo}
              rightContent={
                <Switch
                  onValueChange={value => {
                    dispatch(setShowAppLogo(value));
                  }}
                  value={showAppLogo}
                />
              }
            /> */}
          </View>
        </View>

        {/* Others Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('data_and_ai')}</Text>
          <View style={styles.settingsItemContainer}>
            <SettingItem
              iconName="shield-lock-outline"
              label={t('ai_data_processing_consent')}
              description={t('ai_data_processing_consent_description')}
              rightContent={
                <Switch
                  value={aiDataConsent}
                  onValueChange={(value: boolean) => {
                    dispatch(setAiDataConsent(value));
                  }}
                  trackColor={{
                    false: '#E5E5EA',
                    true: theme.colors.primary,
                  }}
                  thumbColor="#FFFFFF"
                />
              }
            />
            {aiDataConsent && aiDataConsentDate && (
              <Text
                style={{
                  fontSize: 11,
                  color: theme.text.light,
                  paddingHorizontal: 16,
                  paddingBottom: 12,
                  fontFamily: FONTS.MANROPE.REGULAR,
                }}>
                {t('ai_consent_granted_on', {
                  date: new Date(aiDataConsentDate).toLocaleDateString(),
                })}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('support')}</Text>
          <View style={styles.settingsItemContainer}>
            <SettingItem
              icon={helpIcon}
              iconName="help-circle-outline"
              label={t('help')}
              onPress={() => {
                Linking.openURL('mailto:support@boldnotes.ai');
              }}
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="message-reply-outline"
              icon={feedbackIcon}
              label={t('send_us_feedback')}
              onPress={() => setIsFeedbackModalVisible(true)}
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="file-document-outline"
              icon={termsIcon}
              label={t('terms_of_service')}
              onPress={() => {
                Linking.openURL('https://www.boldnotes.ai/terms');
              }}
            />
            <View style={styles.divider} />

            <SettingItem
              iconName="shield-account-outline"
              icon={privacyIcon}
              label={t('privacy_policy')}
              onPress={() => {
                Linking.openURL('https://www.boldnotes.ai/privacy');
              }}
            />
          </View>

          <Text style={styles.sectionTitle}>{t('account')}</Text>
          <View style={styles.settingsItemContainer}>
            <SettingItem
              iconName="exit-to-app"
              label={isLoggingOut ? t('signing_out') : t('sign_out')}
              labelColor="#FF3B30"
              iconColor="#FF3B30"
              iconContainerStyle={styles.signOutIconContainer}
              disabled={isLoggingOut}
              icon={signoutIcon}
              rightContent={
                isLoggingOut ? (
                  <ActivityIndicator size="small" color="#FF3B30" />
                ) : null
              }
              onPress={handleLogout}
            />
          </View>
        </View>

        {/* Danger Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger</Text>
          <View style={styles.settingsItemContainer}>
            <SettingItem
              icon={deleteIcon}
              iconName="delete-outline"
              label={t('delete_account')}
              labelColor="#FF3B30"
              iconColor="#FF3B30"
              iconContainerStyle={styles.deleteAccountIconContainer}
              onPress={() => setIsDeleteAccountModalVisible(true)}
            />
          </View>
        </View>

        {/* Version Section */}
        <View style={styles.versionSection}>
          <Text style={styles.versionText}>
            Version {DeviceInfo.getVersion()} ({DeviceInfo.getBuildNumber()})
          </Text>
        </View>
      </ScrollView>

      {/* Name Edit Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isNameModalVisible}
        onRequestClose={() => setIsNameModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{flex: 1}}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.swipeToCloseButton} />
              </View>
              <View style={styles.modalHeaderContainer}>
                <View />
                <Text style={styles.modalTitle}>{t('your_name')}</Text>
                <TouchableOpacity
                  onPress={() => setIsNameModalVisible(false)}
                  style={styles.closeButton}>
                  <Icon name="close" size={24} color="#000" />
                </TouchableOpacity>
                <View />
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.modalLabel}>{t('display_name')}</Text>
                <View style={styles.modalInputContainer}>
                  <TextInput
                    style={styles.modalInput}
                    value={newName}
                    onChangeText={setNewName}
                    placeholder={t('enter_your_name')}
                    autoCapitalize="words"
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.saveChangesButton,
                    isUpdatingName && styles.saveChangesButtonDisabled,
                  ]}
                  onPress={handleUpdateName}
                  disabled={isUpdatingName}>
                  {isUpdatingName ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveChangesText}>
                      {t('save_changes')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Feedback Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isFeedbackModalVisible}
        onRequestClose={() => setIsFeedbackModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{flex: 1}}>
          <TouchableOpacity
            onPress={() => setIsFeedbackModalVisible(false)}
            style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.swipeToCloseButton} />
                <Text style={styles.modalTitle}>{t('send_us_feedback')}</Text>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.modalLabel}>
                  {t('we_d_love_to_hear_your_thoughts')}
                </Text>
                <TextInput
                  style={styles.feedbackInput}
                  value={feedbackText}
                  onChangeText={setFeedbackText}
                  placeholder={t('enter_your_feedback_here')}
                  multiline={true}
                  numberOfLines={5}
                  textAlignVertical="top"
                />
                <TouchableOpacity
                  style={[
                    styles.saveChangesButton,
                    isSendingFeedback && styles.saveChangesButtonDisabled,
                  ]}
                  onPress={handleSendFeedback}
                  disabled={isSendingFeedback}>
                  {isSendingFeedback ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveChangesText}>
                      {t('submit_feedback')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      <LanguageSelector
        onSelectLanguage={handleLanguageChange}
        currentLanguage={language}
        isModalVisible={isLanguageModalVisible}
        onCloseModal={() => setIsLanguageModalVisible(false)}
        isAppLanguage={false}
      />
      <LanguageSelector
        onSelectLanguage={handleNotesLanguageChange}
        currentLanguage={notesLanguage}
        isModalVisible={isNotesLanguageModalVisible}
        onCloseModal={() => setIsNotesLanguageModalVisible(false)}
        isAppLanguage={false}
      />
      <LanguageSelector
        onSelectLanguage={() => {}}
        currentLanguage={i18n.language}
        isModalVisible={isAppLanguageModalVisible}
        onCloseModal={() => setIsAppLanguageModalVisible(false)}
        isAppLanguage={true}
      />
      <AppLanguageModal />

      {/* Custom Vocabulary Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isCustomVocabularyModalVisible}
        onRequestClose={() => setIsCustomVocabularyModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{flex: 1}}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.swipeToCloseButton} />
              </View>
              <View style={styles.modalHeaderContainer}>
                <View />
                <Text style={styles.modalTitle}>{t('custom_vocabulary')}</Text>
                <TouchableOpacity
                  onPress={() => setIsCustomVocabularyModalVisible(false)}
                  style={styles.closeButton}>
                  <Icon name="close" size={24} color="#000" />
                </TouchableOpacity>
                <View />
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.modalLabel}>
                  {t(
                    'add_names_topics_specific_terms_or_acronyms_and_bold_notes_will_listen_for_them',
                  )}
                </Text>
                <View style={styles.modalInputContainer}>
                  <TextInput
                    style={styles.customVocabularyInput}
                    value={customVocabularyText}
                    onChangeText={setCustomVocabularyText}
                    placeholder={t('enter_custom_vocabulary_comma_separated')}
                    autoCapitalize="none"
                    multiline={true}
                    numberOfLines={4}
                    textAlignVertical="top"
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.saveChangesButton,
                    isUpdatingCustomVocabulary &&
                      styles.saveChangesButtonDisabled,
                  ]}
                  onPress={handleUpdateCustomVocabulary}
                  disabled={isUpdatingCustomVocabulary}>
                  {isUpdatingCustomVocabulary ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveChangesText}>
                      {t('save_changes')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Default Meeting Description Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isDefaultMeetingDescriptionModalVisible}
        onRequestClose={() =>
          setIsDefaultMeetingDescriptionModalVisible(false)
        }>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{flex: 1}}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.swipeToCloseButton} />
              </View>
              <View style={styles.modalHeaderContainer}>
                <View />
                <Text style={styles.modalTitle}>
                  {t('default_meeting_description')}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    setIsDefaultMeetingDescriptionModalVisible(false)
                  }
                  style={styles.closeButton}>
                  <Icon name="close" size={24} color="#000" />
                </TouchableOpacity>
                <View />
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.modalLabel}>
                  {t('default_meeting_description_description')}
                </Text>
                <View style={styles.modalInputContainer}>
                  <TextInput
                    style={styles.customVocabularyInput}
                    value={defaultMeetingDescriptionText}
                    onChangeText={setDefaultMeetingDescriptionText}
                    placeholder="e.g., Weekly team standup, Client presentation, Interview..."
                    autoCapitalize="sentences"
                    multiline={true}
                    numberOfLines={4}
                    textAlignVertical="top"
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.saveChangesButton,
                    isUpdatingDefaultMeetingDescription &&
                      styles.saveChangesButtonDisabled,
                  ]}
                  onPress={handleUpdateDefaultMeetingDescription}
                  disabled={isUpdatingDefaultMeetingDescription}>
                  {isUpdatingDefaultMeetingDescription ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.saveChangesText}>
                      {t('save_changes')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isDeleteAccountModalVisible}
        onRequestClose={() => setIsDeleteAccountModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{flex: 1}}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={styles.swipeToCloseButton} />
              </View>
              <View style={styles.modalHeaderContainer}>
                <View />
                <Text style={styles.modalTitle}>Delete Account</Text>
                <TouchableOpacity
                  onPress={() => setIsDeleteAccountModalVisible(false)}
                  style={styles.closeButton}>
                  <Icon name="close" size={24} color="#000" />
                </TouchableOpacity>
                <View />
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.deleteAccountSubtitle}>
                  Sorry to see you go.
                </Text>
                <Text style={styles.deleteAccountMessage}>
                  Just a quick reminder that closing your account means you will
                  lose access to all of your recordings. And you will
                  unfortunately have to take notes by hand again. 😞
                </Text>
                <TouchableOpacity
                  style={styles.deleteAccountButton}
                  onPress={() => {
                    setIsDeleteAccountModalVisible(false);
                    handleDeleteAccount();
                  }}>
                  <Text style={styles.deleteAccountButtonText}>
                    Yes, delete my account
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  headerTitle: {
    color: '#000',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 18,
  },
  modalInputIcon: {
    width: 20,
    height: 20,
  },
  modalHeaderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  swipeToCloseButton: {
    backgroundColor: '#051D2B',
    width: 73,
    height: 3,
    borderRadius: 1000,
    marginTop: 10,
    marginBottom: 20,
  },
  settingsItemContainer: {
    borderWidth: 1,
    borderColor: '#EBEAED',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  divider: {
    height: 1,
    backgroundColor: '#EBEAED',
  },
  keyboardAvoidView: {
    flex: 1,
  },
  headerBackIcon: {
    tintColor: theme.icon.dark,
  },
  headerBackButton: {
    borderWidth: 1,
    borderColor: '#EBEAED',
  },

  // New styles
  section: {
    marginHorizontal: 16,
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#263556',
    fontWeight: '700',
    marginBottom: 12,
    marginTop: 12,
  },
  usageCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderStyle: 'dashed',
  },
  usageInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  robotIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F0FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  robotIcon: {
    marginRight: 0,
  },
  usageTextContainer: {
    justifyContent: 'center',
  },
  usageText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
  welcomeText: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#757575',
  },
  freeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#212636',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    minWidth: 90,
    height: 32,
  },
  freeButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: FONTS.MANROPE.MEDIUM,
    marginRight: 4,
  },
  profileSection: {
    marginHorizontal: 16,
    marginTop: 10,
  },
  signOutIconContainer: {
    backgroundColor: '#FFEEEE',
  },
  deleteAccountIconContainer: {
    backgroundColor: '#FFEEEE',
  },
  // Updated Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    color: '#263556',
  },
  closeButton: {
    padding: 4,
    position: 'absolute',
    right: 20,
    zIndex: 200,
  },
  modalBody: {
    padding: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontWeight: '500',
    color: '#263556',
    marginBottom: 10,
    marginTop: 10,
  },
  modalInputContainer: {
    borderWidth: 2,
    borderColor: '#EAEAEA',
    borderRadius: 12,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  modalInput: {
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    width: '100%',
  },
  customVocabularyInput: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    width: '100%',
    minHeight: 150,
  },
  saveChangesButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 1000,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
    borderColor: 'rgba(0, 0, 0, 0.16)',
    borderWidth: 1,
  },
  saveChangesButtonDisabled: {
    backgroundColor: '#A8D5AA',
  },
  saveChangesText: {
    color: '#FFFFFF',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 16,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  feedbackInput: {
    height: 120,
    borderWidth: 1,
    borderColor: '#DCDFE4',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 20,
  },

  // Success Modal Styles
  successModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  successModalContainer: {
    width: '80%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'flex-end',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    position: 'relative',
  },
  successModalText: {
    fontSize: 24,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#757575',
    textAlign: 'center',
  },
  languageList: {
    maxHeight: 400,
  },
  languageOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  selectedLanguage: {
    backgroundColor: '#f0f0f0',
  },
  languageName: {
    fontSize: 16,
    color: '#000',
  },
  languageNameEnglish: {
    fontSize: 14,
    color: '#666',
  },
  versionSection: {
    marginHorizontal: 16,
    marginTop: 30,
    marginBottom: 20,
    alignItems: 'center',
  },
  versionText: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#999999',
    textAlign: 'center',
  },
  deleteAccountSubtitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#263556',
    textAlign: 'center',
    marginBottom: 16,
  },
  deleteAccountMessage: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#71717A',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  deleteAccountButton: {
    backgroundColor: '#FF3B30',
    borderRadius: 1000,
    paddingVertical: 15,
    alignItems: 'center',
    borderColor: 'rgba(0, 0, 0, 0.16)',
    borderWidth: 1,
  },
  deleteAccountButtonText: {
    color: '#FFFFFF',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 16,
  },
});

export default Settings;
