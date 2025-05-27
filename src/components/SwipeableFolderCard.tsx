import {Swipeable, RectButton} from 'react-native-gesture-handler';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import Feather from 'react-native-vector-icons/MaterialCommunityIcons';
import {View, TouchableOpacity, Text, StyleSheet, Image} from 'react-native';
import {useRef} from 'react';
import {theme} from '../constants/THEME';

import moment from 'moment';
import {FONTS} from '../constants/fonts';
import TrashIcon from '../assets/Icons/Bin.png';

const SwipeableFolderCard = ({
  folder,
  onPress,
  onDelete,
}: {
  folder: any;
  onPress: () => void;
  onDelete: (id: string) => void;
}) => {
  const swipeableRef = useRef<Swipeable>(null);

  const closeSwipeable = () => swipeableRef.current?.close();

  const renderRightActions = () => (
    <View style={styles.rightActionsContainer}>
      <RectButton
        style={styles.deleteAction}
        onPress={() => {
          closeSwipeable();
          onDelete(folder.id);
        }}>
        <Image source={TrashIcon} style={styles.actionIcon} />
        <Text style={styles.actionText}>Delete</Text>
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
          <MaterialIcon
            name="bookmark"
            size={28}
            color="#64CDFF"
            style={styles.folderIcon}
          />
          <View style={styles.folderTextContainer}>
            <Text style={styles.folderName}>{folder.name}</Text>
            <Text style={styles.folderDate}>
              {moment(folder.created_at).format('Do MMMM YYYY')}
            </Text>
          </View>
          <Feather
            name="chevron-right"
            size={24}
            color="#B0B0B0"
            style={styles.chevronIcon}
          />
        </TouchableOpacity>
      </Swipeable>
    </View>
  );
};

const styles = StyleSheet.create({
  folderSwipeableContainer: {
    marginBottom: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  swipeableInnerContainer: {
    borderRadius: 12,
    backgroundColor: '#FF3B30',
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
  },
  folderTextContainer: {
    flex: 1,
  },

  folderName: {
    fontSize: 16,
    color: '#212636',
    fontFamily: FONTS?.INTER?.MEDIUM || 'System',
  },
  folderDate: {
    fontSize: 12,
    color: '#71717A',
    marginTop: 2,
  },
  folderNoteCountBadge: {
    backgroundColor: theme.colors.primary,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  folderNoteCountText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
  },
  chevronIcon: {
    marginLeft: 8,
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
    width: 24,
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
