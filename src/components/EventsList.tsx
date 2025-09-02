import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {GoogleEvent} from '../lib/googleCalendarService';
import EventCard from './EventCard';

interface EventsListProps {
  events: GoogleEvent[];
  title: string;
  subtitle?: string;
  loading?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  onEventPress?: (event: GoogleEvent) => void;
  onViewAllPress?: () => void;
  showViewAll?: boolean;
  maxItems?: number;
  emptyStateMessage?: string;
  emptyStateIcon?: string;
  compact?: boolean;
}

const EventsList: React.FC<EventsListProps> = ({
  events,
  title,
  subtitle,
  loading = false,
  refreshing = false,
  onRefresh,
  onEventPress,
  onViewAllPress,
  showViewAll = false,
  maxItems,
  emptyStateMessage = 'No events found',
  emptyStateIcon = 'calendar-blank',
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(false);

  const displayedEvents =
    maxItems && !expanded ? events.slice(0, maxItems) : events;
  const hasMoreEvents = maxItems ? events.length > maxItems : false;

  const handleViewAllPress = () => {
    if (hasMoreEvents && !expanded) {
      setExpanded(true);
    } else if (onViewAllPress) {
      onViewAllPress();
    }
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.titleContainer}>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {showViewAll && events.length > 0 && (
        <TouchableOpacity
          onPress={handleViewAllPress}
          style={styles.viewAllButton}>
          <Text style={styles.viewAllText}>
            {hasMoreEvents && !expanded
              ? `View All (${events.length})`
              : 'View All'}
          </Text>
          <Icon
            name={hasMoreEvents && !expanded ? 'chevron-down' : 'chevron-right'}
            size={16}
            color={theme.colors.primary}
          />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderEventItem = useCallback(
    ({item}: {item: GoogleEvent}) => (
      <EventCard
        event={item}
        onPress={onEventPress}
        compact={compact}
        showTime={true}
        showDuration={true}
      />
    ),
    [onEventPress, compact],
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Icon name={emptyStateIcon} size={48} color={theme.text.secondary} />
      <Text style={styles.emptyStateText}>{emptyStateMessage}</Text>
    </View>
  );

  const renderFooter = () => {
    if (loading && !refreshing) {
      return (
        <View style={styles.loadingFooter}>
          <ActivityIndicator size="small" color={theme.button.background} />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      );
    }
    return null;
  };

  if (loading && events.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.button.background} />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}

      {events.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={displayedEvents}
          renderItem={renderEventItem}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[theme.button.background]}
                tintColor={theme.button.background}
              />
            ) : undefined
          }
          ListFooterComponent={renderFooter}
          scrollEnabled={false}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontFamily: FONTS.INTER.BOLD,
    color: theme.text.primary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  viewAllText: {
    fontSize: 14,
    fontFamily: FONTS.INTER.MEDIUM,
    color: theme.button.background,
    marginRight: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 16,
  },
  emptyStateText: {
    fontSize: 16,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    textAlign: 'center',
    marginTop: 12,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: FONTS.INTER.REGULAR,
    color: theme.text.secondary,
    marginLeft: 8,
  },
});

export default EventsList;
