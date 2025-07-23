import React from 'react';
import { View, StyleSheet, StatusBar, ViewProps } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
// import RevenueCatUI from 'react-native-purchases-ui';
import Toast from 'react-native-toast-message';
import { POSTHOG_API_KEY, POSTHOG_HOST } from '../constants/API_KEYS';
import { PostHogProvider } from 'posthog-react-native';

interface ScreenProps extends ViewProps {
  children: React.ReactNode;
  unsafe?: boolean; // Set to true if you don't want SafeAreaView
  useGradient?: boolean; // Set to false if you don't want the gradient
}

const Screen: React.FC<ScreenProps> = ({ children, style, ...props }) => {
  const Container = View;

  return (
    <Container style={[styles.container, style]} {...props}>
      <StatusBar backgroundColor="#FEFEFE" barStyle="dark-content" />
      <View style={styles.contentContainer}>{children}</View>
    </Container>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA', // Light background base
  },
  backgroundGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  contentContainer: {
    flex: 1,
    zIndex: 1,
  },
});

export default Screen;
