import React from 'react';
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {GoogleEvent} from '../lib/googleCalendarService';

interface EventCardProps {
  event: GoogleEvent;
  onPress: () => void;
  showTime?: boolean;
  showDuration?: boolean;
  isRecorded?: boolean; // Whether a note already exists for this meeting
}

const EventCard: React.FC<EventCardProps> = ({
  event,
  onPress,
  showTime = true,
  showDuration = true,
  isRecorded = false,
}) => {
  const isMeeting =
    event.conferenceData?.conferenceId ||
    event.summary?.toLowerCase().includes('meet') ||
    event.description?.toLowerCase().includes('meet');

  const hasLocation = event.location && event.location.trim() !== '';
  const hasAttendees = event.attendees && event.attendees.length > 0;

  const handlePress = () => {
    onPress();
  };

  const renderEventIcon = () => {
    if (isMeeting) {
      return (
        <View style={[styles.iconContainer, styles.meetingIcon]}>
          <Icon name="video" size={16} color="#fff" />
        </View>
      );
    }

    if (hasLocation) {
      return (
        <View style={[styles.iconContainer, styles.locationIcon]}>
          <Icon name="map-marker" size={16} color="#fff" />
        </View>
      );
    }

    return (
      <View style={[styles.iconContainer, styles.defaultIcon]}>
        <Icon name="calendar" size={16} color="#fff" />
      </View>
    );
  };

  const renderEventDetails = () => {
    return (
      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.title} numberOfLines={2}>
            {event.summary}
          </Text>
          {showTime && (
            <Text style={styles.time}>
              {event.start.dateTime
                ? new Date(event.start.dateTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'All day'}
            </Text>
          )}
        </View>
        {isRecorded && <Text style={styles.recordedText}>✓ Recorded</Text>}
        {showDuration && event.start.dateTime && event.end.dateTime && (
          <Text style={styles.duration}>
            {new Date(event.start.dateTime).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}{' '}
            -
            {new Date(event.end.dateTime).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        )}

        {hasLocation && (
          <View style={styles.detailRow}>
            <Icon name="map-marker" size={14} color={theme.text.secondary} />
            <Text style={styles.detailText} numberOfLines={1}>
              {event.location}
            </Text>
          </View>
        )}

        {hasAttendees && (
          <View style={styles.detailRow}>
            <Icon name="account-group" size={14} color={theme.text.secondary} />
            <Text style={styles.detailText}>
              {event.attendees?.length ?? 0} attendee
              {(event.attendees?.length ?? 0) !== 1 ? 's' : ''}
            </Text>
          </View>
        )}

        {event.description && (
          <Text style={styles.description} numberOfLines={2}>
            {event.description}
          </Text>
        )}
      </View>
    );
  };

  return (
    <TouchableOpacity
      style={[styles.container, isRecorded && styles.recordedContainer]}
      onPress={handlePress}
      activeOpacity={0.7}>
      {renderEventIcon()}
      {renderEventDetails()}

      {isRecorded ? (
        <Icon name="check-circle" size={20} color={theme.colors.primary} />
      ) : (
        <Icon
          name="chevron-right"
          size={20}
          color={theme.text.secondary}
          style={styles.chevron}
        />
      )}
    </TouchableOpacity>
  );
};

const {width} = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
    minHeight: 80,
  },
  compactContainer: {
    padding: 12,
    minHeight: 60,
    marginHorizontal: 12,
    marginVertical: 4,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  meetingIcon: {
    backgroundColor: theme.colors.primary,
  },
  locationIcon: {
    backgroundColor: theme.colors.primary,
  },
  defaultIcon: {
    backgroundColor: theme.colors.primary,
  },
  content: {
    flex: 1,
  },
  compactContent: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontFamily: FONTS.INTER.MEDIUM,
    color: theme.text.primary,
    flex: 1,
    marginRight: 8,
  },
  compactTitle: {
    fontSize: 14,
    fontFamily: FONTS.INTER.MEDIUM,
    color: theme.text.primary,
    marginBottom: 2,
  },
  time: {
    fontSize: 14,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'right',
  },
  compactTime: {
    fontSize: 12,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
  },
  duration: {
    fontSize: 12,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 12,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    marginLeft: 6,
    flex: 1,
  },
  description: {
    fontSize: 12,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    marginTop: 4,
    lineHeight: 16,
  },
  chevron: {
    marginLeft: 8,
  },
  recordedContainer: {
    backgroundColor: '#F0F9EB', // A light green background for recorded meetings
  },
  recordedText: {
    fontSize: 12,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    marginTop: 4,
  },
});

export default EventCard;
