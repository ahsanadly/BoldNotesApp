import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {useTranslation} from 'react-i18next';

interface InterruptionAlertProps {
  visible: boolean;
  onResume: () => void;
  onDiscard: () => void;
  recordingDuration: string;
}

const InterruptionAlert: React.FC<InterruptionAlertProps> = ({
  visible,
  onResume,
  onDiscard,
  recordingDuration,
}) => {
  const {t} = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}>
      <View style={styles.overlay}>
        <View style={styles.alertContainer}>
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>🎙️</Text>
          </View>

          <Text style={styles.title}>{t('recording_interrupted')}</Text>

          <Text style={styles.message}>
            {t('recording_interrupted_message', {duration: recordingDuration})}
          </Text>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.discardButton]}
              onPress={onDiscard}
              activeOpacity={0.8}>
              <Text style={styles.discardButtonText}>
                {t('discard_recording')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.resumeButton]}
              onPress={onResume}
              activeOpacity={0.8}>
              <Text style={styles.resumeButtonText}>
                {t('resume_recording')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  alertContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  icon: {
    fontSize: 28,
  },
  title: {
    fontSize: 20,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#1A1A1A',
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '700',
  },
  message: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#666666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  resumeButton: {
    backgroundColor: theme.colors.primary,
  },
  discardButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#666666',
    fontWeight: '600',
  },
  resumeButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default InterruptionAlert;
