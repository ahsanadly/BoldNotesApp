import React, {useState} from 'react';
import {View, Text, Image, StyleSheet, Dimensions} from 'react-native';
import Carousel from 'react-native-reanimated-carousel';
import FirstImage from '../assets/Intro/Intro1.png';
import SecondImage from '../assets/Intro/Intro2.png';
import ThirdImage from '../assets/Intro/Intro3.png';
import {theme} from '../constants/THEME';
import SocialLoginButtons from './SocialLoginButtons';

const sliderData = [
  {
    id: 1,
    title:
      '✨ Automate meeting notes and lecture notes—without lifting a finger',
    description: 'Get crystal-clear notes—no typing, no stress',
    image: FirstImage,
  },
  {
    id: 2,
    title: '🔐 Your data stays yours. Privacy is built into everything we do ',
    description: 'Everything is encrypted and fully in your control.',
    image: SecondImage,
  },
  {
    id: 3,
    title:
      '💡 Save hours each week. Let AI take notes while you focus on what matters',
    description: 'Get crystal-clear notes—no typing, no stress',
    image: ThirdImage,
  },
];

const IntroSlider = () => {
  const {width: screenWidth} = Dimensions.get('window');
  const [activeIndex, setActiveIndex] = useState(0);

  const handleGoogleSignIn = () => {
    // Implement Google sign in logic
    console.log('Google sign in pressed');
  };

  const handleAppleSignIn = () => {
    // Implement Apple sign in logic
    console.log('Apple sign in pressed');
  };

  const handleSignUp = () => {
    // Navigate to sign up screen
    console.log('Sign up pressed');
  };

  const renderItem = ({item}) => {
    return (
      <View style={styles.slide}>
        <Image source={item.image} style={styles.image} resizeMode="contain" />
        <View style={styles.textContainer}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.description}>{item.description}</Text>
        </View>
      </View>
    );
  };

  const PaginationItem = ({index}) => {
    return (
      <View
        style={[
          styles.paginationDot,
          index === activeIndex && styles.paginationDotActive,
        ]}
      />
    );
  };

  return (
    <View style={styles.container}>
      <Carousel
        width={screenWidth}
        height={550}
        data={sliderData}
        renderItem={renderItem}
        loop={true}
        autoPlay={true}
        autoPlayInterval={3000}
        scrollAnimationDuration={800}
        mode="parallax"
        modeConfig={{
          parallaxScrollingScale: 0.9,
          parallaxScrollingOffset: 50,
        }}
        onSnapToItem={index => setActiveIndex(index)}
        style={styles.carousel}
      />

      <View style={styles.paginationContainer}>
        {sliderData.map((_, index) => (
          <PaginationItem key={index} index={index} />
        ))}
      </View>

      <SocialLoginButtons
        onGooglePress={handleGoogleSignIn}
        onApplePress={handleAppleSignIn}
        onSignUpPress={handleSignUp}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carousel: {
    width: '100%',
    alignSelf: 'center',
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 10,
  },
  image: {
    width: '100%',
    height: 500,
    marginBottom: 10,
    alignSelf: 'center',
  },
  textContainer: {
    width: '100%',
    alignItems: 'center',
    // marginTop: -40,
  },
  title: {
    fontSize: 18,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 20,
    width: '100%',
    paddingHorizontal: 5,
  },
  description: {
    fontSize: 12,
    textAlign: 'center',
    color: theme.text.primary,
    width: '100%',
    paddingHorizontal: 5,
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 10,
    width: '100%',
  },
  paginationDot: {
    width: 51,
    height: 2,
    borderRadius: 4,
    marginHorizontal: 4,
    backgroundColor: 'rgba(41, 46, 62, 0.17)',
  },
  paginationDotActive: {
    backgroundColor: '#262A3A',
  },
});

export default IntroSlider;
