import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDesktopBridge } from './video/desktopBridge';

const KEY = 'wp:lang';
const bridge = getDesktopBridge();

export default bridge?.languageRead && bridge.languageWrite ? {
  get: () => bridge.languageRead(),
  set: (value) => bridge.languageWrite(value),
} : {
  get: () => AsyncStorage.getItem(KEY),
  set: (value) => AsyncStorage.setItem(KEY, value),
};
