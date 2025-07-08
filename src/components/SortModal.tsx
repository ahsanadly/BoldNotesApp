import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  Image,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {FONTS} from '../constants/fonts';
import SortIcon from '../assets/Icons/SortHeading.png';
import CheckIcon from '../assets/Icons/Check.png';

interface SortOption {
  label: string;
  value: string;
}

interface SortModalProps {
  isModalVisible: boolean;
  onCloseModal: () => void;
  currentSortOption: string;
  onSelectSortOption: (option: string) => void;
  sortOptions: SortOption[];
  title?: string;
}

const SortModal = ({
  isModalVisible,
  onCloseModal,
  currentSortOption,
  onSelectSortOption,
  sortOptions,
  title,
}: SortModalProps) => {
  const {t} = useTranslation();

  const handleSortOptionSelect = (option: SortOption) => {
    onSelectSortOption(option.value);
    onCloseModal();
  };

  const renderSortOption = (option: SortOption) => {
    const isSelected = currentSortOption === option.value;

    return (
      <TouchableOpacity
        key={option.value}
        style={[styles.sortOption, isSelected && styles.selectedSortOption]}
        onPress={() => handleSortOptionSelect(option)}>
        <Text
          style={[
            styles.sortOptionText,
            isSelected && styles.selectedSortOptionText,
          ]}>
          {option.label}
        </Text>
        {isSelected && <Image source={CheckIcon} style={styles.checkIcon} />}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={onCloseModal}>
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.swipeToCloseButton} />
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderTitleContainer}>
              <Image source={SortIcon} style={styles.sortIcon} />
              <Text style={styles.modalTitle}>
                {title ? title : t('sort_by')}
              </Text>
            </View>
            <TouchableOpacity onPress={onCloseModal} style={styles.closeButton}>
              <Icon name="close" size={20} color="#263556" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.sortOptionsList}>
            {sortOptions.map(option => renderSortOption(option))}
          </ScrollView>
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
    maxHeight: '80%',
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
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    color: '#263556',
  },
  closeButton: {
    padding: 4,
  },
  sortOptionsList: {
    maxHeight: 400,
    marginBottom: 30,
  },
  sortOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EBEAED',
  },
  selectedSortOption: {
    backgroundColor: '#f0f0f0',
  },
  sortOptionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#212636',
  },
  selectedSortOptionText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#263556',
  },
  swipeToCloseButton: {
    backgroundColor: '#051D2B',
    width: 73,
    height: 3,
    borderRadius: 1000,
    marginTop: 15,
    alignSelf: 'center',
  },
  sortIcon: {
    width: 27,
    height: 20,
  },
  checkIcon: {
    width: 20,
    height: 20,
  },
});

export default SortModal;
