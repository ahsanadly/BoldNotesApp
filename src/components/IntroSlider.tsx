import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  Alert,
  Platform,
} from 'react-native';
import Carousel from 'react-native-reanimated-carousel';
import FirstImage from '../assets/Intro/Intro1.png';
import SecondImage from '../assets/Intro/Intro2.png';
import ThirdImage from '../assets/Intro/Intro3.png';
import {theme} from '../constants/THEME';
import SocialLoginButtons from './SocialLoginButtons';
import {supabase} from '../lib/supabase';
import {
  useNavigation,
  NavigationProp,
  ParamListBase,
} from '@react-navigation/native';
import {useDispatch} from 'react-redux';
import {setUser} from '../store/slices/authSlice';
import {appleAuth} from '@invertase/react-native-apple-authentication';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import * as Sentry from '@sentry/react-native';
import {authorize} from 'react-native-app-auth';
import * as RNLocalize from 'react-native-localize';
import {useFeatureFlag, usePostHog} from 'posthog-react-native';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import Logo from '../assets/Logo/Logo.png';
import {FONTS} from '../constants/fonts';
import appsFlyer from 'react-native-appsflyer';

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

const PaginationItem = ({
  index,
  activeIndex,
}: {
  index: number;
  activeIndex: number;
}) => {
  return (
    <View
      style={[
        styles.paginationDot,
        index === activeIndex && styles.paginationDotActive,
      ]}
    />
  );
};

const config = {
  issuer: 'https://accounts.google.com',
  clientId:
    '215714373326-o12tbmv9gqmt50dud0rlrr80g17qgau8.apps.googleusercontent.com',
  redirectUrl: 'com.boldnotes.app:/oauthredirect',
  scopes: ['openid', 'profile', 'email'],
  useNonce: false, // ✅ explicitly disable
};

