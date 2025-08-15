import React, {useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import {Swipeable, RectButton} from 'react-native-gesture-handler';
import {FONTS} from '../constants/fonts';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../constants/THEME';
import MicrophoneIcon from '../assets/Icons/MicList.png';
import ShareIcon from '../assets/Icons/Share.png';
import TrashIcon from '../assets/Icons/Bin.png';
import BookmarkIcon from '../assets/Icons/Bookmark.png';
import BookmarkUnfilledIcon from '../assets/Icons/BookmarkUnfilled.png';
import YoutubeIcon from '../assets/Icons/YoutubeList.png';
import RefreshIcon from '../assets/Icons/Resync.png';
import URLIcon from '../assets/Icons/URL.png';

interface SwipeableNoteCardProps {
  title: string;
  date: string;
  onPress: () => void;
  onShare?: () => void;
  onDelete?: () => void;
  onBookmark?: () => void;
  isLocalNote?: boolean;
  isLoading?: boolean;
  isProcessing?: boolean;
  transcript?: string;
  folderName?: string | null;
  isYoutube?: boolean;
  disableSwipe?: boolean;
  isSampleNote?: boolean;
  isPublicNote?: boolean;
}

const SwipeableNoteCard: React.FC<SwipeableNoteCardProps> = React.memo(
  ({
    title,
    date,
    onPress,
    onShare,
    onDelete,
    onBookmark,
    isLocalNote,
    isLoading,
    isProcessing,
    transcript,
    folderName,
    isYoutube,
    disableSwipe = false,
    isSampleNote = false,
    isPublicNote = false,
  }) => {
    const swipeableRef = useRef<Swipeable>(null);

    const closeSwipeable = () => {
      swipeableRef.current?.close();
    };

    const handleDeleteAction = () => {
      closeSwipeable();
      if (isSampleNote) {
        Alert.alert(
          'Sample Note',
          'This is a sample note, you cannot delete this note',
          [{text: 'OK'}],
        );
      } else {
        onDelete?.();
      }
    };

    const renderRightActions = (_progress: any, _dragX: any) => {
      return (
        <View style={styles.rightActionsContainer}>
          <RectButton style={styles.deleteAction} onPress={handleDeleteAction}>
            <Image source={TrashIcon} style={styles.actionIcon} />
            <Text style={styles.actionText}>Delete</Text>
          </RectButton>
        </View>
      );
    };

    // If disableSwipe is true and it's not a sample note, render without swipe
    if (disableSwipe && !isSampleNote && !isProcessing) {
      return (
        <View style={styles.swipeableContainer}>
          <TouchableOpacity
            style={styles.container}
            onPress={onPress}
            disabled={isLoading}
            activeOpacity={0.7}>
            <View style={styles.content}>
              <View style={styles.iconContainer}>
                {isProcessing ? (
                  <View style={styles.processingContainer}>
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                      style={styles.microphoneIcon}
                    />
                  </View>
                ) : (
                  <Image
                    source={isYoutube ? YoutubeIcon : MicrophoneIcon}
                    style={styles.microphoneIcon}
                  />
                )}
                <View style={styles.nameContainer}>
                  <Text
                    style={[styles.title, isLocalNote && styles.localNoteTitle]}
                    numberOfLines={1}
                    ellipsizeMode="tail">
                    {title}
                  </Text>
                  <View style={styles.textContainer}>
                    {isLocalNote ? (
                      <Text style={styles.date}>{transcript}</Text>
                    ) : (
                      <View style={styles.dateAndFolderContainer}>
                        <Text style={styles.date}>{date}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      );
    }

    // Special case for processing notes when swipe is disabled
    if (disableSwipe && !isSampleNote && isProcessing) {
      return (
        <View style={styles.swipeableContainer}>
          <View style={styles.container}>
            <TouchableOpacity
              style={styles.content}
              onPress={onPress}
              disabled={isLoading}
              activeOpacity={0.7}>
              <View style={styles.iconContainer}>
                <View style={styles.processingContainer}>
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                    style={styles.microphoneIcon}
                  />
                </View>
                <View style={styles.nameContainer}>
                  <Text
                    style={[styles.title, isLocalNote && styles.localNoteTitle]}
                    numberOfLines={1}
                    ellipsizeMode="tail">
                    {title}
                  </Text>
                  <View style={styles.textContainer}>
                    <View style={styles.dateAndFolderContainer}>
                      <Text style={styles.date}>{date}</Text>
                    </View>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
            <View style={styles.processingDeleteContainer}>
              <Text style={styles.processingText}>Processing...</Text>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => {
                  if (isSampleNote) {
                    Alert.alert(
                      'Sample Note',
                      'This is a sample note, you cannot delete this note',
                      [{text: 'OK'}],
                    );
                  } else {
                    onDelete?.();
                  }
                }}>
                <Image
                  source={TrashIcon}
                  style={styles.deletePreocessingButtonIcon}
                />
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.swipeableContainer}>
        <Swipeable
          ref={swipeableRef}
          renderRightActions={renderRightActions}
          friction={2}
          rightThreshold={40}
          containerStyle={styles.swipeableInnerContainer}>
          <View style={styles.container}>
            <TouchableOpacity
              disabled={isLoading}
              style={styles.content}
              onPress={onPress}
              activeOpacity={0.7}>
              <View style={styles.iconContainer}>
                {isProcessing ? (
                  <View style={styles.processingContainer}>
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                      style={styles.microphoneIcon}
                    />
                  </View>
                ) : (
                  <Image
                    source={isYoutube ? YoutubeIcon : MicrophoneIcon}
                    style={styles.microphoneIcon}
                  />
                )}
                <View style={styles.nameContainer}>
                  <View style={styles.titleContainer}>
                    <Text
                      style={[
                        styles.title,
                        isLocalNote && styles.localNoteTitle,
                      ]}
                      numberOfLines={1}
                      ellipsizeMode="tail">
                      {title}
                    </Text>
                    {isPublicNote && (
                      <Image source={URLIcon} style={styles.urlIcon} />
                    )}
                  </View>
                  <View style={styles.textContainer}>
                    <View style={styles.dateAndFolderContainer}>
                      <Text style={styles.date}>{date}</Text>
                    </View>
                  </View>
                </View>
              </View>
              {isLocalNote ? (
                isLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                ) : undefined
              ) : undefined}
            </TouchableOpacity>
            <View style={styles.shareAndFolderContainerSample}>
              {isLocalNote && (
                <View style={styles.resyncContainer}>
                  <Text style={styles.textLocalNote}>Failed to Sync</Text>
                  <TouchableOpacity
                    style={styles.resyncButton}
                    onPress={onPress}
                    disabled={isLoading}>
                    <Image source={RefreshIcon} style={styles.resyncIcon} />
                    <Text
                      style={styles.resyncText}
                      numberOfLines={1}
                      ellipsizeMode="tail">
                      Resync
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {!isLocalNote && (
                <View style={styles.resyncContainer}>
                  {folderName || isSampleNote ? (
                    <Text style={styles.textLocalNote}>
                      Collection:{' '}
                      <Text style={styles.folderName}>
                        {folderName || 'Sample Recording'}
                      </Text>
                    </Text>
                  ) : (
                    <Text style={styles.textLocalNote}>
                      <Text style={styles.folderName}>
                        Not added to a collection
                      </Text>
                    </Text>
                  )}
                  <View style={styles.bottomButtonsContainer}>
                    <TouchableOpacity
                      style={styles.bottomButtons}
                      onPress={() => {
                        if (!isSampleNote) {
                          if (onBookmark) {
                            onBookmark();
                          }
                        } else {
                          Alert.alert(
                            'Sample Note',
                            'This is a sample note, you cannot bookmark this note',
                            [{text: 'OK'}],
                          );
                        }
                      }}>
                      <Image
                        source={
                          folderName ? BookmarkIcon : BookmarkUnfilledIcon
                        }
                        style={styles.bookmarkIcon}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.bottomButtons}
                      onPress={() => {
                        if (onShare) {
                          onShare();
                        }
                      }}>
                      <Image source={ShareIcon} style={styles.shareIcon} />
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </View>
        </Swipeable>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  swipeableContainer: {
    marginBottom: 12,
    borderRadius: 10,
    overflow: 'hidden',
  },
  bookmarkIcon: {
    width: 14,
    height: 15.5,
  },
  swipeableInnerContainer: {
    borderRadius: 10,
    backgroundColor: Platform.OS === 'android' ? '' : '#FF3B30',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 18,
  },
  gapContent: {
    flex: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  youtubeIcon: {
    width: 24,
    height: 17,
  },
  microphoneIcon: {
    width: 50,
    height: 50,
  },
  urlIcon: {
    width: 15.13,
    height: 14.3,
    tintColor: theme.colors.primary,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    color: '#263556',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    fontWeight: '500',
    maxWidth: 210, // Adjust as needed for your layout
    flexShrink: 1, // Allows shrinking if space is tight
  },
  date: {
    fontSize: 14,
    color: '#7E8180',
    fontWeight: '500',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
  shareIcon: {
    width: 17.13,
    height: 16.3,
    tintColor: '#7E8180',
  },
  rightActionsContainer: {
    width: 100,
    flexDirection: 'row',
    backgroundColor: '#FF3B30',
  },
  deleteAction: {
    width: 95,
    height: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    alignItems: 'center',
    backgroundColor: '#FF3B30',
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
  },
  actionIcon: {
    width: 20,
    height: 24,
    tintColor: '#FFFFFF',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.BOLD,
    fontWeight: '700',
  },
  localNoteTitle: {
    color: '#FF6B6B',
  },
  syncIcon: {
    marginRight: 4,
  },
  optionsButton: {
    backgroundColor: '#FF6B6B',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  optionsButtonText: {
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 12,
    color: '#FFFFFF',
  },
  settingsIcon: {
    marginRight: 4,
  },
  dateAndFolderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  folderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  folderContainerSample: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  folderName: {
    fontSize: 12,
    fontFamily: FONTS?.INTER?.BOLD || 'System',
    fontWeight: '700',
  },
  folderNameSample: {
    fontSize: 11,
    color: theme.colors.primary,
    fontFamily: FONTS?.INTER?.SEMI_BOLD || 'System',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  nameContainer: {
    gap: 15,
  },
  shareAndFolderContainer: {
    alignItems: 'flex-end',
    gap: 10,
    position: 'absolute',
    right: 0,
  },
  shareAndFolderContainerSample: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderTopColor: '#EAEAEA',
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 15,
  },
  processingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textLocalNote: {
    fontSize: 12,
    color: '#7E8180',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    fontWeight: '500',
  },
  resyncButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#DFDEE1',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 7,
  },
  resyncIcon: {
    width: 17.83,
    height: 15,
  },
  resyncText: {
    fontSize: 12,
    color: '#7E8180',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    fontWeight: '500',
  },
  resyncContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  bottomButtons: {
    borderWidth: 1,
    borderColor: '#DFDEE1',
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
  },
  bottomButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  processingDeleteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingTop: 12,
    marginTop: 15,
    borderTopColor: '#EAEAEA',
    borderTopWidth: 1,
  },
  processingText: {
    fontSize: 12,
    color: '#7E8180',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    fontWeight: '500',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#DFDEE1',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 7,
  },
  deleteButtonIcon: {
    width: 17.83,
    height: 15,
  },
  deletePreocessingButtonIcon: {
    width: 10,
    height: 14,
    tintColor: '#7E8180',
  },
  deleteButtonText: {
    fontSize: 12,
    color: '#7E8180',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    fontWeight: '500',
  },
});

export default SwipeableNoteCard;
