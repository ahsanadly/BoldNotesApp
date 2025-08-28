import React from 'react';
import {
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcon from 'react-native-vector-icons/MaterialIcons';
import {FONTS} from '../constants/fonts';
import {RECORDING_TYPES} from '../constants/recordingTypes';
import {theme} from '../constants/THEME';

interface RecordingTypeSelectorProps {
  currentType: string;
  onSelectType: (typeId: string) => void;
  isModalVisible: boolean;
  onCloseModal: () => void;
}

const RecordingTypeSelector = ({
  currentType,
  onSelectType,
  isModalVisible,
  onCloseModal,
}: RecordingTypeSelectorProps) => {
  const getCurrentTypeName = (typeId: string) => {
    const type = Object.values(RECORDING_TYPES).find(t => t.id === typeId);
    return type ? type.name : RECORDING_TYPES.GENERAL.name;
  };

  const handleTypeSelect = (typeId: string) => {
    onSelectType(typeId);
    onCloseModal();
  };

  return (
    <Modal
      visible={isModalVisible}
      transparent={true}
      animationType="fade"
      onRequestClose={onCloseModal}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Recording Type</Text>
            <TouchableOpacity onPress={onCloseModal} style={styles.closeButton}>
              <MaterialIcon name="close" size={24} color="#263556" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.typeList}
            showsVerticalScrollIndicator={false}>
            {Object.values(RECORDING_TYPES).map(type => (
              <TouchableOpacity
                key={type.id}
                style={[
                  styles.typeItem,
                  currentType === type.id && styles.selectedTypeItem,
                ]}
                onPress={() => handleTypeSelect(type.id)}>
                <View style={styles.typeContent}>
                  <Text style={styles.typeIcon}>{type.icon}</Text>
                  <View style={styles.typeTextContainer}>
                    <Text
                      style={[
                        styles.typeName,
                        currentType === type.id && styles.selectedTypeName,
                      ]}>
                      {type.name}
                    </Text>
                    <Text
                      style={[
                        styles.typeDescription,
                        currentType === type.id &&
                          styles.selectedTypeDescription,
                      ]}>
                      {type.description}
                    </Text>
                  </View>
                </View>
                {currentType === type.id && (
                  <MaterialIcon
                    name="check-circle"
                    size={24}
                    color={theme.colors.primary}
                  />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: Dimensions.get('window').width - 40,
    maxHeight: Dimensions.get('window').height * 0.7,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 4,
    },
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EBEAED',
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#263556',
    fontWeight: '700',
  },
  closeButton: {
    padding: 4,
  },
  typeList: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: 40, // Add extra bottom padding for better UX
  },
  typeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  selectedTypeItem: {
    backgroundColor: '#F0F9FF',
    borderColor: theme.colors.primary,
  },
  typeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  typeIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  typeTextContainer: {
    flex: 1,
  },
  typeName: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#263556',
    fontWeight: '600',
    marginBottom: 4,
  },
  selectedTypeName: {
    color: theme.colors.primary,
  },
  typeDescription: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#6B7280',
    lineHeight: 20,
  },
  selectedTypeDescription: {
    color: '#374151',
  },
});

export default RecordingTypeSelector;
