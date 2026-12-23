// Conexão com o Supabase. A chave publicável é pública por natureza (a segurança é o RLS do banco).
// Os Secrets do GitHub, se existirem, têm prioridade.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://sbxddzwfwcijblfgrgny.supabase.co';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_A0CM-ZuUAt9qF0916d6M9w_rDqw_4Ke';
export const configurado = !!(SUPABASE_URL && KEY);
export const SUPABASE_KEY = KEY; // chave PÚBLICA (já vai dentro do app); usada no envio de vídeo da OS

export const sb = createClient(SUPABASE_URL || 'https://exemplo.supabase.co', KEY || 'sem-chave', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});
