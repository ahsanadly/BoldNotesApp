import React from 'react';
import {View, StyleSheet} from 'react-native';
import IntroSlider from '../components/IntroSlider';

const IntroScreen = () => {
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
