import React, {useState} from 'react';
import Screen from '../components/Screen';
import Header from '../components/Header';
import SettingItem from '../components/SettingItem';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Alert,
  Linking,
  Modal,
  TextInput,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {
  useNavigation,
  NavigationProp,
  ParamListBase,
} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {supabase} from '../lib/supabase';
import {logout} from '../store/slices/authSlice';
import {resetNotes} from '../store/slices/notesSlice';
import {resetTranscript} from '../store/slices/transcriptSlice';
import {useDispatch, useSelector} from 'react-redux';
import {RootState} from '../store';
import {updateUser} from '../store/slices/authSlice';
import Superwall from '@superwall/react-native-superwall';
import LanguageSelector from '../components/LanguageSelector';
import {setLanguage, setNotesLanguage} from '../store/slices/settingsSlice';
import {useSubscription} from '../hooks/useSubscription';
import * as Sentry from '@sentry/react-native';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import Checkmark from '../assets/Icons/CheckSuccess.png';
import {languages} from '../lib/i18n';
import {useTranslation} from 'react-i18next';
import {resetSubscription} from '../store/slices/subscriptionSlice';
import {SUPPORTED_LANGUAGES} from '../constants/languages';

const Settings = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const {user} = useSelector((state: RootState) => state.auth);
  const [isNameModalVisible, setIsNameModalVisible] = useState(false);
  const {i18n, t} = useTranslation();
  const [isEmailModalVisible, setIsEmailModalVisible] = useState(false);
  const [isFeedbackModalVisible, setIsFeedbackModalVisible] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [newName, setNewName] = useState(name || '');
  const [newEmail, setNewEmail] = useState(email || '');
  const [isUpdatingName, setIsUpdatingName] = useState(false);
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const {language, notesLanguage} = useSelector(
    (state: RootState) => state.settings,
  );
  console.log(
    '🚀 ~ Settings ~ language, notesLanguage:',
    language,
    notesLanguage,
  );
  const {totalNotes} = useSelector((state: RootState) => state.notes);
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const [isNotesLanguageModalVisible, setIsNotesLanguageModalVisible] =
    useState(false);
  const [isUpgradeLoading, setIsUpgradeLoading] = useState(false);
  const {
    isSubscribed,
    loading: subscriptionLoading,
    refresh: refreshSubscription,
  } = useSubscription();
  const {trackEvent} = useMarketingServiceHooks();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSuccessModalVisible, setIsSuccessModalVisible] = useState(false);
  const [isAppLanguageModalVisible, setIsAppLanguageModalVisible] =
    useState(false);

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
              await supabase.auth.signOut();
              await supabase.auth.setSession({
                access_token: '',
                refresh_token: '',
              });
              Sentry.setUser(null);
              AppEventsLogger.setUserID(null);
              dispatch(logout());
              dispatch(resetNotes());
              dispatch(resetTranscript());
              dispatch(resetSubscription());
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

              dispatch(logout());
              dispatch(resetNotes());
              dispatch(resetTranscript());

              Alert.alert(
                t('success'),
                t('your_account_has_been_deleted_successfully'),
              );
            } catch (error: any) {
              console.error('Error deleting account:', error);
              Sentry.captureException(error, {
                tags: {
                  component: 'settings',
                  action: 'delete-account',
                },
              });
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
  const getCurrentLanguageName = (code: string) => {
    const languageName = Object.entries(SUPPORTED_LANGUAGES).find(
      ([_, langCode]) => langCode === code,
    )?.[0];
    return languageName || 'English (US)';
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Usage Section */}
        <View style={styles.section}>
          <View style={styles.usageCard}>
            {!isSubscribed ? (
              <View style={styles.usageInfo}>
                <View style={styles.usageTextContainer}>
                  <Text style={styles.usageText}>
                    {t('usage')}: {totalNotes} of{' '}
                    {isSubscribed ? t('unlimited') : 3} {t('notes')}
                  </Text>
                  <Text style={styles.welcomeText}>{t('welcome')}</Text>
                </View>
              </View>
            ) : (
              <View style={styles.usageInfo}>
                <Text style={styles.usageText}>{t('current_plan')}</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.freeButton}
              disabled={isUpgradeLoading || subscriptionLoading || isSubscribed}
              onPress={async () => {
                setIsUpgradeLoading(true);
                try {
                  await refreshSubscription();
                  if (!isSubscribed) {
                    trackEvent('subscription_viewed', {
                      user_id: user?.id,
                    });
                    await Superwall.shared.register({
                      placement: 'RecordNote',
                    });
                  }
                } catch (error) {
                  console.error('Error showing paywall:', error);
                } finally {
                  setIsUpgradeLoading(false);
                }
              }}>
              {isUpgradeLoading || subscriptionLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : isSubscribed ? (
                <Text style={styles.freeButtonText}>
                  {t('premium')} <Icon name="crown" size={16} color="#FFFFFF" />
                </Text>
              ) : (
                <>
                  <Text style={styles.freeButtonText}>{t('upgrade')}</Text>
                  <Icon name="chevron-right" size={16} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Profile Section */}
        <View style={styles.profileSection}>
          <SettingItem
            iconName="account-outline"
            label={t('name')}
            value={name ?? '-'}
            onPress={() => setIsNameModalVisible(true)}
          />

          <SettingItem
            iconName="email-outline"
            label={t('email')}
            value={email}
            disabled={true}
          />
        </View>

        {/* Preference Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('preferences')}</Text>
          <SettingItem
            iconName="microphone-settings"
            label={t('recording_language')}
            value={getCurrentLanguageName(language)}
            onPress={() => setIsLanguageModalVisible(true)}
          />
          <SettingItem
            iconName="note-outline"
            label={t('output_language')}
            value={getCurrentLanguageName(notesLanguage)}
            onPress={() => setIsNotesLanguageModalVisible(true)}
          />
          <SettingItem
            iconName="translate"
            label={t('app_language')}
            value={getCurrentAppLanguageName(i18n.language)}
            onPress={() => setIsAppLanguageModalVisible(true)}
          />
        </View>

        {/* Others Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('support')}</Text>
          <SettingItem
            iconName="help-circle-outline"
            label={t('help')}
            onPress={() => {
              Linking.openURL('mailto:support@boldnotes.ai');
            }}
          />

          <SettingItem
            iconName="message-reply-outline"
            label={t('send_us_feedback')}
            onPress={() => setIsFeedbackModalVisible(true)}
          />

          <SettingItem
            iconName="file-document-outline"
            label={t('terms_of_service')}
            onPress={() => {
              Linking.openURL('https://www.boldnotes.ai/terms');
            }}
          />

          <SettingItem
            iconName="shield-account-outline"
            label={t('privacy_policy')}
            onPress={() => {
              Linking.openURL('https://www.boldnotes.ai/privacy');
            }}
          />

          <Text style={styles.sectionTitle}>{t('account')}</Text>

          <SettingItem
            iconName="exit-to-app"
            label={isLoggingOut ? t('signing_out') : t('sign_out')}
            labelColor="#FF3B30"
            // image={Logout}
            iconColor="#FF3B30"
            iconContainerStyle={styles.signOutIconContainer}
            disabled={isLoggingOut}
            rightContent={
              isLoggingOut ? (
                <ActivityIndicator size="small" color="#FF3B30" />
              ) : null
            }
            onPress={handleLogout}
          />

          <SettingItem
            iconName="delete-outline"
            label={t('delete_account')}
            labelColor="#FF0000"
            iconColor="#FF0000"
            iconContainerStyle={styles.deleteAccountIconContainer}
            onPress={handleDeleteAccount}
          />
        </View>
      </ScrollView>

      {/* Name Edit Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isNameModalVisible}
        onRequestClose={() => setIsNameModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('your_name')}</Text>
              <TouchableOpacity
                onPress={() => setIsNameModalVisible(false)}
                style={styles.closeButton}>
                <Icon name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalLabel}>{t('display_name')}</Text>
              <TextInput
                style={styles.modalInput}
                value={newName}
                onChangeText={setNewName}
                placeholder={t('enter_your_name')}
                autoCapitalize="words"
              />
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
      </Modal>

      {/* Email Edit Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isEmailModalVisible}
        onRequestClose={() => setIsEmailModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('email')}</Text>
              <TouchableOpacity
                onPress={() => setIsEmailModalVisible(false)}
                style={styles.closeButton}>
                <Icon name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalLabel}>{t('email')}</Text>
              <TextInput
                style={styles.modalInput}
                value={newEmail}
                onChangeText={setNewEmail}
                placeholder={t('enter_your_email')}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[
                  styles.saveChangesButton,
                  isUpdatingEmail && styles.saveChangesButtonDisabled,
                ]}
                disabled={isUpdatingEmail}>
                {isUpdatingEmail ? (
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
      </Modal>

      {/* Feedback Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isFeedbackModalVisible}
        onRequestClose={() => setIsFeedbackModalVisible(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('send_us_feedback')}</Text>
              <TouchableOpacity
                onPress={() => setIsFeedbackModalVisible(false)}
                style={styles.closeButton}>
                <Icon name="close" size={24} color="#000" />
              </TouchableOpacity>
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
        </View>
      </Modal>

      {/* Recording Language Selector */}
      <LanguageSelector
        onSelectLanguage={handleLanguageChange}
        currentLanguage={language}
        isModalVisible={isLanguageModalVisible}
        onCloseModal={() => setIsLanguageModalVisible(false)}
        isAppLanguage={false}
      />

      {/* Notes Language Selector */}
      <LanguageSelector
        onSelectLanguage={handleNotesLanguageChange}
        currentLanguage={notesLanguage}
        isModalVisible={isNotesLanguageModalVisible}
        onCloseModal={() => setIsNotesLanguageModalVisible(false)}
        isAppLanguage={false}
      />

      {/* App Language Selector */}
      <LanguageSelector
        onSelectLanguage={() => {}}
        currentLanguage={i18n.language}
        isModalVisible={isAppLanguageModalVisible}
        onCloseModal={() => setIsAppLanguageModalVisible(false)}
        isAppLanguage={true}
      />

      {/* Success Modal */}
      {isSuccessModalVisible && (
        <Modal
          animationType="fade"
          transparent={true}
          visible={isSuccessModalVisible}
          onRequestClose={() => setIsSuccessModalVisible(false)}>
          <View style={styles.successModalOverlay}>
            <View style={styles.successModalContainer}>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setIsSuccessModalVisible(false)}>
                <Icon name="close" size={24} color="#000" />
              </TouchableOpacity>
              <View style={{alignItems: 'center', gap: 20}}>
                <Image source={Checkmark} style={{width: 138, height: 148}} />
                <Text style={styles.successModalText}>
                  {t('name_changed_successfully')}
                </Text>
              </View>
            </View>
          </View>
        </Modal>
      )}

      <AppLanguageModal />
    </Screen>
  );
};

const styles = StyleSheet.create({
  headerTitle: {
    color: '#212636',
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 18,
  },
  keyboardAvoidView: {
    flex: 1,
  },
  headerBackIcon: {
    tintColor: theme.icon.dark,
  },
  headerBackButton: {
    backgroundColor: theme.button.text,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },

  // New styles
  section: {
    marginHorizontal: 16,
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
    marginBottom: 12,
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
    marginTop: 24,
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  closeButton: {
    padding: 4,
  },
  modalBody: {
    padding: 16,
  },
  modalLabel: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#1C1C1C',
    marginBottom: 10,
  },
  modalInput: {
    height: 50,
    borderWidth: 1,
    borderColor: '#DCDFE4',
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 20,
  },
  saveChangesButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#4CAF50',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  saveChangesButtonDisabled: {
    backgroundColor: '#A8D5AA',
  },
  saveChangesText: {
    color: '#FFFFFF',
    fontFamily: FONTS.MANROPE.BOLD,
    fontSize: 16,
  },
  scrollContent: {
    paddingBottom: 40, // Extra padding at the bottom for better scrolling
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
});

export default Settings;
