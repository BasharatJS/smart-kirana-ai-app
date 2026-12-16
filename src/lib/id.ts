import { randomUUID } from 'expo-crypto';

/** Device-generated UUID so rows can be created offline and synced later without id clashes. */
export const newId = (): string => randomUUID();
