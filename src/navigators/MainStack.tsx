import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {withPosthog} from '../components/withPosthog';
import EventsScreen from '../screens/EventsScreen';
import FileUploadScreen from '../screens/FileUploadScreen';
import FolderScreen from '../screens/FolderScreen';
import NotesListScreen from '../screens/NotesListScreen';
import NoteViewScreen from '../screens/NoteViewScreen';
import ProcessingScreen from '../screens/ProcessingScreen';
import RecordingScreen from '../screens/RecordingScreen';
import Settings from '../screens/Settings';
import YoutubeLinkScreen from '../screens/YoutubeLinkScreen';

const Stack = createNativeStackNavigator();

function MainStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen
        name="NotesList"
        component={withPosthog(NotesListScreen) as any}
      />
      <Stack.Screen
        name="Recording"
        component={withPosthog(RecordingScreen) as any}
      />
      <Stack.Screen
        name="FileUpload"
        component={withPosthog(FileUploadScreen) as any}
      />
      <Stack.Screen
        name="FolderScreen"
        component={withPosthog(FolderScreen) as any}
      />
      <Stack.Screen
        name="YoutubeLink"
        component={withPosthog(YoutubeLinkScreen) as any}
      />
      <Stack.Screen
        name="NoteView"
        component={withPosthog(NoteViewScreen) as any}
      />
      <Stack.Screen
        name="Processing"
        component={withPosthog(ProcessingScreen) as any}
      />
      <Stack.Screen name="Settings" component={withPosthog(Settings) as any} />
      <Stack.Screen
        name="Events"
        component={withPosthog(EventsScreen) as any}
      />
    </Stack.Navigator>
  );
}

export default MainStack;
