import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface NumpadProps {
  onKeyPress: (key: string) => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];

export default function Numpad({ onKeyPress }: NumpadProps) {
  return (
    <View style={styles.numpad}>
      {KEYS.map((key) => (
        <TouchableOpacity
          key={key}
          style={styles.numKey}
          onPress={() => onKeyPress(key)}
        >
          {key === 'back' ? (
            <Ionicons name="backspace-outline" size={24} color="#333" />
          ) : (
            <Text style={styles.numText}>{key}</Text>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  numpad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  numKey: {
    width: '30%',
    aspectRatio: 2.2,
    backgroundColor: 'white',
    margin: '1.5%',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  numText: { fontSize: 24, fontWeight: '500', color: '#333' },
});