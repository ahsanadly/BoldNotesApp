import {appleAuth} from '@invertase/react-native-apple-authentication';
import {
  NavigationProp,
  ParamListBase,
  useNavigation,
} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import {useFeatureFlag, usePostHog} from 'posthog-react-native';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {authorize} from 'react-native-app-auth';
import * as RNLocalize from 'react-native-localize';
import Carousel from 'react-native-reanimated-carousel';
import {useDispatch} from 'react-redux';
import FirstImage from '../assets/Intro/Intro1.png';
import SecondImage from '../assets/Intro/Intro2.png';
import ThirdImage from '../assets/Intro/Intro3.png';
import FourthImage from '../assets/Intro/Intro4.png';
import Logo from '../assets/Logo/Logo.png';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import {supabase} from '../lib/supabase';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {setGoogleTokens, setUser} from '../store/slices/authSlice';
import SocialLoginButtons from './SocialLoginButtons';

// Memoize slider data to prevent recreation
const sliderData = [
  {
    id: 0,
    title: 'Seamlessly record and transcribe meetings and lectures',
    description: 'Instant & accurate transcriptions and AI summaries',
    image: FirstImage,
  },
  {
    id: 1,
    title: 'Your data stays yours. Privacy is built into everything we do ',
    description: 'All bold notes are encrypted and fully in your control.',
    image: SecondImage,
  },
  {
    id: 2,
    title: 'Never write your own notes again!',
    description: 'Focus on conversations, not on taking notes.',
    image: ThirdImage,
  },
  {
    id: 3,
    title: 'Share important notes with coworkers and friends',
    description: 'Easily share any note with anyone.',
    image: FourthImage,
  },
];

const PaginationItem = React.memo(
  ({index, activeIndex}: {index: number; activeIndex: number}) => {
    return (
      <View
        style={[
          styles.paginationDot,
          index === activeIndex && styles.paginationDotActive,
        ]}
      />
    );
  },
);

const config = {
  issuer: 'https://accounts.google.com',
  clientId:
    '215714373326-o12tbmv9gqmt50dud0rlrr80g17qgau8.apps.googleusercontent.com',
  redirectUrl: 'com.boldnotes.app:/oauthredirect',
  scopes: [
    'openid',
    'profile',
    'email',
    'https://www.googleapis.com/auth/calendar.readonly', // Google Calendar
    // Additional scope that might be needed for access token
    'https://www.googleapis.com/auth/calendar.events.readonly',
  ],
  useNonce: false,
  additionalParameters: {
    access_type: 'offline',
    prompt: 'consent',
  },
};

const IntroSlider = () => {
  const {width: screenWidth, height: screenHeight} = Dimensions.get('window');
  const [activeIndex, setActiveIndex] = useState(0);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [carouselReady, setCarouselReady] = useState(false);
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const dispatch = useDispatch();
  const {identifyUser} = useMarketingServiceHooks();
  const carouselRef = useRef<any>(null);
  const posthog = usePostHog();
  const dimensionsListenerRef = useRef<any>(null);
  const layoutTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Memoize dimensions to prevent unnecessary re-renders
  const dimensions = useMemo(
    () => ({
      width: screenWidth,
      height: screenHeight,
    }),
    [screenWidth, screenHeight],
  );

  // Debounced dimension update function
  const updateDimensions = useCallback(() => {
    if (layoutTimerRef.current) {
      clearTimeout(layoutTimerRef.current);
    }
    layoutTimerRef.current = setTimeout(() => {
      // Only update if dimensions actually changed
      const newWidth = Dimensions.get('window').width;
      const newHeight = Dimensions.get('window').height;
      if (newWidth !== dimensions.width || newHeight !== dimensions.height) {
        // Force re-render by updating carousel ready state
        setCarouselReady(false);
        setTimeout(() => setCarouselReady(true), 50);
      }
    }, 100);
  }, [dimensions.width, dimensions.height]);

  useEffect(() => {
    setCarouselReady(true);

    // Add event listener for dimension changes with proper cleanup
    dimensionsListenerRef.current = Dimensions.addEventListener(
      'change',
      updateDimensions,
    );

    // Clean up function
    return () => {
      if (dimensionsListenerRef.current) {
        dimensionsListenerRef.current.remove();
        dimensionsListenerRef.current = null;
      }
      if (layoutTimerRef.current) {
        clearTimeout(layoutTimerRef.current);
        layoutTimerRef.current = null;
      }
      setCarouselReady(false);
    };
  }, [updateDimensions]);

  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      posthog.capture('auth_started', {
        provider: 'google',
      });
      const authState = await authorize(config);
      const {idToken, accessToken, accessTokenExpirationDate, refreshToken} =
        authState as any;

      console.log('Google OAuth response:', {
        hasIdToken: !!idToken,
        hasAccessToken: !!accessToken,
        accessTokenLength: accessToken?.length,
      });

      // Save the Google access token to Redux for calendar access
      if (accessToken) {
        console.log('Saving Google access token to Redux');
        const expiresAt = accessTokenExpirationDate
          ? new Date(accessTokenExpirationDate).getTime()
          : null;
        dispatch(
          setGoogleTokens({
            accessToken,
            refreshToken: refreshToken ?? null,
            expiresAt,
          }),
        );
      } else {
        console.log('No access token received from Google OAuth');
      }

      const {data, error} = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      if (error) {
        console.error('Supabase login failed', error);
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
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setAppleLoading(true);
      posthog.capture('auth_started', {
        provider: 'apple',
      });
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
            console.log('Supabase sign in error:', error);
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
      // Handle error silently for user cancellation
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

  // Memoize render item to prevent recreation
  const renderItem = useCallback(
    ({item, index}: {item: any; index: number}) => {
      return (
        <View style={styles.slide}>
          <Image
            source={item.image}
            style={[styles.image]}
            resizeMode="contain"
            // Remove onLoad callback to prevent excessive re-renders
          />
          <View style={[styles.textContainer, {marginTop: 20}]}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        </View>
      );
    },
    [],
  );

  const showSignUp = useFeatureFlag('basic-email-authentication');

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Image source={Logo} style={styles.logoImage} />
        <Text style={styles.logoText}>Bold Notes</Text>
      </View>
      {carouselReady && (
        <Carousel
          ref={carouselRef}
          width={dimensions.width + 20}
          height={dimensions.height - 350}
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
          onSnapToItem={setActiveIndex}
          style={[styles.carousel, {width: dimensions.width}]}
          enabled={true}
        />
      )}

      <View style={styles.paginationContainer}>
        {sliderData.map((_, index) => (
          <PaginationItem key={index} index={index} activeIndex={activeIndex} />
        ))}
      </View>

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
    width: 379,
    height: 448,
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
    width: '100%',
    marginTop: -20,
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
    marginTop: 30,
    gap: 8,
    marginBottom: -15,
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