const IntroSlider = () => {
  const {width: screenWidth, height: screenHeight} = Dimensions.get('window');
  const [activeIndex, setActiveIndex] = useState(0);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [dimensions, setDimensions] = useState({
    width: screenWidth,
    height: screenHeight,
  });
  const [carouselReady, setCarouselReady] = useState(false);
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const dispatch = useDispatch();
  const {identifyUser} = useMarketingServiceHooks();
  const carouselRef = useRef<any>(null);
  const posthog = usePostHog();

  useEffect(() => {
    // Set a flag to indicate the component is mounted
    setCarouselReady(true);

    let autoPlayTimer;

    // Reset the carousel when the component mounts
    if (carouselRef.current) {
      carouselRef.current?.scrollTo({index: 0, animated: false});
      setActiveIndex(0);
    }

    // Add event listener for dimension changes
    const dimensionsListener = Dimensions.addEventListener('change', () => {
      setDimensions({
        width: Dimensions.get('window').width,
        height: Dimensions.get('window').height,
      });
    });

    // Force a layout calculation after component mounts
    const layoutTimer = setTimeout(() => {
      setDimensions({
        width: Dimensions.get('window').width,
        height: Dimensions.get('window').height,
      });
    }, 100);

    // Clean up function to clear any timers when component unmounts
    return () => {
      setCarouselReady(false);
      if (autoPlayTimer) {
        clearTimeout(autoPlayTimer);
      }
      if (layoutTimer) {
        clearTimeout(layoutTimer);
      }
      dimensionsListener.remove();
    };
  }, []);

  // useEffect(() => {
  //   initializeCustomerIO();
  // }, [initializeCustomerIO]);

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      posthog.capture('auth_started', {
        provider: 'google',
      });
      appsFlyer.logEvent('af_auth_started', {
        provider: 'google',
      });
      AppEventsLogger.logEvent('auth_started', {
        provider: 'google',
      });
      const authState = await authorize(config);
      const {idToken} = authState;
      const {data, error} = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      if (error) {
        console.error('Supabase login failed', error);
        // Alert.alert('Login Error', error.message);
        Sentry.captureException(error, {
          tags: {component: 'auth', method: 'google-id-token'},
        });
        return;
      }

      if (data?.user) {
        const user = data.user;
        const locales = RNLocalize.getLocales();
        const language = locales[0]?.languageTag;
        const country = RNLocalize.getCountry();
        posthog.capture('auth_completed', {
          provider: 'google',
          email: user.email || '',
          signup_date: user.created_at,
        });
        appsFlyer.logEvent('af_auth_completed', {
          provider: 'google',
          email: user.email || '',
          signup_date: user.created_at,
        });
        AppEventsLogger.logEvent('auth_completed', {
          provider: 'google',
          email: user.email || '',
          signup_date: user.created_at,
        });

        identifyUser(user.id, {
          email: user.email,
          name: user.user_metadata?.name,
          accountType: 'google',
          signup_date: user.created_at,
          last_login: user.last_sign_in_at,
          device_type: Platform.OS,
          location: country,
          language: language,
        });

        Sentry.setUser({
          id: user.id,
          email: user.email,
          username: user.user_metadata?.name,
        });

        dispatch(
          setUser({
            email: user.email,
            id: user.id,
            name: user.user_metadata?.name,
          }),
        );
      }
    } catch (error) {
      setGoogleLoading(false);
      console.error('Google sign-in failed', error);
      Sentry.captureException(error, {
        tags: {component: 'auth', method: 'authorize-failure'},
      });
      // Alert.alert('Error', 'Google sign-in failed');
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setAppleLoading(true);
      posthog.capture('auth_started', {
        provider: 'apple',
      });
      appsFlyer.logEvent('af_auth_started', {
        provider: 'apple',
      });
      AppEventsLogger.logEvent('auth_started', {
        provider: 'apple',
      });
      // Track Apple sign-in attempt
      Sentry.addBreadcrumb({
        category: 'auth',
        message: 'Apple sign-in initiated',
        level: 'info',
      });

      if (Platform.OS === 'ios') {
        if (!appleAuth.isSupported) {
          Alert.alert('Error', 'Apple Sign In is not supported on this device');
          return;
        }
        const appleAuthRequestResponse = await appleAuth.performRequest({
          requestedOperation: appleAuth.Operation.LOGIN,
          requestedScopes: [appleAuth.Scope.FULL_NAME, appleAuth.Scope.EMAIL],
        });
        if (!appleAuthRequestResponse.identityToken) {
          console.log('User cancelled Apple Sign In');
          return;
        }
        const {identityToken, nonce} = appleAuthRequestResponse;
        if (identityToken) {
          const {data, error} = await supabase.auth.signInWithIdToken({
            provider: 'apple',
            token: identityToken,
            nonce: nonce,
          });
          if (error) {
            console.error('Supabase sign in error:', error);
            Sentry.captureException(error, {
              tags: {
                component: 'intro-slider',
                action: 'apple-sign-in',
              },
            });
            throw error;
          }
          if (data.user) {
            const user = data.user;
            const locales = RNLocalize.getLocales();
            const language = locales[0]?.languageTag;
            const country = RNLocalize.getCountry();

            posthog.capture('auth_completed', {
              provider: 'apple',
              email: user.email || '',
              signup_date: user.created_at,
            });
            appsFlyer.logEvent('af_auth_completed', {
              provider: 'apple',
              email: user.email || '',
              signup_date: user.created_at,
            });
            AppEventsLogger.logEvent('auth_completed', {
              provider: 'apple',
              email: user.email || '',
              signup_date: user.created_at,
            });

            identifyUser(user.id, {
              email: user.email,
              name: user.user_metadata?.name,
              accountType: 'apple',
              signup_date: user.created_at,
              last_login: user.last_sign_in_at,
              device_type: Platform.OS,
              location: country,
              language: language,
            });

            // Set user identity in Sentry
            Sentry.setUser({
              id: data.user.id,
              email: data.user.email,
              username: data.user.user_metadata.name,
            });

            dispatch(
              setUser({
                email: data.user.email,
                id: data.user.id,
                name: data.user.user_metadata.name,
              }),
            );
          }
        }
      }
    } catch (error: any) {
      console.error('Apple sign in error:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'intro-slider',
          action: 'apple-sign-in',
        },
      });

      // if (Platform.OS === 'ios' && error.code === '1000') {
      //   console.log('User cancelled the sign-in flow');
      // } else {
      //   Alert.alert(
      //     'Authentication Error',
      //     'There was a problem signing in with Apple. Please try again later.',
      //     [
      //       {
      //         text: 'Try Again',
      //         onPress: () => handleAppleSignIn(),
      //       },
      //       {
      //         text: 'Cancel',
      //         style: 'cancel',
      //       },
      //     ],
      //   );
      // }
    } finally {
      setAppleLoading(false);
    }
  };

  const handleSignUp = () => {
    try {
      navigation.navigate('Signup' as never);
    } catch (error) {
      console.error('Error navigating to signup:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'intro-slider',
          action: 'navigate-to-signup',
        },
      });
    }
  };

  const renderItem = ({item, index}: {item: any; index: number}) => {
    return (
      <View style={styles.slide}>
        <Image
          source={item.image}
          style={[styles.image, {marginTop: index === 1 ? -70 : 0}]}
          resizeMode="contain"
          onLoad={() => {
            // Force re-render when images load
            if (carouselRef.current) {
              setDimensions({...dimensions});
            }
          }}
        />
        <View
          style={[
            styles.textContainer,
            {marginTop: index === 0 || index === 2 ? -60 : 0},
          ]}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.description}>{item.description}</Text>
        </View>
      </View>
    );
  };

  const showSignUp = useFeatureFlag('basic-email-authentication');
  return (
    <View
      style={styles.container}
      onLayout={() => {
        // Force update when container layout is calculated
        setDimensions({
          width: Dimensions.get('window').width,
          height: Dimensions.get('window').height,
        });
      }}>
      <View style={styles.logoContainer}>
        <Image source={Logo} style={styles.logoImage} />
        <Text style={styles.logoText}>Bold Notes</Text>
      </View>
      {carouselReady && (
        <Carousel
          ref={carouselRef}
          width={dimensions.width + 20}
          height={dimensions.height * 0.6}
          data={sliderData}
          renderItem={renderItem}
          loop={true}
          autoPlay={false}
          autoPlayInterval={3000}
          scrollAnimationDuration={800}
          mode="parallax"
          modeConfig={{
            parallaxScrollingScale: 0.9,
            parallaxScrollingOffset: 50,
          }}
          onSnapToItem={index => setActiveIndex(index)}
          style={[styles.carousel, {width: dimensions.width}]}
          enabled={true}
          // @ts-ignore
          panGestureHandlerProps={{
            activeOffsetX: [-10, 10],
          }}
          onProgressChange={() => {
            // This can help with rendering updates
          }}
          onScrollEnd={() => {
            // This helps stabilize the carousel after scrolling
          }}
        />
      )}

      {/* <View style={styles.paginationContainer}>
        {sliderData.map((_, index) => (
          <PaginationItem key={index} index={index} activeIndex={activeIndex} />
        ))}
      </View> */}

      <SocialLoginButtons
        onGooglePress={handleGoogleSignIn}
        onApplePress={handleAppleSignIn}
        onSignUpPress={handleSignUp}
        googleLoading={googleLoading}
        appleLoading={appleLoading}
        showSignUp={showSignUp}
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
    height: '100%',
    marginBottom: 10,
    alignSelf: 'center',
  },
  textContainer: {
    width: '100%',
    alignItems: 'center',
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
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 50,
    gap: 8,
  },
  logoImage: {
    width: 30,
    height: 30,
    resizeMode: 'contain',
  },
  logoText: {
    fontSize: 18,
    color: '#000000',
    fontFamily: FONTS.MANROPE.BOLD,
  },
});

export default IntroSlider;
