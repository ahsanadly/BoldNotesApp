import React, {useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {Swipeable, RectButton} from 'react-native-gesture-handler';
import {FONTS} from '../constants/fonts';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../constants/THEME';
import MicrophoneIcon from '../assets/Icons/MicGreen.png';
import ShareIcon from '../assets/Icons/Share.png';
import TrashIcon from '../assets/Icons/Bin.png';

interface SwipeableNoteCardProps {
  title: string;
  date: string;
  onPress: () => void;
  onShare?: () => void;
  onDelete?: () => void;
  isLocalNote?: boolean;
  isLoading?: boolean;
  transcript?: string;
}

const SwipeableNoteCard: React.FC<SwipeableNoteCardProps> = ({
  title,
  date,
  onPress,
  onShare,
  onDelete,
  isLocalNote,
  isLoading,
  transcript,
}) => {
  const swipeableRef = useRef<Swipeable>(null);

  const closeSwipeable = () => {
    swipeableRef.current?.close();
  };

  const renderRightActions = (progress: any, dragX: any) => {
    return (
      <View style={styles.rightActionsContainer}>
        <RectButton
          style={styles.deleteAction}
          onPress={() => {
            closeSwipeable();
            onDelete?.();
          }}>
          <Image source={TrashIcon} style={styles.actionIcon} />
          <Text style={styles.actionText}>Delete</Text>
        </RectButton>
      </View>
    );
  };

  return (
    <View style={styles.swipeableContainer}>
      <Swipeable
        ref={swipeableRef}
        renderRightActions={renderRightActions}
        friction={2}
        rightThreshold={40}
        containerStyle={styles.swipeableInnerContainer}>
        <TouchableOpacity
          style={styles.container}
          onPress={onPress}
          activeOpacity={0.7}>
          <View style={styles.gapContent}>
            <View style={styles.content}>
              <View style={styles.iconContainer}>
                {isLocalNote ? (
                  <Icon
                    name="sync-off"
                    size={25}
                    color="#FF6B6B"
                    style={styles.syncIcon}
                  />
                ) : (
                  <Image
                    source={MicrophoneIcon}
                    style={styles.microphoneIcon}
                  />
                )}
                <Text
                  style={[styles.title, isLocalNote && styles.localNoteTitle]}>
                  {title.length > 25 ? title.slice(0, 25) + '...' : title}
                </Text>
              </View>
              {isLocalNote ? (
                isLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                ) : (
                  <TouchableOpacity onPress={onPress}>
                    <Icon
                      name="chevron-right"
                      size={25}
                      color="#FF6B6B"
                      style={styles.settingsIcon}
                    />
                  </TouchableOpacity>
                )
              ) : (
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={() => {
                    if (onShare) {
                      onShare();
                    }
                  }}
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
                  <Image source={ShareIcon} style={styles.shareIcon} />
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.textContainer}>
              {isLocalNote ? (
                <Text style={styles.date}>{transcript}</Text>
              ) : (
                <Text style={styles.date}>{date}</Text>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Swipeable>
    </View>
  );
};

const styles = StyleSheet.create({
  swipeableContainer: {
    marginBottom: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  swipeableInnerContainer: {
    borderRadius: 6,
    backgroundColor: '#FF3B30',
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#00000010',
    height: 100,
  },
  gapContent: {
    flex: 1,
    gap: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'space-between',
  },
  iconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  microphoneIcon: {
    width: 32,
    height: 32,
    tintColor: '#34A853',
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    color: '#212636',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
  date: {
    fontSize: 14,
    color: '#8E8E93',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
  shareButton: {
    padding: 4,
  },
  shareIcon: {
    width: 24,
    height: 24,
    tintColor: '#8E8E93',
  },
  rightActionsContainer: {
    width: 100,
    flexDirection: 'row',
    backgroundColor: '#FF3B30',
  },
  deleteAction: {
    flex: 1,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  actionIcon: {
    width: 24,
    height: 24,
    tintColor: '#FFFFFF',
    marginBottom: 4,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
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
});

export default SwipeableNoteCard;
