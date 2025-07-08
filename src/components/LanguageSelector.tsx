import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  TextInput,
  ScrollView,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {SUPPORTED_LANGUAGES} from '../constants/languages';
import {languages} from '../lib/i18n';

interface LanguageSelectorProps {
  onSelectLanguage: (language: string) => void;
  currentLanguage: string;
  isModalVisible: boolean;
  onCloseModal: () => void;
  isAppLanguage?: boolean;
  title?: string;
}

type AppLanguage = {
  code: string;
  name: string;
  nativeName: string;
};

const LanguageSelector = ({
  onSelectLanguage,
  currentLanguage,
  isModalVisible,
  onCloseModal,
  isAppLanguage = false,
  title,
}: LanguageSelectorProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const {t, i18n} = useTranslation();

  const filteredLanguages = isAppLanguage
    ? languages.filter(
        language =>
          language.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          language.nativeName.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : Object.keys(SUPPORTED_LANGUAGES).filter(language =>
        language.toLowerCase().includes(searchQuery.toLowerCase()),
      );

  const handleLanguageSelect = (language: string | AppLanguage) => {
    if (isAppLanguage) {
      const appLanguage = language as AppLanguage;
      i18n.changeLanguage(appLanguage.code);
      onSelectLanguage(appLanguage.code);
    } else {
      const langKey = language as string;
      onSelectLanguage(
        SUPPORTED_LANGUAGES[langKey as keyof typeof SUPPORTED_LANGUAGES],
      );
    }
    onCloseModal();
  };

  const renderLanguageItem = (language: string | AppLanguage) => {
    if (isAppLanguage) {
      const appLanguage = language as AppLanguage;
      return (
        <TouchableOpacity
          key={appLanguage.code}
          style={[
            styles.languageOption,
            i18n.language === appLanguage.code && styles.selectedLanguage,
          ]}
          onPress={() => handleLanguageSelect(appLanguage)}>
          <Text style={styles.languageName}>{appLanguage.nativeName}</Text>
          <Text style={styles.languageNameEnglish}>({appLanguage.name})</Text>
        </TouchableOpacity>
      );
    } else {
      const langKey = language as string;
      return (
        <TouchableOpacity
          key={langKey}
          style={[
            styles.languageOption,
            SUPPORTED_LANGUAGES[langKey as keyof typeof SUPPORTED_LANGUAGES] ===
              currentLanguage && styles.selectedLanguage,
          ]}
          onPress={() => handleLanguageSelect(langKey)}>
          <Text style={styles.languageName}>{langKey}</Text>
        </TouchableOpacity>
      );
    }
  };

  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={onCloseModal}>
      <View style={styles.modalContainer}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {title ? title : t('select_language')}
            </Text>
            <TouchableOpacity onPress={onCloseModal} style={styles.closeButton}>
              <Icon name="close" size={24} color="#000" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder={t('search_language')}
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>

          <ScrollView style={styles.languageList}>
            {filteredLanguages.map(language => renderLanguageItem(language))}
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
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  closeButton: {
    padding: 4,
  },
  searchContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchInput: {
    height: 40,
    borderWidth: 1,
    borderColor: '#DCDFE4',
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  languageList: {
    maxHeight: 400,
  },
  languageOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  selectedLanguage: {
    backgroundColor: '#f0f0f0',
  },
  languageName: {
    fontSize: 16,
    color: '#000',
  },
  languageNameEnglish: {
    fontSize: 14,
    color: '#666',
  },
});

export default LanguageSelector;
