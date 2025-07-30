import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {useTranslation} from 'react-i18next';

interface EditFolderModalProps {
  isVisible: boolean;
  onClose: () => void;
  onSave: (newName: string) => void;
  currentName: string;
}

const EditFolderModal: React.FC<EditFolderModalProps> = ({
  isVisible,
  onClose,
  onSave,
  currentName,
}) => {
  const [folderName, setFolderName] = useState(currentName);
  const {t} = useTranslation();

  useEffect(() => {
    setFolderName(currentName);
  }, [currentName]);

  const handleSave = () => {
    if (folderName.trim()) {
      onSave(folderName.trim());
      onClose();
    }
  };

  const handleCancel = () => {
    setFolderName(currentName);
    onClose();
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="slide"
      onRequestClose={handleCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('edit_collection')}</Text>
            <TouchableOpacity onPress={handleCancel}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>{t('enter_new_name')}</Text>
            <TextInput
              style={styles.input}
              value={folderName}
              onChangeText={setFolderName}
              placeholder={t('enter_new_name')}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={handleCancel}>
              <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.saveButton]}
              onPress={handleSave}>
              <Text style={styles.saveButtonText}>{t('save')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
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
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '85%',
    maxWidth: 400,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS?.INTER?.BOLD || 'System',
    color: '#263556',
  },
  closeButton: {
    fontSize: 24,
    color: '#7E8180',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    color: '#7E8180',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(0, 17, 2, 0.1)',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontFamily: FONTS?.INTER?.REGULAR || 'System',
    color: '#263556',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
  },
  saveButton: {
    backgroundColor: theme.colors.primary,
  },
  cancelButtonText: {
    color: '#7E8180',
    fontSize: 16,
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
});

export default EditFolderModal;
