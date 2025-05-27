import React from 'react';
import {View, StyleSheet, StatusBar, ViewProps} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
// import RevenueCatUI from 'react-native-purchases-ui';
import Toast from 'react-native-toast-message';

interface ScreenProps extends ViewProps {
  children: React.ReactNode;
  unsafe?: boolean; // Set to true if you don't want SafeAreaView
  useGradient?: boolean; // Set to false if you don't want the gradient
}

const Screen: React.FC<ScreenProps> = ({
  children,
  style,
  useGradient = true,
  ...props
}) => {
  const Container = View;

  return (
    <Container style={[styles.container, style]} {...props}>
      <StatusBar backgroundColor="#FEFEFE" barStyle="dark-content" />

      {/* {useGradient && (
        <LinearGradient
          colors={[
            'rgba(240, 255, 105, 0.1)', // Yellow at 10% opacity
            'rgba(165, 196, 241, 0.1)', // Blue at 10% opacity
            'rgba(52, 168, 83, 0.1)', // Green at 10% opacity
          ]}
          start={{x: 1, y: 0}} // top-right
          end={{x: 0, y: 1}} // bottom-left
          style={styles.backgroundGradient}
        />
      )} */}
      {/* <RevenueCatUI.Paywall
        onDismiss={() => {
          // Dismiss the paywall, i.e. remove the view, navigate to another screen, etc.
          // Will be called when the close button is pressed (if enabled) or when a purchase succeeds.
        }}
        onPurchaseCompleted={() => {
          console.log('Purchase completed');
        }}
      /> */}
      <View style={styles.contentContainer}>{children}</View>
    </Container>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEFEFE', // Light background base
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
