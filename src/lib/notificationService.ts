import notifee, {
  AndroidImportance,
  AndroidVisibility,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import messaging from '@react-native-firebase/messaging';
import moment from 'moment';
import {Alert, Platform} from 'react-native';
import {GoogleEvent} from './googleCalendarService';

export interface ScheduledNotification {
  id: string;
  eventId: string;
  eventTitle: string;
  scheduledTime: number;
  isScheduled: boolean;
}

class NotificationService {
  private static instance: NotificationService;
  private lastNotificationPressTime = 0;
  private appOpenedFromNotification = false;
  private scheduledNotifications: Map<string, ScheduledNotification> =
    new Map();

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  async initialize(): Promise<void> {
    try {
      console.log('🔔 Initializing notification service...');

      // Request permission for notifications
      const authStatus = await messaging().requestPermission();
      console.log('Firebase messaging permission status:', authStatus);

      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (enabled) {
        console.log('✅ Firebase notification permission granted');

        // Request Notifee permissions
        const notifeeSettings = await notifee.requestPermission();
        console.log('Notifee permission result:', notifeeSettings);

        // Create notification channels for Android
        if (Platform.OS === 'android') {
          await notifee.createChannel({
            id: 'meeting-reminders',
            name: 'Meeting Reminders',
            importance: AndroidImportance.HIGH,
            visibility: AndroidVisibility.PUBLIC,
          });
          console.log('✅ Android notification channel created');
        }

        this.setupMessageHandlers();
        await this.loadScheduledNotifications();
        console.log('✅ Notification service initialized successfully');
      } else {
        console.log('❌ Notification permission denied');
      }
    } catch (error) {
      console.error('❌ Failed to initialize notifications:', error);
    }
  }

  private setupMessageHandlers(): void {
    // Handle foreground messages
    messaging().onMessage(async remoteMessage => {
      console.log('Foreground message received:', remoteMessage);

      // Show local notification when app is in foreground
      if (remoteMessage.notification) {
        Alert.alert(
          remoteMessage.notification.title || 'Meeting Reminder',
          remoteMessage.notification.body ||
            'You have a meeting starting soon!',
          [
            {
              text: 'View Calendar',
              onPress: () => this.navigateToCalendar(),
            },
            {
              text: 'Dismiss',
              style: 'cancel',
            },
          ],
        );
      }
    });

    // Handle notification tap when app is in background/closed
    messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('Notification opened app:', remoteMessage);
      this.navigateToCalendar();
    });

    // Handle notification tap when app is completely closed
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('App opened from notification:', remoteMessage);
          this.navigateToCalendar();
        }
      });

    // Handle Notifee notification tap when app is completely closed
    notifee.getInitialNotification().then(initialNotification => {
      if (initialNotification) {
        console.log(
          'App opened from Notifee notification:',
          initialNotification,
        );
        console.log('📱 Initial notification press detected');
        this.handleNotificationPress(initialNotification.notification?.data);
      }
    });

    // Handle Notifee notification taps
    notifee.onForegroundEvent(({type, detail}) => {
      console.log('Notifee foreground event:', type, detail);
      if (type === 1) {
        // PRESS
        console.log('📱 Foreground notification press detected');
        this.handleNotificationPress(detail.notification?.data);
      }
    });

    // Handle Notifee notification taps when app is in background
    notifee.onBackgroundEvent(async ({type, detail}) => {
      console.log('Notifee background event:', type, detail);
      if (type === 1) {
        // PRESS
        console.log('📱 Background notification press detected');
        this.handleNotificationPress(detail.notification?.data);
      }
    });
  }

  private handleNotificationPress(data: any): void {
    if (!data) return;

    // Prevent duplicate navigation within 2 seconds
    const now = Date.now();
    if (now - this.lastNotificationPressTime < 2000) {
      console.log('🚫 Preventing duplicate notification navigation (too soon)');
      return;
    }
    this.lastNotificationPressTime = now;

    console.log('Handling notification press with data:', data);

    if (data.type === 'test' || data.action === 'navigate_to_calendar') {
      this.navigateToCalendar();
    } else if (data.type === 'meeting_reminder') {
      if (data.action === 'start_recording') {
        // Navigate to recording with event data
        import('../navigators/navigationRef').then(({navigationRef}) => {
          if (navigationRef.current) {
            (navigationRef.current as any).navigate('Main', {
              screen: 'Recording',
              params: {
                meetingEvent: {
                  id: data.eventId,
                  summary: data.eventTitle,
                },
              },
            });
          }
        });
      } else {
        this.navigateToCalendar();
      }
    } else if (data.type === 'processing_complete') {
      // For processing complete notifications, just open the app
      console.log(
        'Processing complete notification tapped - app will open normally',
      );
      // Set flag to prevent duplicate navigation from RecordingScreen
      this.appOpenedFromNotification = true;
      // Reset flag after a delay
      setTimeout(() => {
        this.appOpenedFromNotification = false;
      }, 5000);
      // No navigation needed - just let the app open normally
    }
  }

  private navigateToCalendar(): void {
    // Import navigationRef dynamically to avoid circular dependencies
    import('../navigators/navigationRef').then(({navigationRef}) => {
      if (navigationRef.current) {
        (navigationRef.current as any).navigate('Main', {
          screen: 'Events',
        });
      }
    });
  }

  async scheduleMeetingReminders(events: GoogleEvent[]): Promise<void> {
    try {
      // Clear existing scheduled notifications
      await this.clearAllScheduledNotifications();

      const now = moment();
      const upcomingEvents = events.filter(event => {
        const eventStart = moment(event.start.dateTime || event.start.date);
        return eventStart.isAfter(now);
      });

      for (const event of upcomingEvents) {
        await this.scheduleEventReminder(event);
      }

      console.log(`Scheduled ${upcomingEvents.length} meeting reminders`);
    } catch (error) {
      console.error('Failed to schedule meeting reminders:', error);
    }
  }

  // Method to reschedule notifications for meetings that are now within 24 hours
  async rescheduleUpcomingReminders(): Promise<void> {
    try {
      console.log('🔄 Rescheduling upcoming meeting reminders...');

      const now = moment();
      const upcomingNotifications = this.scheduledNotifications.values();
      let rescheduledCount = 0;

      for (const notification of upcomingNotifications) {
        const reminderTime = moment(notification.scheduledTime);
        const hoursUntilMeeting = reminderTime.diff(now, 'hours');

        // If the meeting is now within 24 hours and we haven't scheduled it yet
        if (hoursUntilMeeting <= 24 && hoursUntilMeeting > 0) {
          console.log(
            `🔄 Rescheduling notification for "${notification.eventTitle}" (${hoursUntilMeeting} hours away)`,
          );

          const trigger = {
            type: 0, // TIMESTAMP
            timestamp: reminderTime.valueOf(),
          };

          await notifee.createTriggerNotification(
            {
              id: notification.id,
              title: 'Meeting Starting Soon! 🎤',
              body: `"${notification.eventTitle}" starts in 10 minutes. Ready to record?`,
              data: {
                type: 'meeting_reminder',
                eventId: notification.eventId,
                eventTitle: notification.eventTitle,
                action: 'navigate_to_recording',
              },
              android: {
                channelId: 'meeting-reminders',
                importance: AndroidImportance.HIGH,
                visibility: AndroidVisibility.PUBLIC,
                pressAction: {
                  id: 'default',
                },
                actions: [
                  {
                    title: 'Start Recording',
                    pressAction: {
                      id: 'start_recording',
                    },
                  },
                  {
                    title: 'View Calendar',
                    pressAction: {
                      id: 'view_calendar',
                    },
                  },
                ],
              },
            },
            trigger,
          );

          rescheduledCount++;
        }
      }

      console.log(`✅ Rescheduled ${rescheduledCount} meeting reminders`);
    } catch (error) {
      console.error('Failed to reschedule meeting reminders:', error);
    }
  }

  private async scheduleEventReminder(event: GoogleEvent): Promise<void> {
    try {
      const eventStart = moment(event.start.dateTime || event.start.date);
      const reminderTime = eventStart.clone().subtract(10, 'minutes');
      const now = moment();

      // Only schedule if reminder time is in the future
      if (reminderTime.isAfter(now)) {
        const notificationId = `meeting_${event.id}`;
        const hoursUntilMeeting = reminderTime.diff(now, 'hours');

        const scheduledNotification: ScheduledNotification = {
          id: notificationId,
          eventId: event.id,
          eventTitle: event.summary || 'Untitled Meeting',
          scheduledTime: reminderTime.valueOf(),
          isScheduled: true,
        };

        // Store the notification
        this.scheduledNotifications.set(notificationId, scheduledNotification);
        await this.saveScheduledNotifications();

        // Only schedule local notifications for meetings within 24 hours
        // For meetings further away, we'd need a backend service
        if (hoursUntilMeeting <= 24) {
          console.log(
            `📅 Scheduling local notification for meeting in ${hoursUntilMeeting} hours`,
          );

          // Use Notifee's scheduling for reliable background notifications
          const trigger = {
            type: 0, // TIMESTAMP
            timestamp: reminderTime.valueOf(),
          };

          await notifee.createTriggerNotification(
            {
              id: notificationId, // Use the same ID for tracking
              title: 'Meeting Starting Soon! 🎤',
              body: `"${event.summary}" starts in 10 minutes. Ready to record?`,
              data: {
                type: 'meeting_reminder',
                eventId: event.id,
                eventTitle: event.summary,
                action: 'navigate_to_recording',
              },
              android: {
                channelId: 'meeting-reminders',
                importance: AndroidImportance.HIGH,
                visibility: AndroidVisibility.PUBLIC,
                pressAction: {
                  id: 'default',
                },
                actions: [
                  {
                    title: 'Start Recording',
                    pressAction: {
                      id: 'start_recording',
                    },
                  },
                  {
                    title: 'View Calendar',
                    pressAction: {
                      id: 'view_calendar',
                    },
                  },
                ],
              },
            },
            trigger,
          );

          console.log(
            `✅ Local notification scheduled for "${
              event.summary
            }" at ${reminderTime.format('YYYY-MM-DD HH:mm')}`,
          );
        } else {
          console.log(
            `⏰ Meeting "${event.summary}" is ${hoursUntilMeeting} hours away - would need backend service for reliable notification`,
          );
          console.log(
            `💡 For now, we'll track it locally and reschedule when app opens next time`,
          );
        }
      }
    } catch (error) {
      console.error(
        `Failed to schedule reminder for event ${event.id}:`,
        error,
      );
    }
  }

  private navigateToRecording(event: GoogleEvent): void {
    import('../navigators/navigationRef').then(({navigationRef}) => {
      if (navigationRef.current) {
        (navigationRef.current as any).navigate('Main', {
          screen: 'Recording',
          params: {
            meetingEvent: event,
          },
        });
      }
    });
  }

  async showTestNotification(delay: number = 0): Promise<void> {
    try {
      console.log('Attempting to show test notification...');

      // Check if we have permission
      const settings = await notifee.getNotificationSettings();
      console.log('Notification settings:', settings);

      if (settings.authorizationStatus === 1) {
        // AUTHORIZED
        if (delay > 0) {
          console.log(`⏰ Scheduling test notification in ${delay}ms`);

          // Use Notifee's scheduling instead of setTimeout
          const trigger = {
            type: 0, // TIMESTAMP
            timestamp: Date.now() + delay,
          };

          await notifee.createTriggerNotification(
            {
              title: 'Test Notification 🔔',
              body: 'This is a test notification for meeting reminders!',
              data: {
                type: 'test',
                action: 'navigate_to_calendar',
              },
              android: {
                channelId: 'meeting-reminders',
                importance: AndroidImportance.HIGH,
                visibility: AndroidVisibility.PUBLIC,
                pressAction: {
                  id: 'default',
                },
              },
            },
            trigger,
          );
          console.log('✅ Test notification scheduled successfully');
        } else {
          await notifee.displayNotification({
            title: 'Test Notification 🔔',
            body: 'This is a test notification for meeting reminders!',
            data: {
              type: 'test',
              action: 'navigate_to_calendar',
            },
            android: {
              channelId: 'meeting-reminders',
              importance: AndroidImportance.HIGH,
              visibility: AndroidVisibility.PUBLIC,
              pressAction: {
                id: 'default',
              },
            },
          });
          console.log('✅ Test notification displayed successfully');
        }
      } else {
        console.log(
          '❌ Notification permission not granted:',
          settings.authorizationStatus,
        );
        // Fallback to alert
        Alert.alert(
          'Test Notification 🔔',
          'This is a test notification for meeting reminders!',
          [
            {
              text: 'View Calendar',
              onPress: () => this.navigateToCalendar(),
            },
            {
              text: 'OK',
              style: 'cancel',
            },
          ],
        );
      }
    } catch (error) {
      console.error('❌ Failed to show test notification:', error);
      // Fallback to alert if notification fails
      Alert.alert(
        'Test Notification 🔔',
        'This is a test notification for meeting reminders!',
        [
          {
            text: 'View Calendar',
            onPress: () => this.navigateToCalendar(),
          },
          {
            text: 'OK',
            style: 'cancel',
          },
        ],
      );
    }
  }

  private async loadScheduledNotifications(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('scheduled_notifications');
      if (stored) {
        const notifications: ScheduledNotification[] = JSON.parse(stored);
        this.scheduledNotifications = new Map(
          notifications.map(n => [n.id, n]),
        );
      }
    } catch (error) {
      console.error('Failed to load scheduled notifications:', error);
    }
  }

  private async saveScheduledNotifications(): Promise<void> {
    try {
      const notifications = Array.from(this.scheduledNotifications.values());
      await AsyncStorage.setItem(
        'scheduled_notifications',
        JSON.stringify(notifications),
      );
    } catch (error) {
      console.error('Failed to save scheduled notifications:', error);
    }
  }

  private async clearAllScheduledNotifications(): Promise<void> {
    this.scheduledNotifications.clear();
    await this.saveScheduledNotifications();
  }

  getScheduledNotifications(): ScheduledNotification[] {
    return Array.from(this.scheduledNotifications.values());
  }

  async cancelEventReminder(eventId: string): Promise<void> {
    const notificationId = `meeting_${eventId}`;

    // Cancel the scheduled notification
    await notifee.cancelNotification(notificationId);

    // Remove from our tracking
    this.scheduledNotifications.delete(notificationId);
    await this.saveScheduledNotifications();
  }

  // Check if app was opened from a notification (to prevent duplicate navigation)
  wasAppOpenedFromNotification(): boolean {
    return this.appOpenedFromNotification;
  }

  async showProcessingCompleteNotification(
    noteTitle: string,
    noteId: string,
  ): Promise<void> {
    try {
      console.log(
        '🎉 Showing processing complete notification for:',
        noteTitle,
      );

      // Check if we have permission
      const settings = await notifee.getNotificationSettings();

      if (settings.authorizationStatus === 1) {
        // AUTHORIZED
        await notifee.displayNotification({
          title: '🎉 Your Recording is Ready!',
          body: `"${noteTitle}" has finished processing. Tap to open the app!`,
          data: {
            type: 'processing_complete',
            noteId: noteId,
            noteTitle: noteTitle,
          },
          android: {
            channelId: 'meeting-reminders',
            importance: AndroidImportance.HIGH,
            visibility: AndroidVisibility.PUBLIC,
            pressAction: {
              id: 'default',
            },
          },
        });
        console.log(
          '✅ Processing complete notification displayed successfully',
        );
      } else {
        console.log(
          '❌ Notification permission not granted for processing complete notification',
        );
      }
    } catch (error) {
      console.error(
        '❌ Failed to show processing complete notification:',
        error,
      );
    }
  }
}

export default NotificationService.getInstance();
