import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDesktopBridge } from '../video/desktopBridge';
const KEY = 'wp-firebase-session-v1';
const bridge = getDesktopBridge();
export default bridge?.accountRead && bridge.accountWrite && bridge.accountClear ? {
  get: () => bridge.accountRead(),
  set: (value) => bridge.accountWrite(value),
  clear: () => bridge.accountClear(),
} : {
  get: () => AsyncStorage.getItem(KEY),
  set: (value) => AsyncStorage.setItem(KEY, value),
  clear: () => AsyncStorage.removeItem(KEY),
};
