// Conexão com o Supabase (as chaves vêm dos "Secrets" do GitHub na hora do build)
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';
export const configurado = !!(SUPABASE_URL && KEY);

export const sb = createClient(SUPABASE_URL || 'https://exemplo.supabase.co', KEY || 'sem-chave', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
