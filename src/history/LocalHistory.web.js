import AsyncStorage from '@react-native-async-storage/async-storage';
import { createHistoryStore } from './historyModel';
import { getDesktopBridge } from '../video/desktopBridge';

const bridge = getDesktopBridge();
export const localHistory = createHistoryStore(bridge?.historyRead && bridge?.historyWrite ? {
  getItem: () => bridge.historyRead(),
  setItem: (_key, value) => bridge.historyWrite(value),
} : AsyncStorage);
