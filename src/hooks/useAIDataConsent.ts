import {useCallback, useState} from 'react';
import {Alert} from 'react-native';
import {useTranslation} from 'react-i18next';
import {useSelector} from 'react-redux';
import {RootState} from '../store';

export const useAIDataConsent = () => {
  const {t} = useTranslation();
  const aiDataConsent = useSelector(
    (state: RootState) => state.settings.aiDataConsent,
  );
  const [showConsentModal, setShowConsentModal] = useState(false);

  const requireConsent = useCallback(
    (onConsented: () => void): boolean => {
      if (aiDataConsent) {
        onConsented();
        return true;
      }
      setShowConsentModal(true);
      return false;
    },
    [aiDataConsent],
  );

  const handleConsent = useCallback(
    (onConsented?: () => void) => {
      setShowConsentModal(false);
      onConsented?.();
    },
    [],
  );

  const handleDecline = useCallback(() => {
    setShowConsentModal(false);
    Alert.alert(
      t('ai_data_consent_required_title'),
      t('ai_data_consent_required_message'),
    );
  }, [t]);

  return {
    aiDataConsent,
    showConsentModal,
    setShowConsentModal,
    requireConsent,
    handleConsent,
    handleDecline,
  };
};
