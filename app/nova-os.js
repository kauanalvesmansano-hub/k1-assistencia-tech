import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, Field, Button, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { STATUS, SERVICOS, PAGAMENTOS, valorNum, hoje } from '../src/os';

const VAZIO = { cliente: '', telefone: '', aparelho: '', marca: '', imei: '', data: hoje(), servicos: [], outro_servico: '', defeito: '', realizados: '', valor: '', pagamento: [], garantia: '90 dias', observacoes: '', status: 'aguardando' };

export default function NovaOS() {
  const { id, atendimento, cliente, telefone, aparelho, defeito, obs } = useLocalSearchParams();
  const router = useRouter();
  const [o, setO] = useState(VAZIO);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (v) => setO((x) => ({ ...x, [k]: v }));
  const alterna = (k, v) => setO((x) => ({ ...x, [k]: x[k].includes(v) ? x[k].filter((i) => i !== v) : [...x[k], v] }));

  // veio de um atendimento da IA: já preenche com o que o cliente falou
  useEffect(() => {
    if (id || !atendimento) return;
    setO((x) => ({ ...x, cliente: cliente || '', telefone: telefone || '', aparelho: aparelho || '', defeito: defeito || '', observacoes: obs || '' }));
  }, [atendimento]);

  useEffect(() => {
    if (!id) return;
    sb.from('ordens').select('*').eq('id', id).single().then(({ data }) => {
      if (data) setO({ ...VAZIO, ...data, valor: data.valor ? String(data.valor).replace('.', ',') : '' });
    });
  }, [id]);

  async function salvar() {
    if (!o.cliente.trim() || !o.aparelho.trim()) return setErro('Preencha pelo menos cliente e aparelho.');
    setSalvando(true); setErro('');
    const { id: _i, numero, dono, criado_em, alterado_em, entregue_em, ...dados } = o;
    dados.valor = valorNum(o.valor);
    const q = id ? sb.from('ordens').update(dados).eq('id', id).select().single() : sb.from('ordens').insert(dados).select().single();
    const { data, error } = await q;
    setSalvando(false);
    if (error) return setErro(error.message);
    if (atendimento && !id) await sb.from('atendimentos').update({ status: 'convertido', ordem_id: data.id }).eq('id', atendimento);
    router.replace(`/os/${data.id}`);
  }

  return (
    <Screen>
      <Text style={styles.h3}>Cliente</Text>
      <Field label="Nome do cliente" value={o.cliente} onChangeText={set('cliente')} placeholder="João Silva" />
      <Field label="Telefone / WhatsApp (recebe os avisos)" value={o.telefone} onChangeText={set('telefone')} placeholder="(44) 99999-9999" keyboardType="phone-pad" />

      <Text style={styles.h3}>Aparelho</Text>
      <Field label="Aparelho / modelo" value={o.aparelho} onChangeText={set('aparelho')} placeholder="Galaxy A54" />
      <Field label="Marca" value={o.marca} onChangeText={set('marca')} placeholder="Samsung" />
      <Field label="IMEI (se houver)" value={o.imei} onChangeText={set('imei')} keyboardType="number-pad" />
      <Field label="Data (AAAA-MM-DD)" value={o.data} onChangeText={set('data')} />

      <Text style={styles.h3}>Serviço solicitado</Text>
      <View style={styles.wrap}>{SERVICOS.map((s) => <Chip key={s} title={s} on={o.servicos.includes(s)} onPress={() => alterna('servicos', s)} />)}</View>
      <Field label="Outro serviço" value={o.outro_servico} onChangeText={set('outro_servico')} />
      <Field label="Defeito relatado / estado do aparelho" value={o.defeito} onChangeText={set('defeito')} multiline />
      <Field label="Serviços realizados" value={o.realizados} onChangeText={set('realizados')} multiline />

      <Text style={styles.h3}>Status</Text>
      <View style={styles.wrap}>{STATUS.map((s) => <Chip key={s.id} title={s.nome} color={s.cor} on={o.status === s.id} onPress={() => set('status')(s.id)} />)}</View>
      <Text style={styles.nota}>Ao mudar o status, o cliente recebe o aviso no WhatsApp automaticamente.</Text>

      <Text style={styles.h3}>Valor e pagamento</Text>
      <Field label="Valor do serviço (R$)" value={o.valor} onChangeText={set('valor')} keyboardType="decimal-pad" placeholder="0,00" />
      <View style={styles.wrap}>{PAGAMENTOS.map((s) => <Chip key={s} title={s} on={o.pagamento.includes(s)} onPress={() => alterna('pagamento', s)} />)}</View>
      <Field label="Garantia" value={o.garantia} onChangeText={set('garantia')} />
      <Field label="Observações" value={o.observacoes} onChangeText={set('observacoes')} multiline />

      {erro ? <Text style={{ color: C.red2 }}>{erro}</Text> : null}
      <Button title={salvando ? 'Salvando…' : 'Salvar OS'} onPress={salvar} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  h3: { color: C.txt, fontSize: 15, fontWeight: '800', marginBottom: 8, marginTop: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  nota: { color: C.mut, fontSize: 12, marginBottom: 8 },
});
