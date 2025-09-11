import {useCallback, useEffect, useState} from 'react';
import notificationService, {
  ScheduledNotification,
} from '../lib/notificationService';

export interface UseNotificationsReturn {
  scheduledNotifications: ScheduledNotification[];
  showTestNotification: (delay?: number) => Promise<void>;
  scheduleMeetingReminders: (events: any[]) => Promise<void>;
  cancelEventReminder: (eventId: string) => Promise<void>;
  showProcessingCompleteNotification: (
    noteTitle: string,
    noteId: string,
  ) => Promise<void>;
}

export function useNotifications(): UseNotificationsReturn {
  const [scheduledNotifications, setScheduledNotifications] = useState<
    ScheduledNotification[]
  >([]);

  const refreshScheduledNotifications = useCallback(() => {
    const notifications = notificationService.getScheduledNotifications();
    setScheduledNotifications(notifications);
  }, []);

  useEffect(() => {
    refreshScheduledNotifications();
  }, [refreshScheduledNotifications]);

  const showTestNotification = useCallback(async (delay: number = 0) => {
    await notificationService.showTestNotification(delay);
  }, []);

  const scheduleMeetingReminders = useCallback(
    async (events: any[]) => {
      await notificationService.scheduleMeetingReminders(events);
      refreshScheduledNotifications();
    },
    [refreshScheduledNotifications],
  );

  const cancelEventReminder = useCallback(
    async (eventId: string) => {
      await notificationService.cancelEventReminder(eventId);
      refreshScheduledNotifications();
    },
    [refreshScheduledNotifications],
  );

  const showProcessingCompleteNotification = useCallback(
    async (noteTitle: string, noteId: string) => {
      await notificationService.showProcessingCompleteNotification(
        noteTitle,
        noteId,
      );
    },
    [],
  );

  return {
    scheduledNotifications,
    showTestNotification,
    scheduleMeetingReminders,
    cancelEventReminder,
    showProcessingCompleteNotification,
  };
}
