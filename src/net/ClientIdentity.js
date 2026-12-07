import * as SecureStore from 'expo-secure-store';
import { createClientIdentity } from './createClientIdentity';
const key = 'wp-client-identity-v1';
export const getClientToken = createClientIdentity({ get: () => SecureStore.getItemAsync(key), set: value => SecureStore.setItemAsync(key, value) });
