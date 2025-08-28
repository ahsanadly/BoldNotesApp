import {usePostHog} from 'posthog-react-native';
import {useState} from 'react';
import {Alert, Platform, Share} from 'react-native';
import RNFS from 'react-native-fs';
import RNHTMLtoPDF from 'react-native-html-to-pdf';
import {SHARE_WEBSITE_URL} from '../constants/API_KEYS';

export type ShareNoteOptions = {
  summary?: string;
  audioUrl?: string;
  title: string;
  id: string;
  transcript?: any[];
  onClose?: () => void;
};

export const useShareNote = () => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isShareAudioLoading, setIsShareAudioLoading] = useState(false);
  const [isDownloadAudioLoading, setIsDownloadAudioLoading] = useState(false);
  const [isShareTranscriptLoading, setIsShareTranscriptLoading] =
    useState(false);
  const [currentOptions, setCurrentOptions] = useState<ShareNoteOptions | null>(
    null,
  );
  const posthog = usePostHog();

  const openShareModal = (options: ShareNoteOptions) => {
    setCurrentOptions(options);
    setIsModalVisible(true);
  };

  const closeShareModal = () => {
    setIsModalVisible(false);
    if (currentOptions?.onClose) {
      currentOptions.onClose();
    }
  };

  const generatePDF = async () => {
    if (!currentOptions?.summary) {
      Alert.alert('No content', 'This note has no summary to export.');
      return;
    }

    try {
      setIsGeneratingPDF(true);

      // Convert markdown to HTML (basic)
      const markdownToHTML = (md: string) => {
        return md
          .replace(/^### (.*$)/gim, '<h3>$1</h3>')
          .replace(/^## (.*$)/gim, '<h2>$1</h2>')
          .replace(/^# (.*$)/gim, '<h1>$1</h1>')
          .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
          .replace(/\*(.*?)\*/gim, '<em>$1</em>')
          .replace(/\n/gim, '<br />');
      };

      const htmlContent = `
      <html>
        <head>
          <style>
            body { font-family: Arial; padding: 20px; font-size: 14px; color: #333; }
            h1, h2, h3 { color: #111; }
            strong { font-weight: bold; }
          </style>
        </head>
        <body>
          ${markdownToHTML(currentOptions.summary)}
        </body>
      </html>
      `;

      const fileName = `${currentOptions.title.replace(
        /\s+/g,
        '_',
      )} - Bold Notes`;

      const options = {
        html: htmlContent,
        fileName: fileName,
        directory: 'Documents',
      };

      const file = await RNHTMLtoPDF.convert(options);

      if (file.filePath) {
        await Share.share({
          url:
            Platform.OS === 'ios' ? file.filePath : `file://${file.filePath}`,
          title: 'Share Note as PDF',
        });
        closeShareModal();
      } else {
        throw new Error('PDF file path not found');
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const shareAsText = async () => {
    if (!currentOptions?.summary) {
      Alert.alert('No Content', 'This note has no summary to share.');
      return;
    }

    try {
      // For iOS, we should only use message property for text sharing
      const shareOptions = {
        message: currentOptions.summary,
        title: 'Share Note Summary',
      };

      // Close modal first to prevent UI issues
      closeShareModal();
      // Add a small delay to ensure modal is closed before share sheet opens
      setTimeout(async () => {
        const result = await Share.share(shareOptions);

        if (result.action === Share.sharedAction) {
          console.log('Content shared successfully');
        } else if (result.action === Share.dismissedAction) {
          console.log('Share was dismissed');
        }
      }, 300);
    } catch (error) {
      console.error('Error sharing text:', error);
      Alert.alert('Error', 'Failed to share text');
    }
  };

  const shareAudio = async () => {
    if (!currentOptions?.audioUrl) {
      Alert.alert('No Audio', 'This note has no audio recording to share.');
      return;
    }

    try {
      setIsShareAudioLoading(true);

      // First download the file to a temporary location
      const fileName = `${currentOptions.title.replace(
        /\s+/g,
        '_',
      )} - Bold Notes.m4a`;
      const tempFilePath = `${RNFS.CachesDirectoryPath}/${fileName}`;

      const download = RNFS.downloadFile({
        fromUrl: currentOptions.audioUrl,
        toFile: tempFilePath,
        background: true,
      });

      const result = await download.promise;

      if (result.statusCode === 200) {
        // Now share the local file
        await Share.share({
          url: Platform.OS === 'ios' ? tempFilePath : `file://${tempFilePath}`,
          title: 'Share Audio Recording',
        });
        closeShareModal();
        // Clean up the temp file after sharing (optional)
        setTimeout(() => {
          RNFS.unlink(tempFilePath).catch(err =>
            console.log('Error cleaning temp file:', err),
          );
        }, 10000); // Clean up after 10 seconds
      } else {
        throw new Error(
          `Server responded with status code: ${result.statusCode}`,
        );
      }
    } catch (error) {
      console.error('Error sharing audio:', error);
      Alert.alert('Error', 'Failed to share audio recording');
    } finally {
      setIsShareAudioLoading(false);
    }
  };

  const downloadAudio = async () => {
    if (!currentOptions?.audioUrl) {
      Alert.alert('No Audio', 'This note has no audio recording to download.');
      return;
    }

    try {
      setIsDownloadAudioLoading(true);

      const fileName = `${currentOptions.title.replace(
        /\s+/g,
        '_',
      )} - Bold Notes.m4a`;
      const downloadDest = `${RNFS.DocumentDirectoryPath}/${fileName}`;
      const options = {
        fromUrl: currentOptions.audioUrl,
        toFile: downloadDest,
        background: true,
        discretionary: true,
      };

      // Start the download
      const download = RNFS.downloadFile(options);
      const result = await download.promise;

      if (result.statusCode === 200) {
        closeShareModal();
        Alert.alert(
          'Download Complete',
          `Audio has been saved to your device as "${fileName}"`,
          [
            {
              text: 'OK',
              onPress: () => console.log('Audio download confirmed'),
            },
            Platform.OS === 'android'
              ? {
                  text: 'Open',
                  onPress: () => {
                    RNFS.android.actionViewIntent(
                      downloadDest,
                      'audio/mp4a-latm',
                    );
                  },
                }
              : null,
          ].filter(Boolean),
        );
      } else {
        throw new Error(
          `Server responded with status code: ${result.statusCode}`,
        );
      }
    } catch (error) {
      console.error('Error downloading audio:', error);
      Alert.alert('Error', 'Failed to download audio recording');
    } finally {
      setIsDownloadAudioLoading(false);
    }
  };

  const shareTranscript = async () => {
    if (!currentOptions?.transcript || currentOptions.transcript.length === 0) {
      Alert.alert('No Transcript', 'This note has no transcript to share.');
      return;
    }

    try {
      setIsShareTranscriptLoading(true);

      // Format transcript for sharing
      const formatTranscriptForSharing = (transcript: any[]) => {
        return transcript
          .map((segment: any) => `Speaker ${segment.speaker}: ${segment.text}`)
          .join('\n\n');
      };

      const transcriptText = formatTranscriptForSharing(
        currentOptions.transcript,
      );

      // For iOS, we should only use message property for text sharing
      const shareOptions = {
        message: transcriptText,
        title: 'Share Note Transcript',
      };

      // Close modal first to prevent UI issues
      closeShareModal();
      // Add a small delay to ensure modal is closed before share sheet opens
      setTimeout(async () => {
        const result = await Share.share(shareOptions);

        if (result.action === Share.sharedAction) {
          console.log('Transcript shared successfully');
        } else if (result.action === Share.dismissedAction) {
          console.log('Share was dismissed');
        }
      }, 300);
    } catch (error) {
      console.error('Error sharing transcript:', error);
      Alert.alert('Error', 'Failed to share transcript');
    } finally {
      setIsShareTranscriptLoading(false);
    }
  };

  const shareURL = async (noteId?: string) => {
    posthog.capture('shared_note_url');
    const url = `${SHARE_WEBSITE_URL}${noteId ? noteId : currentOptions?.id}`;
    const message = `${url}`;

    await Share.share({
      url,
      message,
      title: currentOptions?.title + '-' + 'Bold Note',
    });
    closeShareModal();
  };

  return {
    isModalVisible,
    isGeneratingPDF,
    isShareAudioLoading,
    isDownloadAudioLoading,
    isShareTranscriptLoading,
    currentOptions,
    openShareModal,
    closeShareModal,
    generatePDF,
    shareAsText,
    shareAudio,
    downloadAudio,
    shareTranscript,
    shareURL,
  };
};
