import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen, Field, Button, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { reais, valorNum, dataBR, hoje } from '../src/os';

const CATS = ['Peças', 'Ferramentas', 'Aluguel / contas', 'Acessórios', 'Venda', 'Serviço avulso', 'Outros'];
const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export default function Financeiro() {
  const [ref, setRef] = useState(() => { const d = new Date(); return { a: d.getFullYear(), m: d.getMonth() }; });
  const [lista, setLista] = useState([]);
  const [form, setForm] = useState(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    const ini = `${ref.a}-${String(ref.m + 1).padStart(2, '0')}-01`;
    const fimD = new Date(ref.a, ref.m + 1, 1);
    const fim = `${fimD.getFullYear()}-${String(fimD.getMonth() + 1).padStart(2, '0')}-01`;
    const { data } = await sb.from('financeiro').select('*').gte('data', ini).lt('data', fim).order('data', { ascending: false });
    setLista(data || []);
  }, [ref]);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const mover = (d) => setRef(({ a, m }) => { const x = new Date(a, m + d, 1); return { a: x.getFullYear(), m: x.getMonth() }; });
  const E = lista.filter((f) => f.tipo === 'entrada').reduce((t, f) => t + +f.valor, 0);
  const G = lista.filter((f) => f.tipo === 'gasto').reduce((t, f) => t + +f.valor, 0);

  async function salvar() {
    if (!form.descricao.trim() || !valorNum(form.valor)) return setErro('Preencha descrição e valor.');
    const dados = { tipo: form.tipo, descricao: form.descricao, valor: valorNum(form.valor), data: form.data, categoria: form.categoria };
    const { error } = form.id ? await sb.from('financeiro').update(dados).eq('id', form.id) : await sb.from('financeiro').insert(dados);
    if (error) return setErro(error.message);
    setForm(null); setErro(''); carregar();
  }
  async function excluir() { await sb.from('financeiro').delete().eq('id', form.id); setForm(null); carregar(); }
  const novo = (tipo) => { setErro(''); setForm({ tipo, descricao: '', valor: '', data: hoje(), categoria: tipo === 'gasto' ? 'Peças' : 'Venda' }); };

  return (
    <Screen>
      <View style={styles.mes}>
        <Button title="‹" variant="ghost" onPress={() => mover(-1)} />
        <Text style={styles.mesT}>{NOMES_MES[ref.m]} {ref.a}</Text>
        <Button title="›" variant="ghost" onPress={() => mover(1)} />
      </View>
      <View style={styles.grid}>
        <View style={styles.stat}><Text style={[styles.n, { color: C.green }]}>{reais(E)}</Text><Text style={styles.l}>Entradas</Text></View>
        <View style={styles.stat}><Text style={[styles.n, { color: C.red2 }]}>{reais(G)}</Text><Text style={styles.l}>Gastos</Text></View>
      </View>
      <View style={[styles.stat, { marginBottom: 12 }]}><Text style={[styles.n, { fontSize: 26, color: E - G >= 0 ? C.green : C.red2 }]}>{reais(E - G)}</Text><Text style={styles.l}>Lucro do mês</Text></View>
      <Text style={{ color: C.mut, fontSize: 12, marginBottom: 8 }}>OS marcadas como Entregue entram sozinhas como entrada.</Text>

      {form ? (
        <View style={styles.form}>
          <Text style={styles.h3}>{form.id ? 'Editar' : 'Nova'} {form.tipo === 'entrada' ? 'entrada' : 'gasto'}</Text>
          <Field label="Descrição" value={form.descricao} onChangeText={(v) => setForm({ ...form, descricao: v })} placeholder="Ex.: tela iPhone 11" />
          <Field label="Valor (R$)" value={form.valor} onChangeText={(v) => setForm({ ...form, valor: v })} keyboardType="decimal-pad" />
          <Field label="Data (AAAA-MM-DD)" value={form.data} onChangeText={(v) => setForm({ ...form, data: v })} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{CATS.map((c) => <Chip key={c} title={c} on={form.categoria === c} onPress={() => setForm({ ...form, categoria: c })} />)}</View>
          {erro ? <Text style={{ color: C.red2 }}>{erro}</Text> : null}
          <Button title="Salvar" onPress={salvar} />
          {form.id ? <Button title="Excluir lançamento" variant="ghost" onPress={excluir} /> : null}
          <Button title="Cancelar" variant="ghost" onPress={() => setForm(null)} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Button title="+ Entrada" variant="green" onPress={() => novo('entrada')} /></View>
          <View style={{ flex: 1 }}><Button title="+ Gasto" onPress={() => novo('gasto')} /></View>
        </View>
      )}

      <View style={{ marginTop: 14 }}>
        {lista.map((f) => (
          <Pressable key={f.id} style={[styles.item, { borderLeftColor: f.tipo === 'entrada' ? C.green : C.red2 }]}
            onPress={() => setForm({ ...f, valor: String(f.valor).replace('.', ',') })}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.txt, fontWeight: '600' }}>{f.descricao}</Text>
              <Text style={{ color: C.mut, fontSize: 12 }}>{dataBR(f.data)} · {f.categoria || ''}{f.automatico ? ' · automático' : ''}</Text>
            </View>
            <Text style={{ color: f.tipo === 'entrada' ? C.green : C.red2, fontWeight: '800' }}>{f.tipo === 'entrada' ? '+' : '−'} {reais(f.valor)}</Text>
          </Pressable>
        ))}
        {!lista.length && <Text style={{ color: C.mut, textAlign: 'center', marginTop: 20 }}>Nenhum lançamento neste mês.</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  mesT: { color: C.txt, fontSize: 18, fontWeight: '800' },
  grid: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  stat: { flex: 1, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 14 },
  n: { fontSize: 18, fontWeight: '900' },
  l: { color: C.mut, fontSize: 12, marginTop: 2 },
  form: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 14 },
  h3: { color: C.txt, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderLeftWidth: 4, borderRadius: 12, padding: 12, marginBottom: 8, gap: 10 },
});
