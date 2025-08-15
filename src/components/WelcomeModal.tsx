import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Image,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';

interface WelcomeModalProps {
  isVisible: boolean;
  onClose: () => void;
  onSelectOption: (option: 'work' | 'school' | 'other') => void;
}

const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isVisible,
  onClose,
  onSelectOption,
}) => {
  const {t} = useTranslation();

  const handleOptionSelect = (option: 'work' | 'school' | 'other') => {
    onSelectOption(option);
    onClose();
  };

  const renderOption = (
    option: 'work' | 'school' | 'other',
    icon: string,
    label: string,
  ) => {
    return (
      <TouchableOpacity
        style={styles.optionContainer}
        onPress={() => handleOptionSelect(option)}>
        <View style={styles.optionContent}>
          <View style={styles.iconContainer}>
            <Icon name={icon} size={24} color={theme.colors.primary} />
          </View>
          <Text style={styles.optionText}>{label}</Text>
        </View>
        <Icon name="chevron-right" size={20} color="#71717A" />
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.swipeToCloseButton} />

          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleContainer}>
              <Text style={styles.modalTitle}>
                {t('welcome_to_bold_notes')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Icon name="close" size={20} color="#263556" />
            </TouchableOpacity>
          </View>

          <View style={styles.contentContainer}>
            <Text style={styles.questionText}>
              {t('what_do_you_plan_to_use_bold_notes_for')}
            </Text>

            <View style={styles.optionsContainer}>
              {renderOption('work', 'briefcase', t('work'))}
              {renderOption('school', 'school', t('school'))}
              {renderOption('other', 'dots-horizontal', t('other'))}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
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
    maxHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  modalHeaderTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.BOLD,
    fontWeight: '700',
    color: '#263556',
  },
  closeButton: {
    padding: 4,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  questionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  optionsContainer: {
    gap: 12,
  },
  optionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(52, 203, 118, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
  swipeToCloseButton: {
    backgroundColor: '#051D2B',
    width: 73,
    height: 3,
    borderRadius: 1000,
    marginTop: 15,
    alignSelf: 'center',
  },
});

export default WelcomeModal;
