import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Keyboard,
  Modal,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import Toast from 'react-native-toast-message';
import Icon from 'react-native-vector-icons/FontAwesome';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import Markdown from 'react-native-markdown-display';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {useTranslation} from 'react-i18next';
import {usePostHog} from 'posthog-react-native';

export type Message = {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
};

type AIChatProps = {
  messages: Message[];
  onSendMessage: (message: string) => void;
  onClearHistory?: () => void;
  isLoading?: boolean;
  isSampleNote?: boolean;
};

export default function AIChat({
  messages: externalMessages,
  onSendMessage,
  onClearHistory,
  isLoading,
  isSampleNote = false,
}: AIChatProps) {
  const [inputText, setInputText] = useState('');
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [internalMessages, setInternalMessages] = useState<Message[]>([]);
  const [showClearModal, setShowClearModal] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const posthog = usePostHog();

  // When external messages change, append them after the welcome message
  useEffect(() => {
    setInternalMessages([...externalMessages]);
  }, [externalMessages]);

  // Handle scroll events
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const {layoutMeasurement, contentOffset, contentSize} = event.nativeEvent;
    const paddingToBottom = 20;
    const isCloseToBottom =
      layoutMeasurement.height + contentOffset.y >=
      contentSize.height - paddingToBottom;
    setShouldAutoScroll(isCloseToBottom);
  };

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    if (shouldAutoScroll && scrollViewRef.current) {
      scrollViewRef.current.scrollToEnd({animated: true});
    }
  }, [internalMessages, shouldAutoScroll]);

  const handleSend = () => {
    if (inputText.trim() && !isLoading) {
      posthog.capture('submitted_ai_chat_message');
      onSendMessage(inputText.trim());
      Keyboard.dismiss();
      setInputText('');
      setShouldAutoScroll(true);
    }
  };

  const handleCopy = (text: string) => {
    Clipboard.setString(text);
    Toast.show({
      type: 'success',
      text1: 'Copied to clipboard',
      position: 'bottom',
      visibilityTime: 1500,
    });
  };

  const handleClearHistory = () => {
    setShowClearModal(true);
  };

  const confirmClearHistory = () => {
    if (onClearHistory) {
      onClearHistory();
    }
    setShowClearModal(false);
  };

  const cancelClearHistory = () => {
    setShowClearModal(false);
  };

  const renderMessage = (message: Message) => {
    const isUser = message.sender === 'user';
    return (
      <TouchableOpacity
        key={message.id}
        activeOpacity={0.8}
        onLongPress={() => handleCopy(message.text)}
        delayLongPress={300}
        style={[
          styles.messageContainer,
          isUser ? styles.userMessageContainer : styles.aiMessageContainer,
        ]}>
        <View
          style={[
            styles.messageBubble,
            isUser ? styles.userMessageBubble : styles.aiMessageBubble,
          ]}>
          {isUser ? (
            <Text style={[styles.messageText, styles.userMessageText]}>
              {message.text}
            </Text>
          ) : (
            <Markdown style={markdownStyles}>{message.text}</Markdown>
          )}
        </View>
        <Text style={styles.timestamp}>
          {message.timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </TouchableOpacity>
    );
  };

  const {t} = useTranslation();

  // Only show clear button if there are messages beyond the welcome message
  const hasChatHistory = internalMessages.length > 1;

  return (
    <View style={styles.flexColumnContainer}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={[styles.messagesContent, {paddingBottom: 16}]}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {internalMessages.map(renderMessage)}
        {isLoading && (
          <View style={[styles.messageContainer, styles.aiMessageContainer]}>
            <View style={[styles.messageBubble, styles.aiMessageBubble]}>
              <Text style={[styles.messageText, styles.aiMessageText]}>
                {t('typing')}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Floating Clear History Button */}
      {hasChatHistory && !isSampleNote && (
        <View style={styles.floatingClearContainer}>
          <TouchableOpacity
            style={styles.floatingClearButton}
            onPress={handleClearHistory}>
            <MaterialIcon name="delete-sweep" size={18} color="#FF3B30" />
            <Text style={styles.floatingClearButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder={t('type_your_message')}
          placeholderTextColor="#999"
          multiline={false}
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          blurOnSubmit={true}
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            (!inputText.trim() || isLoading) && styles.sendButtonDisabled,
          ]}
          onPress={handleSend}
          disabled={!inputText.trim() || isLoading}>
          <Icon
            name="send"
            size={20}
            color={
              !inputText.trim() || isLoading ? '#999' : theme.colors.primary
            }
          />
        </TouchableOpacity>
      </View>

      {/* Custom Clear History Modal */}
      {!isSampleNote && (
        <Modal
          visible={showClearModal}
          transparent={true}
          animationType="fade"
          onRequestClose={cancelClearHistory}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View style={styles.modalIconContainer}>
                  <MaterialIcon name="alert-circle" size={24} color="#FF6B35" />
                </View>
                <Text style={styles.modalTitle}>Attention</Text>
              </View>

              <Text style={styles.modalDescription}>
                Clearing this history may improve response quality when history
                is long. Be sure you have saved your responses before clearing,
                this can not be undone.
              </Text>

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={cancelClearHistory}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalButton, styles.confirmButton]}
                  onPress={confirmClearHistory}>
                  <Text style={styles.confirmButtonText}>Clear History</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flexColumnContainer: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    // padding: 16,
    paddingBottom: 24,
  },
  messageContainer: {
    marginBottom: 16,
    maxWidth: '80%',
  },
  userMessageContainer: {
    alignSelf: 'flex-end',
  },
  aiMessageContainer: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    borderRadius: 16,
    padding: 12,
    maxWidth: '100%',
  },
  userMessageBubble: {
    backgroundColor: theme.colors.primary,
  },
  aiMessageBubble: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 15,
    paddingTop: -10,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  userMessageText: {
    color: '#fff',
  },
  aiMessageText: {
    color: '#333',
  },
  timestamp: {
    fontSize: 14,
    color: '#051D2B',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  input: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginRight: 8,
    maxHeight: 100,
    fontFamily: FONTS.MANROPE.REGULAR,
    fontSize: 16,
    borderWidth: 2,
    borderColor: '#EAEAEA',
  },
  sendButton: {
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#EAEAEA',
    padding: 16,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  loadingContainer: {
    padding: 16,
    alignItems: 'center',
  },
  floatingClearContainer: {
    position: 'absolute',
    bottom: 95,
    left: 0,
    zIndex: 10,
  },
  floatingClearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FFE5E5',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  floatingClearButtonText: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#FF3B30',
    marginLeft: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    padding: 24,
    borderRadius: 20,
    width: '85%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    justifyContent: 'center',
  },
  modalIconContainer: {
    marginRight: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: '#333',
    fontFamily: FONTS.MANROPE.BOLD,
  },
  modalDescription: {
    fontSize: 16,
    lineHeight: 24,
    color: '#666',
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 24,
    textAlign: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#F5F6F8',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#333',
  },
  confirmButton: {
    backgroundColor: '#FF3B30',
    shadowColor: '#FF3B30',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#fff',
  },
});

