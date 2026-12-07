import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'wp:lang';

export default {
  get: () => AsyncStorage.getItem(KEY),
  set: (value) => AsyncStorage.setItem(KEY, value),
};
