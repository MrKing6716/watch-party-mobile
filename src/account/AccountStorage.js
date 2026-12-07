import * as SecureStore from 'expo-secure-store';
const KEY = 'wp-firebase-session-v1';
export default {
  get: () => SecureStore.getItemAsync(KEY),
  set: (value) => SecureStore.setItemAsync(KEY, value),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
