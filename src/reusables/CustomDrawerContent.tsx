import React from 'react';
import {View, StyleSheet} from 'react-native';
import {DrawerContentScrollView, DrawerItem} from '@react-navigation/drawer';
import {useDispatch, useSelector} from 'react-redux';
import {RootState} from '../store';
import { logout } from '../store/slices/authSlice';

export default function CustomDrawerContent(props: any) {
  const dispatch = useDispatch();
  const transcripts = useSelector(
    (state: RootState) => state.transcript.transcripts,
  );

  return (
    <DrawerContentScrollView {...props}>
      <View style={styles.drawerContent}>
        {transcripts.map(transcript => (
          <DrawerItem
            key={transcript.id}
            label={`Chat ${new Date(
              transcript.timestamp,
            ).toLocaleDateString()}`}
            onPress={() => {
              props.navigation.navigate('Home', {transcriptId: transcript.id});
            }}
          />
        ))}
        <View style={styles.bottomDrawerSection}>
          <DrawerItem
            label="Logout"
            onPress={() => {
              dispatch(logout());
              props.navigation.navigate('Auth');
            }}
          />
        </View>
      </View>
    </DrawerContentScrollView>
  );
}

const styles = StyleSheet.create({
  drawerContent: {
    flex: 1,
  },
  bottomDrawerSection: {
    marginTop: 15,
    borderTopColor: '#f4f4f4',
    borderTopWidth: 1,
  },
});
