import * as Sentry from '@sentry/react-native';
import Superwall from '@superwall/react-native-superwall';
import React from 'react';
import {useTranslation} from 'react-i18next';
import {StyleSheet, Text, TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useSelector} from 'react-redux';
import {FONTS} from '../constants/fonts';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {RootState} from '../store';

const UpgradeToPro = ({
  totalRecordingsCreated,
  recordingLimit,
  isTrialEnabled,
}: {
  totalRecordingsCreated: number;
  recordingLimit: number;
  isTrialEnabled: boolean;
}) => {
  const {trackEvent} = useMarketingServiceHooks();
  const user = useSelector((state: RootState) => state.auth.user);
  const {t} = useTranslation();

  return (
    <TouchableOpacity
      style={styles.recordingBadge}
      onPress={async () => {
        try {
          trackEvent('subscription_viewed', {
            user_id: user?.id,
          });
          await Superwall.shared.register({
            placement: 'NotesListScreen',
          });
        } catch (error) {
          console.error('Error opening paywall:', error);
          Sentry.captureException(error, {
            tags: {
              component: 'notes-list',
              action: 'open-paywall-from-badge',
            },
          });
        }
      }}>
      {isTrialEnabled ? (
        <Text style={styles.badgeText}>
          {t('upgrade_to_pro')} <Icon name="crown" size={16} color="#FFFFFF" />
        </Text>
      ) : (
        <Text style={styles.badgeText}>
          {`${recordingLimit - totalRecordingsCreated} ${t('remaining')}`}
        </Text>
      )}
      {/* <Text style={styles.badgeText}>
        {t('upgrade_to_pro')} <Icon name="crown" size={16} color="#FFFFFF" />
      </Text> */}
      {/* ) : (
                    <Text style={styles.badgeText}>
                      {`${recordingLimit - totalRecordingsCreated} ${t('remaining')}`}
                    </Text>
                  )} */}
    </TouchableOpacity>
  );
};

export default UpgradeToPro;

const styles = StyleSheet.create({
  recordingBadge: {
    backgroundColor: '#212636',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
  },
});
