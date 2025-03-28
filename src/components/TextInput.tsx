import React, {useState} from 'react';
import {View, TextInput, StyleSheet, TouchableOpacity} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../constants/THEME';

type TextInputComponentProps = {
  onSubmit: (text: string) => void;
  isProcessing: boolean;
};

export const TextInputComponent = ({
  onSubmit,
  isProcessing,
}: TextInputComponentProps) => {
  const [text, setText] = useState('');

  const handleSubmit = () => {
    if (text.trim()) {
      onSubmit(text);
      setText('');
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        multiline
        placeholder="Type your text here..."
        value={text}
        onChangeText={setText}
        editable={!isProcessing}
        textAlignVertical="top"
      />
      <TouchableOpacity
        style={[
          styles.submitButton,
          (!text.trim() || isProcessing) && styles.disabledButton,
        ]}
        onPress={handleSubmit}
        disabled={!text.trim() || isProcessing}>
        <Icon name="send" size={24} color="white" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    width: '100%',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 16,
    backgroundColor: '#fff',
    fontSize: 16,
    textAlignVertical: 'top',
  },
  submitButton: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    backgroundColor: theme.colors.primary,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
});
