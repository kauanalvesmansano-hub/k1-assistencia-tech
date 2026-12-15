// Treinar a IA própria: ensinar frases novas e ver o que ela não entendeu
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Screen, Field, Button, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';

const INTENCOES = [
  ['saudacao', 'Cumprimento'], ['aberto_agora', 'Está aberto agora?'], ['horario', 'Horário'],
  ['localizacao', 'Endereço / localização'], ['status_os', 'Status da OS'], ['preco', 'Preço'],
  ['garantia', 'Garantia'], ['agradecimento', 'Agradecimento'], ['humano', 'Falar com o técnico'],
];

export default function TreinarIA() {
  const [nao, setNao] = useState([]);
  const [minhas, setMinhas] = useState([]);
  const [frase, setFrase] = useState('');
  const [int, setInt] = useState('');
  const [origem, setOrigem] = useState(null);
  const [msg, setMsg] = useState('');

  const carregar = useCallback(async () => {
    const { data: u } = await sb.auth.getUser();
    const [{ data: n }, { data: m }] = await Promise.all([
      sb.from('ia_nao_entendeu').select('*').order('criado_em', { ascending: false }).limit(50),
      sb.from('ia_treino').select('*').eq('dono', u.user.id).order('id', { ascending: false }).limit(100),
    ]);
    setNao(n || []); setMinhas(m || []);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  async function ensinar() {
    if (!frase.trim() || !int) return setMsg('Escreva a frase e escolha o assunto.');
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from('ia_treino').insert({ dono: u.user.id, intencao: int, frase: frase.trim().toLowerCase() });
    if (error) return setMsg(error.message);
    if (origem) await sb.from('ia_nao_entendeu').delete().eq('id', origem);
    setFrase(''); setInt(''); setOrigem(null); setMsg('Aprendido ✅'); setTimeout(() => setMsg(''), 2000); carregar();
  }

  return (
    <Screen>
      <Text style={styles.p}>A IA da K1 é sua: ela aprende só com as frases de exemplo. Quanto mais frases você ensinar, melhor ela entende os clientes.</Text>

      <Text style={styles.h3}>Ensinar frase nova</Text>
      <Field label="O que o cliente escreve" value={frase} onChangeText={setFrase} placeholder="ex.: vcs abrem no feriado?" />
      <Text style={styles.lbl}>Sobre o que é?</Text>
      <View style={styles.wrap}>{INTENCOES.map(([id, n]) => <Chip key={id} title={n} on={int === id} onPress={() => setInt(id)} />)}</View>
      {msg ? <Text style={{ color: msg.includes('✅') ? C.green : C.red2 }}>{msg}</Text> : null}
      <Button title="Ensinar" onPress={ensinar} />

      <Text style={styles.h3}>Mensagens que ela não entendeu ({nao.length})</Text>
      {nao.map((n) => (
        <Pressable key={n.id} style={styles.item} onPress={() => { setFrase(n.texto); setOrigem(n.id); }}>
          <Text style={{ color: C.txt }}>{n.texto}</Text>
          <Text style={{ color: C.mut, fontSize: 11 }}>Toque para ensinar</Text>
        </Pressable>
      ))}
      {!nao.length && <Text style={styles.p}>Nada por enquanto 👍</Text>}

      <Text style={styles.h3}>Frases que você ensinou ({minhas.length})</Text>
      {minhas.map((m) => (
        <Pressable key={m.id} style={styles.item} onLongPress={async () => { await sb.from('ia_treino').delete().eq('id', m.id); carregar(); }}>
          <Text style={{ color: C.txt }}>{m.frase}</Text>
          <Text style={{ color: C.mut, fontSize: 11 }}>{(INTENCOES.find((i) => i[0] === m.intencao) || [])[1]} · segure para apagar</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  p: { color: C.mut, fontSize: 13, marginBottom: 10 },
  h3: { color: C.txt, fontSize: 15, fontWeight: '800', marginTop: 16, marginBottom: 8 },
  lbl: { color: C.mut, fontSize: 11.5, fontWeight: '600', marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  item: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
});
