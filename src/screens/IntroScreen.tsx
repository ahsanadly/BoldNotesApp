import React, { useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { usePostHog } from 'posthog-react-native';
import IntroSlider from '../components/IntroSlider';
import { setAppInstalled } from '../store/slices/settingsSlice';
import { RootState } from '../store';

const IntroScreen = () => {
  const posthog = usePostHog();
  const dispatch = useDispatch();
  const appInstalled = useSelector(
    (state: RootState) => state.settings.appInstalled,
  );

  useEffect(() => {
    if (!appInstalled) {
      posthog.capture('app_installed', {
        timestamp: new Date().toISOString(),
        platform: Platform.OS,
      });

      dispatch(setAppInstalled(true));
    }
  }, [appInstalled, posthog, dispatch]);

  return (
    <View style={styles.container}>
      <IntroSlider />
    </View>
  );
};

export default IntroScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
});
