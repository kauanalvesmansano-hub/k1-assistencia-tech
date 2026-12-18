// Alerta de peças em falta: mostra o aviso e FALA em voz alta (voz do próprio celular, em português)
import { Alert, Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { sb } from './supabase';

export const emFalta = (p) => Number(p.quantidade) <= Number(p.minimo);

function frase(lista) {
  const nomes = lista.map((p) => (Number(p.quantidade) <= 0 ? `${p.nome}, que acabou` : `${p.nome}, que tem só ${p.quantidade}`));
  const junta = nomes.length > 1 ? `${nomes.slice(0, -1).join('; ')} e ${nomes[nomes.length - 1]}` : nomes[0];
  return `Atenção! Está faltando peça no estoque: ${junta}. Lembre de fazer o pedido.`;
}

export function falar(texto) {
  if (Platform.OS === 'web') return;
  Speech.stop();
  Speech.speak(texto, { language: 'pt-BR', rate: 0.98, pitch: 1.0 });
}

let ultimo = '';
// confere o estoque; se tiver peça em falta, avisa (fala só quando a lista muda ou quando "forcar")
export async function conferirPecas({ forcar = false } = {}) {
  const { data } = await sb.from('pecas').select('nome,quantidade,minimo').order('nome');
  const faltando = (data || []).filter(emFalta);
  const chave = faltando.map((p) => `${p.nome}:${p.quantidade}`).join('|');
  if (!faltando.length) { ultimo = ''; return []; }
  if (forcar || chave !== ultimo) {
    ultimo = chave;
    const t = frase(faltando);
    falar(t);
    Alert.alert('⚠️ Peça em falta', t);
  }
  return faltando;
}
