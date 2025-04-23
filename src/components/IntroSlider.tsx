import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Dimensions,
  Alert,
  Platform,
  Linking,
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
import {useCustomerIO} from '../lib/customerio';
import * as Sentry from '@sentry/react-native';
import {authorize} from 'react-native-app-auth';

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

const config = {
  issuer: 'https://accounts.google.com',
  clientId:
    '215714373326-o12tbmv9gqmt50dud0rlrr80g17qgau8.apps.googleusercontent.com',
  redirectUrl: 'com.boldnotes.app:/oauthredirect',
  scopes: ['openid', 'profile', 'email'],
  useNonce: false, // ✅ explicitly disable
};

const IntroSlider = () => {
  const {width: screenWidth} = Dimensions.get('window');
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dimensions, setDimensions] = useState({width: screenWidth});
  const [carouselReady, setCarouselReady] = useState(false);
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const dispatch = useDispatch();
  const {initializeCustomerIO, identifyUser} = useCustomerIO();

  // Add a ref to control the carousel
  const carouselRef = useRef(null);

  // Add this useEffect to handle component unmounting and remounting
  useEffect(() => {
    // Set a flag to indicate the component is mounted
    setCarouselReady(true);

    let autoPlayTimer;

    // Reset the carousel when the component mounts
    if (carouselRef.current) {
      carouselRef.current.scrollTo({index: 0, animated: false});
      setActiveIndex(0);
    }

    // Add event listener for dimension changes
    const dimensionsListener = Dimensions.addEventListener('change', () => {
      setDimensions({width: Dimensions.get('window').width});
    });

    // Force a layout calculation after component mounts
    const layoutTimer = setTimeout(() => {
      setDimensions({width: Dimensions.get('window').width});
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

  // In your App.js or similar main component
  // useEffect(() => {
  //   try {
  //     initializeCustomerIO();

  //     const handleDeepLink = async (url: string) => {
  //       console.log('🔗 Deep link received:', url);

  //       // Track deep link received
  //       Sentry.addBreadcrumb({
  //         category: 'deep-link',
  //         message: 'Deep link received',
  //         level: 'info',
  //         data: {url},
  //       });

  //       if (!url || !url.startsWith('boldnotes://')) return;

  //       try {
  //         const hasFragment = url.includes('#');
  //         const fragment = hasFragment ? url.split('#')[1] : '';
  //         const params = new URLSearchParams(fragment);

  //         const accessToken = params.get('access_token');
  //         const refreshToken = params.get('refresh_token');

  //         if (accessToken) {
  //           const {data, error} = await supabase.auth.setSession({
  //             access_token: accessToken,
  //             refresh_token: refreshToken || '',
  //           });

  //           if (error) {
  //             console.error('Error setting session:', error);
  //             Sentry.captureException(error, {
  //               tags: {
  //                 component: 'intro-slider',
  //                 action: 'set-session',
  //               },
  //               extra: {
  //                 url,
  //               },
  //             });
  //             return;
  //           }

  //           console.log('🚀 ~ handleDeepLink ~ data.session:', data.session);
  //           if (data.session) {
  //             identifyUser(data.session.user.id, {
  //               email: data.session.user.email,
  //               name: data.session.user.user_metadata.name,
  //               accountType: 'google',
  //             });

  //             // Set user identity in Sentry
  //             Sentry.setUser({
  //               id: data.session.user.id,
  //               email: data.session.user.email,
  //               username: data.session.user.user_metadata.name,
  //             });

  //             dispatch(
  //               setUser({
  //                 email: data.session.user.email,
  //                 id: data.session.user.id,
  //                 name: data.session.user.user_metadata.name,
  //               }),
  //             );
  //           }

  //           return;
  //         }

  //         // Fallback to checking for ?code= (for some setups)
  //         const urlObj = new URL(url);
  //         const code = urlObj.searchParams.get('code');
  //         if (code) {
  //           const {data, error} = await supabase.auth.exchangeCodeForSession(
  //             code,
  //           );

  //           if (error) {
  //             console.error('Error exchanging code for session:', error);
  //             Sentry.captureException(error, {
  //               tags: {
  //                 component: 'intro-slider',
  //                 action: 'exchange-code',
  //               },
  //               extra: {
  //                 url,
  //                 code,
  //               },
  //             });
  //             return;
  //           }

  //           if (data.session) {
  //             identifyUser(data.session.user.id, {
  //               email: data.session.user.email,
  //               name: data.session.user.user_metadata.name,
  //               accountType: 'google',
  //             });

  //             // Set user identity in Sentry
  //             Sentry.setUser({
  //               id: data.session.user.id,
  //               email: data.session.user.email,
  //               username: data.session.user.user_metadata.name,
  //             });

  //             dispatch(
  //               setUser({
  //                 email: data.session.user.email,
  //                 id: data.session.user.id,
  //                 name: data.session.user.user_metadata.name,
  //               }),
  //             );
  //           }
  //         }
  //       } catch (error) {
  //         console.error('❌ Error processing deep link:', error);
  //         Sentry.captureException(error, {
  //           tags: {
  //             component: 'intro-slider',
  //             action: 'process-deep-link',
  //           },
  //           extra: {
  //             url,
  //           },
  //         });
  //       }
  //     };

  //     // Handle deep links when app is already open
  //     const subscription = Linking.addEventListener('url', ({url}) => {
  //       handleDeepLink(url);
  //     });

  //     // Handle deep links when app is opened from a link
  //     Linking.getInitialURL().then(url => {
  //       if (url) handleDeepLink(url);
  //     });

  //     return () => {
  //       subscription.remove();
  //     };
  //   } catch (error) {
  //     console.error('Error setting up deep link handling:', error);
  //     Sentry.captureException(error, {
  //       tags: {
  //         component: 'intro-slider',
  //         action: 'setup-deep-links',
  //       },
  //     });
  //   }
  // }, [dispatch, initializeCustomerIO, identifyUser]);

  useEffect(() => {
    initializeCustomerIO();
  }, [initializeCustomerIO]);

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      const authState = await authorize(config);
      const {idToken} = authState;
      const {data, error} = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      if (error) {
        console.error('Supabase login failed', error);
        Alert.alert('Login Error', error.message);
        Sentry.captureException(error, {
          tags: {component: 'auth', method: 'google-id-token'},
        });
        return;
      }

      if (data?.user) {
        const user = data.user;
        console.log('✅ Supabase user:', user);

        // Optionally set identity
        identifyUser(user.id, {
          email: user.email,
          name: user.user_metadata?.name,
          accountType: 'google',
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
      setLoading(false);
      console.error('Google sign-in failed', error);
      Sentry.captureException(error, {
        tags: {component: 'auth', method: 'authorize-failure'},
      });
      Alert.alert('Error', 'Google sign-in failed');
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setLoading(true);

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
            identifyUser(data.user.id, {
              email: data.user.email,
              name: data.user.user_metadata.name,
              accountType: 'apple',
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
    } catch (error) {
      console.error('Apple sign in error:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'intro-slider',
          action: 'apple-sign-in',
        },
      });

      if (Platform.OS === 'ios' && error.code === '1000') {
        console.log('User cancelled the sign-in flow');
      } else {
        Alert.alert(
          'Authentication Error',
          'There was a problem signing in with Apple. Please try again later.',
          [
            {
              text: 'Try Again',
              onPress: () => handleAppleSignIn(),
            },
            {
              text: 'Cancel',
              style: 'cancel',
            },
          ],
        );
      }
    } finally {
      setLoading(false);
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

  const renderItem = ({item}) => {
    return (
      <View style={styles.slide}>
        <Image
          source={item.image}
          style={styles.image}
          resizeMode="contain"
          onLoad={() => {
            // Force re-render when images load
            if (carouselRef.current) {
              setDimensions({...dimensions});
            }
          }}
        />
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
    <View
      style={styles.container}
      onLayout={() => {
        // Force update when container layout is calculated
        setDimensions({width: Dimensions.get('window').width});
      }}>
      {carouselReady && (
        <Carousel
          ref={carouselRef}
          width={dimensions.width}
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
          style={[styles.carousel, {width: dimensions.width}]}
          enabled={true}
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

      <View style={styles.paginationContainer}>
        {sliderData.map((_, index) => (
          <PaginationItem key={index} index={index} />
        ))}
      </View>

      <SocialLoginButtons
        onGooglePress={handleGoogleSignIn}
        onApplePress={handleAppleSignIn}
        onSignUpPress={handleSignUp}
        loading={loading}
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
