import React from 'react';
import {useTranslation} from 'react-i18next';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Modal from 'react-native-modal';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch} from 'react-redux';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {setAiDataConsent} from '../store/slices/settingsSlice';

interface AIDataConsentModalProps {
  isVisible: boolean;
  onConsent: () => void;
  onDecline: () => void;
}

const DataItem = ({icon, text}: {icon: string; text: string}) => (
  <View style={styles.dataItem}>
    <Icon name={icon} size={20} color={theme.text.light} style={styles.dataItemIcon} />
    <Text style={styles.dataItemText}>{text}</Text>
  </View>
);

const AIDataConsentModal = ({
  isVisible,
  onConsent,
  onDecline,
}: AIDataConsentModalProps) => {
  const {t} = useTranslation();
  const dispatch = useDispatch();

  const handleConsent = () => {
    dispatch(setAiDataConsent(true));
    onConsent();
  };

  return (
    <Modal
      isVisible={isVisible}
      backdropOpacity={0.5}
      style={styles.modal}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      useNativeDriverForBackdrop>
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}>
          <View style={styles.iconContainer}>
            <Icon name="shield-lock-outline" size={40} color={theme.colors.primary} />
          </View>

          <Text style={styles.title}>{t('ai_data_consent_title')}</Text>
          <Text style={styles.subtitle}>{t('ai_data_consent_subtitle')}</Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t('ai_data_consent_what_is_shared')}
            </Text>
            <DataItem icon="microphone-outline" text={t('ai_data_consent_audio')} />
            <DataItem icon="text-box-outline" text={t('ai_data_consent_transcript')} />
            <DataItem icon="chat-outline" text={t('ai_data_consent_chat')} />
            <DataItem icon="youtube" text={t('ai_data_consent_youtube')} />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t('ai_data_consent_not_shared')}
            </Text>
            <DataItem icon="shield-check-outline" text={t('ai_data_consent_no_email')} />
          </View>

          <TouchableOpacity
            style={styles.privacyLink}
            onPress={() => Linking.openURL('https://www.boldnotes.ai/privacy')}>
            <Icon name="open-in-new" size={16} color={theme.colors.primary} />
            <Text style={styles.privacyLinkText}>
              {t('ai_data_consent_privacy_link')}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.agreeButton} onPress={handleConsent}>
            <Text style={styles.agreeButtonText}>
              {t('ai_data_consent_agree')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.declineButton} onPress={onDecline}>
            <Text style={styles.declineButtonText}>
              {t('ai_data_consent_decline')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modal: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingBottom: 34,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 8,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontFamily: FONTS.MANROPE.BOLD,
    color: theme.text.primary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: theme.text.light,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: theme.text.primary,
    marginBottom: 12,
  },
  dataItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  dataItemIcon: {
    marginRight: 10,
    marginTop: 1,
  },
  dataItemText: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: theme.text.tertiary,
    lineHeight: 19,
  },
  privacyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 6,
  },
  privacyLinkText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: theme.colors.primary,
  },
  buttonContainer: {
    paddingHorizontal: 24,
    gap: 10,
  },
  agreeButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  agreeButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#FFFFFF',
  },
  declineButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  declineButtonText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: theme.text.light,
  },
});

export default AIDataConsentModal;
