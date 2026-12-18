import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen, Field, Button, Card } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { emFalta, conferirPecas } from '../src/alertaPecas';

const VAZIA = { nome: '', quantidade: '0', minimo: '1', custo: '', observacao: '' };

export default function Pecas() {
  const [lista, setLista] = useState([]);
  const [f, setF] = useState(VAZIA);
  const [editando, setEditando] = useState(null);
  const [busca, setBusca] = useState('');
  const [msg, setMsg] = useState('');
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const ler = async () => {
    const { data } = await sb.from('pecas').select('*').order('nome');
    setLista(data || []);
  };
  useFocusEffect(useCallback(() => { ler(); }, []));

  async function salvar() {
    if (!f.nome.trim()) return setMsg('Digite o nome da peça.');
    const dados = { nome: f.nome.trim(), quantidade: parseInt(f.quantidade, 10) || 0, minimo: parseInt(f.minimo, 10) || 0,
      custo: f.custo ? Number(String(f.custo).replace(',', '.')) : null, observacao: f.observacao || null, alterado_em: new Date().toISOString() };
    const { error } = editando ? await sb.from('pecas').update(dados).eq('id', editando) : await sb.from('pecas').insert(dados);
    if (error) return setMsg('Erro: ' + error.message);
    setF(VAZIA); setEditando(null); setMsg('Salvo ✅'); setTimeout(() => setMsg(''), 2000);
    await ler(); conferirPecas();
  }
  async function mudar(p, d) {
    const q = Math.max(0, Number(p.quantidade) + d);
    setLista((l) => l.map((x) => (x.id === p.id ? { ...x, quantidade: q } : x)));
    await sb.from('pecas').update({ quantidade: q, alterado_em: new Date().toISOString() }).eq('id', p.id);
    conferirPecas();
  }
  function apagar(p) {
    Alert.alert('Apagar peça', `Apagar "${p.nome}" do estoque?`, [{ text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: async () => { await sb.from('pecas').delete().eq('id', p.id); ler(); } }]);
  }
  const editar = (p) => { setEditando(p.id); setF({ nome: p.nome, quantidade: String(p.quantidade), minimo: String(p.minimo), custo: p.custo ? String(p.custo).replace('.', ',') : '', observacao: p.observacao || '' }); };

  const faltando = lista.filter(emFalta);
  const q = busca.toLowerCase();
  const vis = lista.filter((p) => p.nome.toLowerCase().includes(q));

  return (
    <Screen>
      {faltando.length ? (
        <Pressable style={styles.alerta} onPress={() => conferirPecas({ forcar: true })}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>⚠️ {faltando.length} peça(s) em falta</Text>
          <Text style={{ color: '#ffe', fontSize: 12 }}>{faltando.map((p) => `${p.nome} (${p.quantidade})`).join(', ')} — toque para ouvir o aviso</Text>
        </Pressable>
      ) : null}

      <Card>
        <Text style={styles.h3}>{editando ? 'Editar peça' : 'Cadastrar peça'}</Text>
        <Field label="Nome da peça" value={f.nome} onChangeText={set('nome')} placeholder="Tela Galaxy A12" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="Quantidade" value={f.quantidade} onChangeText={set('quantidade')} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="Avisar quando chegar a" value={f.minimo} onChangeText={set('minimo')} keyboardType="number-pad" /></View>
        </View>
        <Field label="Custo (R$)" value={f.custo} onChangeText={set('custo')} keyboardType="decimal-pad" placeholder="opcional" />
        <Field label="Observação / fornecedor" value={f.observacao} onChangeText={set('observacao')} placeholder="opcional" />
        {msg ? <Text style={{ color: C.green, marginBottom: 6 }}>{msg}</Text> : null}
        <Button title={editando ? 'Salvar alterações' : 'Adicionar peça'} onPress={salvar} />
        {editando ? <Button title="Cancelar edição" variant="ghost" onPress={() => { setEditando(null); setF(VAZIA); }} /> : null}
      </Card>

      <TextInput style={styles.busca} placeholder="Buscar peça" placeholderTextColor={C.mut2} value={busca} onChangeText={setBusca} />
      {vis.map((p) => {
        const falta = emFalta(p);
        return (
          <View key={p.id} style={[styles.item, falta && { borderColor: C.red, borderWidth: 2 }]}>
            <Pressable style={{ flex: 1 }} onPress={() => editar(p)} onLongPress={() => apagar(p)}>
              <Text style={styles.nome}>{p.nome}</Text>
              <Text style={{ color: falta ? C.red : C.mut, fontSize: 12 }}>
                {falta ? (Number(p.quantidade) <= 0 ? 'ACABOU' : 'POUCAS UNIDADES') + ' · ' : ''}aviso com {p.minimo} ou menos{p.observacao ? ` · ${p.observacao}` : ''}
              </Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={() => mudar(p, -1)}><Text style={styles.btnT}>−</Text></Pressable>
            <Text style={[styles.qtd, falta && { color: C.red }]}>{p.quantidade}</Text>
            <Pressable style={styles.btn} onPress={() => mudar(p, 1)}><Text style={styles.btnT}>+</Text></Pressable>
          </View>
        );
      })}
      {!lista.length ? <Text style={{ color: C.mut, textAlign: 'center', marginTop: 10 }}>Nenhuma peça cadastrada ainda.</Text> : null}
      <Text style={{ color: C.mut2, fontSize: 11, textAlign: 'center', marginTop: 8 }}>Toque na peça para editar · segure para apagar</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h3: { color: C.txt, fontSize: 15, fontWeight: '800', marginBottom: 8 },
  alerta: { backgroundColor: C.red, borderRadius: 12, padding: 12, marginBottom: 10 },
  busca: { backgroundColor: C.surface, color: C.txt, borderRadius: 10, padding: 10, marginVertical: 10, borderWidth: 1, borderColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.line, gap: 8 },
  nome: { color: C.txt, fontSize: 15, fontWeight: '700' },
  qtd: { color: C.txt, fontSize: 20, fontWeight: '900', minWidth: 34, textAlign: 'center' },
  btn: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  btnT: { color: C.txt, fontSize: 22, fontWeight: '800' },
});
