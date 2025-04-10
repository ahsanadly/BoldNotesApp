import React from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ViewProps,
} from 'react-native';
import {theme} from '../constants/THEME';

interface ScreenProps extends ViewProps {
  children: React.ReactNode;
  unsafe?: boolean; // Set to true if you don't want SafeAreaView
}

const Screen: React.FC<ScreenProps> = ({
  children,
  style,
  unsafe = false,
  ...props
}) => {
  const Container = View;

  return (
    <Container style={[styles.container, style]} {...props}>
      <StatusBar backgroundColor="#34A853" barStyle="dark-content" />
      {children}
    </Container>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#34A85305',
  },
});

export default Screen;
