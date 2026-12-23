// Avisa em voz alta quando a IA do WhatsApp confirma um horário marcado por um cliente.
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { sb } from './supabase';
import { falar } from './alertaPecas';

const CHAVE = 'k1_agenda_avisados';
const quando = (iso) => {
  if (!iso) return '';
  const [d, h] = String(iso).split('T');
  const [, m, dia] = d.split('-');
  return `dia ${+dia} do ${+m}, às ${h ? h.slice(0, 5).replace(':00', ' horas').replace(':', ' e ') : ''}`;
};

export function iniciarAvisoAgenda(intervalo = 20000) {
  let parado = false, timer;
  async function conferir() {
    try {
      const desde = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
      const { data } = await sb.from('atendimentos').select('id,dados,atualizado_em')
        .eq('status', 'confirmado').gte('atualizado_em', desde).order('atualizado_em').limit(20);
      if (parado || !data?.length) return;
      const ja = new Set(JSON.parse((await AsyncStorage.getItem(CHAVE)) || '[]'));
      const novos = data.filter((a) => !ja.has(a.id));
      if (!novos.length) return;
      for (const a of novos) ja.add(a.id);
      await AsyncStorage.setItem(CHAVE, JSON.stringify([...ja].slice(-200)));
      const txt = novos.map((a) => {
        const d = a.dados || {};
        return `${d.nome || 'Um cliente'} marcou horário ${d.horario_rotulo || quando(d.horario)}. Aparelho: ${d.aparelho || 'não informado'}. Problema: ${d.defeito || 'não informado'}.`;
      }).join(' ');
      falar(`Atenção! Novo agendamento. ${txt}`);
      Alert.alert('🗓️ Novo agendamento', txt);
    } catch { /* sem internet: tenta de novo no próximo ciclo */ }
  }
  // venda: a IA separou um aparelho para um cliente no WhatsApp
  async function conferirVendas() {
    try {
      const desde = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
      const { data } = await sb.from('vendas_interesse').select('id,nome,telefone,aparelho_texto')
        .eq('status', 'separado').gte('criado_em', desde).order('criado_em').limit(20);
      if (parado || !data?.length) return;
      const ja = new Set(JSON.parse((await AsyncStorage.getItem(CHAVE + '_vendas')) || '[]'));
      const novos = data.filter((v) => !ja.has(v.id));
      if (!novos.length) return;
      for (const v of novos) ja.add(v.id);
      await AsyncStorage.setItem(CHAVE + '_vendas', JSON.stringify([...ja].slice(-200)));
      const txt = novos.map((v) => `${v.nome || 'Um cliente'} quer comprar ${v.aparelho_texto || 'um aparelho'}.`).join(' ');
      falar(`Atenção! Nova venda pelo WhatsApp. ${txt} O aparelho foi separado.`);
      Alert.alert('🔥 Nova venda pelo WhatsApp', txt + '\nVeja em Venda Dispositivo.');
    } catch { /* sem internet: tenta de novo no próximo ciclo */ }
  }
  const ciclo = () => { conferir(); conferirVendas(); };
  ciclo();
  timer = setInterval(ciclo, intervalo);
  return () => { parado = true; clearInterval(timer); };
}
