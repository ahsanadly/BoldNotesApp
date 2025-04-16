import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Modal,
  StyleSheet,
  TextInput,
} from 'react-native';
import {SUPPORTED_LANGUAGES} from '../constants/languages';

interface LanguageSelectorProps {
  onSelectLanguage: (language: string) => void;
  currentLanguage: string;
  isModalVisible: boolean;
  onCloseModal: () => void;
}

const LanguageSelector = ({
  onSelectLanguage,
  currentLanguage = 'en-US',
  isModalVisible,
  onCloseModal,
}: LanguageSelectorProps) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLanguages = Object.keys(SUPPORTED_LANGUAGES).filter(language =>
    language.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={onCloseModal}>
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Select Language</Text>

          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search languages..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>

          <FlatList
            data={filteredLanguages}
            keyExtractor={item => item}
            renderItem={({item}) => (
              <TouchableOpacity
                style={styles.languageItem}
                onPress={() => {
                  onSelectLanguage(
                    SUPPORTED_LANGUAGES[
                      item as keyof typeof SUPPORTED_LANGUAGES
                    ],
                  );
                  onCloseModal();
                }}>
                <Text
                  style={[
                    styles.languageText,
                    SUPPORTED_LANGUAGES[
                      item as keyof typeof SUPPORTED_LANGUAGES
                    ] === currentLanguage && styles.selectedLanguage,
                  ]}>
                  {item}
                </Text>
              </TouchableOpacity>
            )}
          />

          <TouchableOpacity style={styles.closeButton} onPress={onCloseModal}>
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    width: '80%',
    maxHeight: '70%',
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  languageItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  languageText: {
    fontSize: 16,
  },
  selectedLanguage: {
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  closeButton: {
    marginTop: 15,
    padding: 12,
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    alignItems: 'center',
  },
  closeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  searchContainer: {
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
  },
  searchInput: {
    height: 40,
    paddingHorizontal: 12,
    fontSize: 16,
  },
});

export default LanguageSelector;
