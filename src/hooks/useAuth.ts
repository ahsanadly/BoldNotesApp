import {useState, useEffect} from 'react';
import {supabase} from '../lib/supabase';
import {Session} from '@supabase/supabase-js';
import {useDispatch} from 'react-redux';
import {setUser, logout} from '../store/slices/authSlice';
import * as Sentry from '@sentry/react-native';

interface AuthState {
  session: Session | null;
  loading: boolean;
  error: Error | null;
  initialized: boolean;
}

export const useAuth = () => {
  const [state, setState] = useState<AuthState>({
    session: null,
    loading: true,
    error: null,
    initialized: false,
  });
  const dispatch = useDispatch();

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        // Get initial session
        const {
          data: {session},
          error,
        } = await supabase.auth.getSession();

        if (!mounted) return;

        if (error) {
          setState(prev => ({
            ...prev,
            session: null,
            loading: false,
            error: new Error(error.message),
            initialized: true,
          }));
          return;
        }

        setState(prev => ({
          ...prev,
          session,
          loading: false,
          initialized: true,
        }));

        if (session?.user) {
          dispatch(
            setUser({
              email: session.user.email,
              id: session.user.id,
              name: session.user.user_metadata.name,
            }),
          );
          // Set user identity in Sentry
          Sentry.setUser({
            id: session.user.id,
            email: session.user.email,
            username: session.user.user_metadata.name,
          });
        }
      } catch (error) {
        if (!mounted) return;

        setState(prev => ({
          ...prev,
          session: null,
          loading: false,
          error:
            error instanceof Error
              ? error
              : new Error('Unknown error occurred'),
          initialized: true,
        }));
      }
    };

    // Initialize auth
    initializeAuth();

    // Listen for auth changes
    const {
      data: {subscription},
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      setState(prev => ({
        ...prev,
        session,
        loading: false,
      }));

      if (event === 'SIGNED_IN' && session?.user) {
        dispatch(
          setUser({
            email: session.user.email,
            id: session.user.id,
            name: session.user.user_metadata.name,
          }),
        );
        // Set user identity in Sentry
        Sentry.setUser({
          id: session.user.id,
          email: session.user.email,
          username: session.user.user_metadata.name,
        });
      } else if (event === 'SIGNED_OUT') {
        dispatch(logout());
        Sentry.setUser(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [dispatch]);

  // Only consider authenticated if we have both initialized and have a session
  const isAuthenticated = state.initialized && !!state.session;

  return {
    session: state.session,
    user: state.session?.user ?? null,
    loading: state.loading || !state.initialized,
    error: state.error,
    isAuthenticated,
  };
};
