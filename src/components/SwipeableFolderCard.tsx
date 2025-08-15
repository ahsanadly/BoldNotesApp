import React from 'react';
import {Swipeable, RectButton} from 'react-native-gesture-handler';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/MaterialCommunityIcons';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Image,
  Platform,
} from 'react-native';
import {useRef} from 'react';
import {theme} from '../constants/THEME';

import moment from 'moment';
import {FONTS} from '../constants/fonts';
import TrashIcon from '../assets/Icons/Bin.png';
import EditIcon from '../assets/Icons/Edit.png';
import BookmarkIcon from '../assets/Icons/BookmarkFolder.png';
import ChevronIcon from '../assets/Icons/ChevronRight.png';

const SwipeableFolderCard = React.memo(
  ({
    folder,
    onPress,
    onDelete,
    onEdit,
  }: {
    folder: any;
    onPress: () => void;
    onDelete: (id: string) => void;
    onEdit?: (folder: any) => void;
  }) => {
    const swipeableRef = useRef<Swipeable>(null);

    const closeSwipeable = () => swipeableRef.current?.close();

    const renderRightActions = () => (
      <View style={styles.rightActionsContainer}>
        {onEdit && (
          <RectButton
            style={styles.editAction}
            onPress={() => {
              closeSwipeable();
              onEdit(folder);
            }}>
            <Image source={EditIcon} style={styles.actionIcon} />
            <Text style={styles.actionText}>Edit</Text>
          </RectButton>
        )}
        <RectButton
          style={styles.deleteAction}
          onPress={() => {
            closeSwipeable();
            onDelete(folder.id);
          }}>
          <Image source={TrashIcon} style={styles.actionIcon} />
          <Text style={styles.actionText}>Remove</Text>
        </RectButton>
      </View>
    );

    return (
      <View style={styles.folderSwipeableContainer}>
        <Swipeable
          ref={swipeableRef}
          renderRightActions={renderRightActions}
          friction={2}
          rightThreshold={50}
          containerStyle={styles.swipeableInnerContainer}>
          <TouchableOpacity
            style={styles.folderItem}
            onPress={onPress}
            activeOpacity={0.7}>
            <View style={styles.folderItemsContainer}>
              <Image source={BookmarkIcon} style={styles.folderIcon} />
              <View style={styles.folderTextContainer}>
                <Text style={styles.folderName}>{folder.name}</Text>
                <Text style={styles.folderDate}>
                  {moment(folder.created_at).format('Do MMMM YYYY')}
                </Text>
              </View>
              <View style={styles.folderActionContainer}>
                <Image source={ChevronIcon} style={styles.chevronIcon} />
                <Text style={styles.folderDate}>
                  Total Notes: {folder.noteCount || 0}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </Swipeable>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  folderSwipeableContainer: {
    marginBottom: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  swipeableInnerContainer: {
    borderRadius: 12,
    backgroundColor: Platform.OS === 'android' ? '' : '#007AFF',
  },
  folderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 17, 2, 0.04)',
  },
  folderIcon: {
    marginRight: 12,
    width: 50,
    height: 50,
  },
  folderTextContainer: {
    flex: 1,
    gap: 10,
    alignItems: 'flex-start',
  },
  folderActionContainer: {
    alignItems: 'flex-end',
    gap: 10,
  },
  folderItemsContainer: {
    flexDirection: 'row',
  },
  folderName: {
    fontSize: 16,
    color: '#263556',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
    fontWeight: '500',
  },
  folderDate: {
    fontSize: 14,
    color: '#7E8180',
    fontFamily: FONTS?.INTER?.MEDIUM,
    fontWeight: '500',
    marginRight: 5,
  },
  chevronIcon: {
    width: 20,
    height: 20,
  },
  rightActionsContainer: {
    width: 200,
    flexDirection: 'row',
    backgroundColor: '#FF3B30',
  },
  editAction: {
    width: 95,
    height: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    alignItems: 'center',
    backgroundColor: '#007AFF',
    // borderTopLeftRadius: 12,
    // borderBottomLeftRadius: 12,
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
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
  },
  folderDeleteText: {
    color: '#fff',
    fontSize: 12,
    marginTop: 4,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
});

export default SwipeableFolderCard;
