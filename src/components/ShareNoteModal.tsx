import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {useShareNote, ShareNoteOptions} from '../hooks/useShareNote';
import {useTranslation} from 'react-i18next';

type ShareNoteModalProps = {
  isVisible: boolean;
  onClose: () => void;
  options: ShareNoteOptions | null;
  isGeneratingPDF: boolean;
  isShareAudioLoading: boolean;
  isDownloadAudioLoading: boolean;
  onGeneratePDF: () => void;
  onShareAsText: () => void;
  onShareAudio: () => void;
  onDownloadAudio: () => void;
  onShareURL: () => void;
};

const ShareNoteModal: React.FC<ShareNoteModalProps> = ({
  isVisible,
  onClose,
  options,
  isGeneratingPDF,
  isShareAudioLoading,
  isDownloadAudioLoading,
  onGeneratePDF,
  onShareAsText,
  onShareAudio,
  onDownloadAudio,
  onShareURL,
}) => {
  const {t} = useTranslation();
  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={isVisible}
      onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={onClose}>
        <View style={styles.bottomSheetContainer}>
          <View style={styles.bottomSheet}>
            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>{t('share_note')}</Text>
              <TouchableOpacity onPress={onClose}>
                <Icon name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.bottomSheetContent}>
              <TouchableOpacity
                style={styles.shareOption}
                onPress={onGeneratePDF}>
                <View
                  style={[
                    styles.shareIconContainer,
                    {backgroundColor: '#E91E63'},
                  ]}>
                  {isGeneratingPDF ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Icon name="file-pdf-box" size={24} color="#fff" />
                  )}
                </View>
                <Text style={styles.shareOptionText}>
                  {isGeneratingPDF ? t('generating_pdf') : t('share_as_pdf')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.shareOption}
                onPress={onShareAsText}>
                <View
                  style={[
                    styles.shareIconContainer,
                    {backgroundColor: '#2196F3'},
                  ]}>
                  <Icon name="share-variant" size={24} color="#fff" />
                </View>
                <Text style={styles.shareOptionText}>{t('share_as_text')}</Text>
              </TouchableOpacity>

              {options?.audioUrl && (
                <>
                  <TouchableOpacity
                    style={styles.shareOption}
                    disabled={isShareAudioLoading}
                    onPress={onShareAudio}>
                    <View
                      style={[
                        styles.shareIconContainer,
                        {backgroundColor: '#FF9800'},
                      ]}>
                      {isShareAudioLoading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Icon name="share" size={24} color="#fff" />
                      )}
                    </View>
                    <Text style={styles.shareOptionText}>
                      {isShareAudioLoading
                        ? t('preparing_audio')
                        : t('share_as_audio')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.shareOption}
                    disabled={isDownloadAudioLoading}
                    onPress={onDownloadAudio}>
                    <View
                      style={[
                        styles.shareIconContainer,
                        {backgroundColor: theme.colors.primary},
                      ]}>
                      {isDownloadAudioLoading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Icon name="download" size={24} color="#fff" />
                      )}
                    </View>
                    <Text style={styles.shareOptionText}>
                      {isDownloadAudioLoading
                        ? t('downloading')
                        : t('download_audio')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
              <TouchableOpacity
                style={styles.shareOption}
                disabled={isDownloadAudioLoading}
                onPress={onShareURL}>
                <View
                  style={[
                    styles.shareIconContainer,
                    {backgroundColor: theme.colors.primary},
                  ]}>
                  {isDownloadAudioLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Icon name="share" size={24} color="#fff" />
                  )}
                </View>
                <Text style={styles.shareOptionText}>{t('share_url')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    width: '100%',
    alignItems: 'center',
  },
  bottomSheet: {
    width: '100%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -3,
    },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 5,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  bottomSheetTitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#212636',
  },
  bottomSheetContent: {
    padding: 20,
  },
  shareOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  shareIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  shareOptionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
});

export default ShareNoteModal;
