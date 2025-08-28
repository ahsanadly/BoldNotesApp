import React from 'react';
import {useTranslation} from 'react-i18next';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AudioIcon from '../assets/ShareIcons/Audio.png';
import DownloadIcon from '../assets/ShareIcons/Download.png';
import PDFIcon from '../assets/ShareIcons/PDF.png';
import ShareIcon from '../assets/ShareIcons/Share.png';
import TextIcon from '../assets/ShareIcons/Text.png';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {ShareNoteOptions} from '../hooks/useShareNote';

type ShareNoteModalProps = {
  isVisible: boolean;
  onClose: () => void;
  options: ShareNoteOptions | null;
  isGeneratingPDF: boolean;
  isShareAudioLoading: boolean;
  isDownloadAudioLoading: boolean;
  isShareTranscriptLoading: boolean;
  onGeneratePDF: () => void;
  onShareAsText: () => void;
  onShareAudio: () => void;
  onDownloadAudio: () => void;
  onShareTranscript: () => void;
  onShareURL: () => void;
};

const ShareNoteModal: React.FC<ShareNoteModalProps> = ({
  isVisible,
  onClose,
  options,
  isGeneratingPDF,
  isShareAudioLoading,
  isDownloadAudioLoading,
  isShareTranscriptLoading,
  onGeneratePDF,
  onShareAsText,
  onShareAudio,
  onDownloadAudio,
  onShareTranscript,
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
            <View style={styles.bottomSheetTop} />
            <View style={styles.bottomSheetHeader}>
              <Text style={styles.bottomSheetTitle}>{t('share_note')}</Text>
              <TouchableOpacity onPress={onClose}>
                <Icon name="close" size={20} color="#263556" />
              </TouchableOpacity>
            </View>

            <View style={styles.bottomSheetContent}>
              <TouchableOpacity
                style={styles.shareOption}
                onPress={onGeneratePDF}>
                <View style={[styles.shareIconContainer]}>
                  {isGeneratingPDF ? (
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                    />
                  ) : (
                    <Image source={PDFIcon} style={styles.shareIcon} />
                  )}
                </View>
                <Text style={styles.shareOptionText}>
                  {isGeneratingPDF ? t('generating_pdf') : t('share_as_pdf')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.shareOption}
                onPress={onShareAsText}>
                <View style={[styles.shareIconContainer]}>
                  <Image source={TextIcon} style={styles.shareIcon} />
                </View>
                <Text style={styles.shareOptionText}>{t('share_as_text')}</Text>
              </TouchableOpacity>

              {options?.transcript && options.transcript.length > 0 && (
                <TouchableOpacity
                  style={styles.shareOption}
                  onPress={onShareTranscript}
                  disabled={isShareTranscriptLoading}>
                  <View style={[styles.shareIconContainer]}>
                    {isShareTranscriptLoading ? (
                      <ActivityIndicator
                        size="small"
                        color={theme.colors.primary}
                      />
                    ) : (
                      <Image source={TextIcon} style={styles.shareIcon} />
                    )}
                  </View>
                  <Text style={styles.shareOptionText}>
                    {isShareTranscriptLoading
                      ? t('preparing_audio')
                      : t('share_transcript')}
                  </Text>
                </TouchableOpacity>
              )}

              {options?.audioUrl && (
                <>
                  <TouchableOpacity
                    style={styles.shareOption}
                    onPress={onShareAudio}
                    disabled={isShareAudioLoading}>
                    <View style={[styles.shareIconContainer]}>
                      {isShareAudioLoading ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.colors.primary}
                        />
                      ) : (
                        <Image source={AudioIcon} style={styles.shareIcon} />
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
                    onPress={onDownloadAudio}
                    disabled={isDownloadAudioLoading}>
                    <View style={[styles.shareIconContainer]}>
                      {isDownloadAudioLoading ? (
                        <ActivityIndicator
                          size="small"
                          color={theme.colors.primary}
                        />
                      ) : (
                        <Image source={DownloadIcon} style={styles.shareIcon} />
                      )}
                    </View>
                    <Text style={styles.shareOptionText}>
                      {isDownloadAudioLoading
                        ? t('downloading_audio')
                        : t('download_audio')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <TouchableOpacity
                style={styles.shareOption}
                disabled={isDownloadAudioLoading}
                onPress={onShareURL}>
                <View style={[styles.shareIconContainer]}>
                  <Image source={ShareIcon} style={styles.shareIcon} />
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
  shareIcon: {
    width: 30,
    height: 30,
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
  bottomSheetTop: {
    height: 3,
    width: 100,
    backgroundColor: '#0D2321',
    borderRadius: 100,
    alignSelf: 'center',
    marginTop: 15,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 25,
  },
  bottomSheetTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#263556',
    fontWeight: '600',
  },
  bottomSheetContent: {
    paddingHorizontal: 20,
  },
  shareOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EBEAED',
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 10,
  },
  shareIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 5,
  },
  shareOptionText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#263556',
    fontWeight: '600',
  },
});

export default ShareNoteModal;
