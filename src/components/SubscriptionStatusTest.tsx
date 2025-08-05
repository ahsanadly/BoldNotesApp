import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {useSubscription} from '../hooks/useSubscription';
import {useSelector} from 'react-redux';
import {RootState} from '../store';

export const SubscriptionStatusTest: React.FC = () => {
  const {isSubscribed, status, loading, error, refresh} = useSubscription();
  const {user} = useSelector((state: RootState) => state.auth);

  if (!user?.email) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>No user logged in</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Subscription Status Test</Text>

      <View style={styles.infoContainer}>
        <Text style={styles.label}>User Email:</Text>
        <Text style={styles.value}>{user.email}</Text>
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.label}>Loading:</Text>
        <Text style={styles.value}>{loading ? 'Yes' : 'No'}</Text>
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.label}>Is Subscribed:</Text>
        <Text style={[styles.value, {color: isSubscribed ? 'green' : 'red'}]}>
          {isSubscribed ? 'Yes' : 'No'}
        </Text>
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.label}>Status:</Text>
        <Text style={styles.value}>{status?.toString() || 'Unknown'}</Text>
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.label}>Error:</Text>
          <Text style={styles.errorText}>{error.message}</Text>
        </View>
      )}

      <TouchableOpacity style={styles.button} onPress={refresh}>
        <Text style={styles.buttonText}>Refresh Subscription Status</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    margin: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  infoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingVertical: 5,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  value: {
    fontSize: 14,
    color: '#666',
  },
  errorContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#ffebee',
    borderRadius: 5,
  },
  errorText: {
    color: '#d32f2f',
    fontSize: 12,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    marginTop: 15,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