const markdownStyles = {
  heading1: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#333',
    // marginBottom: 8,
    fontFamily: FONTS.MANROPE.BOLD,
  },
  heading2: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#333',
    // marginBottom: 6,
    // marginTop: 12,
    fontFamily: FONTS.MANROPE.BOLD,
  },
  heading3: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: '#333',
    // marginTop: 10,
    // marginBottom: 4,
    fontFamily: FONTS.MANROPE.BOLD,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 22,
    color: '#333',
    // marginBottom: 6,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  strong: {
    fontWeight: '700' as const,
    color: '#333',
    fontFamily: FONTS.MANROPE.BOLD,
  },
  em: {
    fontStyle: 'italic' as const,
    color: '#333',
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  bullet_list: {
    // marginBottom: 6,
  },
  ordered_list: {
    // marginBottom: 6,
  },
  list_item: {
    fontSize: 16,
    lineHeight: 22,
    color: '#333',
    // marginBottom: 2,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  code_inline: {
    backgroundColor: '#f0f0f0',
    // paddingHorizontal: 4,
    // paddingVertical: 2,
    borderRadius: 4,
    fontFamily: 'monospace',
    fontSize: 14,
  },
  code_block: {
    backgroundColor: '#f0f0f0',
    // padding: 8,
    borderRadius: 6,
    // marginVertical: 4,
    fontFamily: 'monospace',
    fontSize: 14,
  },
  blockquote: {
    borderLeftWidth: 4,
    borderLeftColor: '#ddd',
    // paddingLeft: 12,
    // marginVertical: 4,
    fontStyle: 'italic' as const,
    color: '#666',
  },
};
