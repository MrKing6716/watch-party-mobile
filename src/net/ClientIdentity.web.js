import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClientIdentity } from './createClientIdentity';
const key = 'wp:client-identity:v1';
export const getClientToken = createClientIdentity({ get: () => AsyncStorage.getItem(key), set: value => AsyncStorage.setItem(key, value) });
