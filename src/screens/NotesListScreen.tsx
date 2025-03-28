import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useNavigation} from '@react-navigation/native';
import {theme} from '../constants/THEME';

type Note = {
  id: string;
  title: string;
  text: string;
  date: string;
  duration?: number; // audio duration in seconds
  audioPath?: string;
};

export default function NotesListScreen() {
  const navigation = useNavigation();

  // Temporary mock data - we'll replace this with Redux state later
  const notes: Note[] = [
    {
      id: '1',
      title: 'Meeting with Team',
      text: 'Discussed project timeline and deliverables...',
      date: '2024-02-20',
      duration: 125, // 2:05 minutes
    },
    {
      id: '2',
      title: 'Ideas for New Feature',
      text: 'User authentication flow needs to be...',
      date: '2024-02-19',
      duration: 85, // 1:25 minutes
    },
  ];

  const formatDate = (dateString: string) => {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderItem = ({item}: {item: Note}) => (
    <TouchableOpacity
      style={styles.noteCard}
      onPress={() => navigation.navigate('Home', {noteId: item.id})}>
      <View style={styles.noteHeader}>
        <Text style={styles.noteTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.noteDate}>{formatDate(item.date)}</Text>
      </View>
      <Text style={styles.notePreview} numberOfLines={2}>
        {item.text}
      </Text>
      {item.duration && (
        <View style={styles.audioIndicator}>
          <Icon name="microphone" size={16} color={theme.colors.primary} />
          <Text style={styles.audioDuration}>
            {formatDuration(item.duration)}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Notes</Text>
        <TouchableOpacity
          style={styles.newButton}
          onPress={() => navigation.navigate('Home')}>
          <Icon name="plus" size={24} color="white" />
        </TouchableOpacity>
      </View>
      <FlatList
        data={notes}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContainer}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
  },
  newButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    padding: 16,
  },
  noteCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    flex: 1,
  },
  noteDate: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  notePreview: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  audioIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  audioDuration: {
    fontSize: 12,
    color: theme.colors.primary,
    marginLeft: 4,
  },
});
