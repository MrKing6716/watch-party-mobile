import AsyncStorage from '@react-native-async-storage/async-storage';
import { createHistoryStore } from './historyModel';

export const localHistory = createHistoryStore(AsyncStorage);
