import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import SearchIcon from '../assets/Icons/Search.png';
import {FONTS} from '../constants/fonts';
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

  const renderNoResults = () => {
    if (filteredLanguages.length === 0 && searchQuery.trim() !== '') {
      return (
        <View style={styles.noResultsContainer}>
          <Text style={styles.noResultsText}>{t('no_languages_found')}</Text>
        </View>
      );
    }
    return null;
  };

  return (
    <Modal
      visible={isModalVisible}
      animationType="slide"
      transparent={true}
      onRequestClose={onCloseModal}>
      <KeyboardAvoidingView
        style={styles.modalContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={onCloseModal}>
          <TouchableOpacity
            style={styles.modalContent}
            activeOpacity={1}
            onPress={() => {}}>
            <View style={styles.swipeToCloseButton} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {title ? title : t('select_language')}
              </Text>
              <TouchableOpacity
                onPress={onCloseModal}
                style={styles.closeButton}>
                <Icon name="close" size={20} color="#263556" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchContainer}>
              <Image source={SearchIcon} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder={t('search_language')}
                value={searchQuery}
                onChangeText={setSearchQuery}
                clearButtonMode="while-editing"
                placeholderTextColor="#EAEAEA"
                returnKeyType="search"
                onSubmitEditing={() => Keyboard.dismiss()}
              />
            </View>

            <ScrollView
              style={styles.languageList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {filteredLanguages.map(language => renderLanguageItem(language))}
              {renderNoResults()}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
    maxHeight: '80%',
  },
  searchIcon: {
    width: 15,
    height: 15,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontWeight: '500',
    color: '#263556',
  },
  closeButton: {
    padding: 4,
  },
  searchContainer: {
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#EAEAEA',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    height: 40,
    fontSize: 16,
    flex: 1,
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
  swipeToCloseButton: {
    backgroundColor: '#051D2B',
    width: 73,
    height: 3,
    borderRadius: 1000,
    marginTop: 10,
    alignSelf: 'center',
  },
  noResultsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 16,
    color: '#666',
    fontFamily: FONTS.MANROPE.REGULAR,
  },
});

export default LanguageSelector;
