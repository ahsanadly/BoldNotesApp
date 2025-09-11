import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {useEffect, useState} from 'react';
import {
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';

const {width: screenWidth} = Dimensions.get('window');

interface AnnouncementModalProps {
  isVisible: boolean;
  onClose: () => void;
  title: string;
  description: string;
  modalId?: string; // Unique identifier for this modal to track dismissal
}

const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  isVisible,
  onClose,
  title,
  description,
  modalId = 'default-announcement',
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);

  useEffect(() => {
    if (isVisible) {
      checkIfModalWasDismissed();
      // setIsModalVisible(true);
    }
  }, [isVisible, modalId]);

  const checkIfModalWasDismissed = async () => {
    try {
      const dismissedModals = await AsyncStorage.getItem(
        'dismissed_announcement_modals',
      );
      const dismissedList = dismissedModals ? JSON.parse(dismissedModals) : [];

      if (!dismissedList.includes(modalId)) {
        setIsModalVisible(true);
      }
    } catch (error) {
      console.error('Error checking dismissed modals:', error);
      // If there's an error, show the modal anyway
      setIsModalVisible(true);
    }
  };

  const handleClose = async () => {
    try {
      // Mark this modal as dismissed
      const dismissedModals = await AsyncStorage.getItem(
        'dismissed_announcement_modals',
      );
      const dismissedList = dismissedModals ? JSON.parse(dismissedModals) : [];

      if (!dismissedList.includes(modalId)) {
        dismissedList.push(modalId);
        await AsyncStorage.setItem(
          'dismissed_announcement_modals',
          JSON.stringify(dismissedList),
        );
      }
    } catch (error) {
      console.error('Error saving dismissed modal:', error);
    }

    setIsModalVisible(false);
    onClose();
  };

  if (!isModalVisible) {
    return null;
  }

  return (
    <Modal
      visible={isModalVisible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClose}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <Icon name="close" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          <Text style={styles.description}>{description}</Text>

          {/* <TouchableOpacity style={styles.gotItButton} onPress={handleClose}>
            <Text style={styles.gotItButtonText}>Got it!</Text>
          </TouchableOpacity> */}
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
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: screenWidth - 40,
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
    flex: 1,
    marginRight: 12,
    lineHeight: 24,
  },
  closeButton: {
    padding: 4,
  },
  description: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#4E4E4E',
    lineHeight: 20,
    marginBottom: 24,
  },
  gotItButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: 'center',
  },
  gotItButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#FFFFFF',
  },
});

export default AnnouncementModal;
