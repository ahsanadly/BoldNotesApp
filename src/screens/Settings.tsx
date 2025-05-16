import {useState} from 'react';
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
  KeyboardAvoidingView,
  Platform,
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
import {SUPPORTED_LANGUAGES} from '../constants/languages';
import {resetSubscription} from '../store/slices/subscriptionSlice';
import {useSubscription} from '../hooks/useSubscription';
import * as Sentry from '@sentry/react-native';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import Checkmark from '../assets/Icons/CheckSuccess.png';

const Settings = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const {user} = useSelector((state: RootState) => state.auth);
  const [isNameModalVisible, setIsNameModalVisible] = useState(false);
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
  const [successMessage, setSuccessMessage] = useState(
    'Your Name Changed Successfully',
  );

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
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
                'Logout Error',
                'There was an issue logging out. Please try again.',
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

      // Show success modal instead of Alert
      setSuccessMessage('Your Name Changed Successfully');
      setIsSuccessModalVisible(true);

      // Auto-hide after 2 seconds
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
      Alert.alert('Error', 'Failed to update name. Please try again.');
    } finally {
      setIsUpdatingName(false);
    }
  };

  const handleUpdateEmail = async () => {
    setIsUpdatingEmail(true);
    try {
      // Track email update attempt
      Sentry.addBreadcrumb({
        category: 'profile',
        message: 'Email update initiated',
        level: 'info',
        data: {
          oldEmail: email,
          newEmail,
        },
      });

      const {error} = await supabase.auth.updateUser({
        email: newEmail,
      });
      if (error) {
        throw error;
      }

      // Success case - explain the verification process
      dispatch(updateUser({email: newEmail}));
      setIsEmailModalVisible(false);

      // Update user email in Sentry
      Sentry.setUser({
        email: newEmail,
      });

      Alert.alert(
        'Verification Required',
        'A verification link has been sent to your new email address. Please check your inbox and click the link to complete the email change.',
      );
    } catch (error: any) {
      console.error('Error updating email:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'update-email',
        },
        extra: {
          oldEmail: email,
          newEmail,
        },
      });

      // Handle specific error cases
      if (error.message.includes('sending email')) {
        Alert.alert(
          'Email Delivery Issue',
          'We had trouble sending the verification email. Please try again later or contact support if the problem persists.',
        );
      } else {
        Alert.alert(
          'Error',
          error.message || 'Failed to update email. Please try again.',
        );
      }
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently lost.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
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
                'Success',
                'Your account has been deleted successfully.',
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
                'Error',
                'Failed to delete your account. Please try again or contact support.',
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
      Alert.alert('Error', 'Please enter your feedback before submitting.');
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
        Alert.alert(
          'Success',
          'Thank you for your feedback! On a real device, this would open your email app to send to support@boldnotes.ai',
          [
            {
              text: 'OK',
              onPress: () => {
                setFeedbackText('');
                setIsFeedbackModalVisible(false);
              },
            },
          ],
        );
        console.log('Feedback that would be sent:', feedbackText);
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

  const getCurrentLanguageName = (languageCode: string) => {
    return (
      Object.keys(SUPPORTED_LANGUAGES).find(
        key =>
          SUPPORTED_LANGUAGES[key as keyof typeof SUPPORTED_LANGUAGES] ===
          languageCode,
      ) || 'English (US)'
    );
  };

  return (
    <Screen>
      <Header
        title="Setting"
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
          {/* <Text style={styles.sectionTitle}>Usage</Text> */}
          <View style={styles.usageCard}>
            {!isSubscribed ? (
              <View style={styles.usageInfo}>
                <View style={styles.usageTextContainer}>
                  <Text style={styles.usageText}>
                    Usage: {totalNotes} of {isSubscribed ? 'Unlimited' : 3}{' '}
                    notes
                  </Text>
                  <Text style={styles.welcomeText}>Welcome to Bold Notes</Text>
                </View>
              </View>
            ) : (
              <View style={styles.usageInfo}>
                <Text style={styles.usageText}>Current Plan</Text>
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
                  Premium <Icon name="crown" size={16} color="#FFFFFF" />
                </Text>
              ) : (
                <>
                  <Text style={styles.freeButtonText}>Upgrade</Text>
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
            label="Name"
            value={name ?? '-'}
            // image={Person}
            onPress={() => setIsNameModalVisible(true)}
          />

          <SettingItem
            iconName="email-outline"
            label="Email"
            value={email}
            disabled={true}
            // onPress={() =>
            //   Alert.alert(
            //     'Accounts linked with Google or Apple cannot change their email!',
            //   )
            // }
          />
        </View>

        {/* Preference Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preference</Text>
          <SettingItem
            iconName="microphone-settings"
            label="Recorded Language"
            value={getCurrentLanguageName(language)}
            // image={Transcript}
            onPress={() => setIsLanguageModalVisible(true)}
          />
          <SettingItem
            iconName="translate"
            label="Output Language"
            value={getCurrentLanguageName(notesLanguage)}
            onPress={() => setIsNotesLanguageModalVisible(true)}
          />
        </View>

        {/* Others Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support</Text>
          <SettingItem
            iconName="help-circle-outline"
            label="Help"
            onPress={() => {
              Linking.openURL('mailto:support@boldnotes.ai');
            }}
          />

          <SettingItem
            iconName="message-reply-outline"
            label="Send us Feedback"
            onPress={() => setIsFeedbackModalVisible(true)}
          />

          <SettingItem
            iconName="file-document-outline"
            label="Terms of Service"
            onPress={() => {
              Linking.openURL('https://www.boldnotes.ai/terms');
            }}
          />

          <SettingItem
            iconName="shield-account-outline"
            label="Privacy Policy"
            onPress={() => {
              Linking.openURL('https://www.boldnotes.ai/privacy');
            }}
          />

          <Text style={styles.sectionTitle}>Account</Text>

          <SettingItem
            iconName="exit-to-app"
            label={isLoggingOut ? 'Signing out...' : 'Sign Out'}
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
            label="Delete Account"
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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoidView}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setIsNameModalVisible(false)}>
            <TouchableOpacity
              activeOpacity={1}
              style={[styles.modalContainer, styles.nameModalContainer]}
              onPress={e => e.stopPropagation()}>
              <View style={styles.modalBody}>
                <Text style={styles.modalTitle}>Your Name</Text>
                <Text style={styles.modalLabel}>Display Name</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="Enter your name"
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
                  <Text style={styles.saveChangesText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      {/* Email Edit Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={isEmailModalVisible}
        onRequestClose={() => setIsEmailModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoidView}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setIsEmailModalVisible(false)}>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.modalContainer}
              onPress={e => e.stopPropagation()}>
              <View style={styles.modalBody}>
                <Text style={styles.modalTitle}>Your Email</Text>
                <Text style={styles.modalLabel}>Email Address</Text>
                <TextInput
                  style={styles.modalInput}
                  value={newEmail}
                  onChangeText={setNewEmail}
                  placeholder="Enter your email"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.saveChangesButton,
                  isUpdatingEmail && styles.saveChangesButtonDisabled,
                ]}
                onPress={handleUpdateEmail}
                disabled={isUpdatingEmail}>
                {isUpdatingEmail ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveChangesText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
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
          style={styles.keyboardAvoidView}>
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setIsFeedbackModalVisible(false)}>
            <TouchableOpacity
              activeOpacity={1}
              style={[styles.modalContainer, styles.feedbackModalContainer]}
              onPress={e => e.stopPropagation()}>
              <View style={styles.modalBody}>
                <Text style={styles.modalTitle}>Send Feedback</Text>
                <Text style={styles.modalLabel}>
                  We'd love to hear your thoughts!
                </Text>
                <TextInput
                  style={styles.feedbackInput}
                  value={feedbackText}
                  onChangeText={setFeedbackText}
                  placeholder="Enter your feedback here..."
                  multiline={true}
                  numberOfLines={5}
                  textAlignVertical="top"
                />
              </View>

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
                  <Text style={styles.saveChangesText}>Submit Feedback</Text>
                )}
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      {/* Transcription Language Selector */}
      <LanguageSelector
        onSelectLanguage={handleLanguageChange}
        currentLanguage={language}
        isModalVisible={isLanguageModalVisible}
        onCloseModal={() => setIsLanguageModalVisible(false)}
      />

      {/* Notes Language Selector */}
      <LanguageSelector
        onSelectLanguage={handleNotesLanguageChange}
        currentLanguage={notesLanguage}
        isModalVisible={isNotesLanguageModalVisible}
        onCloseModal={() => setIsNotesLanguageModalVisible(false)}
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
                <Text style={styles.successModalText}>{successMessage}</Text>
              </View>
            </View>
          </View>
        </Modal>
      )}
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
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 30,
    paddingTop: 20,
    height: '40%',
    justifyContent: 'space-between',
  },
  nameModalContainer: {
    height: '50%', // Taller container for the name modal
    paddingBottom: Platform.OS === 'ios' ? 50 : 30,
  },
  feedbackModalContainer: {
    height: '60%',
    paddingBottom: Platform.OS === 'ios' ? 50 : 30,
  },
  modalBody: {
    paddingTop: 10,
  },
  modalTitle: {
    fontSize: 24,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#212636',
    marginBottom: 20,
    textAlign: 'center',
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
    // Shadow properties
    shadowColor: '#4CAF50',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8, // For Android
  },
  saveChangesButtonDisabled: {
    backgroundColor: '#A8D5AA', // Lighter green for disabled state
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
    padding: 50,
    alignItems: 'center',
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
  closeButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
  },
  successIconContainer: {
    marginVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    // Add animated dots around the circle
    shadowColor: '#4CAF50',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  successModalText: {
    fontSize: 24,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#757575',
    textAlign: 'center',
  },
});

export default Settings;
