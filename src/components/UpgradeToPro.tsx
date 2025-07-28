import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import React from 'react'
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import { useMarketingServiceHooks } from '../lib/useMarketingServiceHooks';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { useTranslation } from 'react-i18next';
import { FONTS } from '../constants/fonts';

const UpgradeToPro = ({totalRecordingsCreated, recordingLimit}: {totalRecordingsCreated: number, recordingLimit: number}) => {
  const { trackEvent } = useMarketingServiceHooks();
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
                        placement: 'RecordNote',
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
                  {totalRecordingsCreated >= recordingLimit ? (
                    <Text style={styles.badgeText}>
                      {t('upgrade_to_pro')}{' '}
                      <Icon name="crown" size={16} color="#FFFFFF" />
                    </Text>
                  ) : (
                    <Text style={styles.badgeText}>
                      {`${recordingLimit - totalRecordingsCreated} ${t('remaining')}`}
                    </Text>
                  )}
                </TouchableOpacity>
  )
}

export default UpgradeToPro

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