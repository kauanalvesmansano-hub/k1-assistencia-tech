import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { STATUS, st, num, reais, dataBR } from '../src/os';

export default function MinhasOS() {
  const router = useRouter();
  const [lista, setLista] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useFocusEffect(useCallback(() => {
    sb.from('ordens').select('id,numero,cliente,telefone,aparelho,marca,status,valor,data').order('numero', { ascending: false }).limit(500)
      .then(({ data }) => { setLista(data || []); setCarregando(false); });
  }, []));

  const q = busca.toLowerCase();
  const vis = lista.filter((o) => (!filtro || o.status === filtro) &&
    [o.cliente, o.aparelho, o.marca, o.telefone, num(o.numero)].join(' ').toLowerCase().includes(q));

  return (
    <Screen>
      <TextInput style={styles.busca} placeholder="Buscar cliente, aparelho, telefone ou nº" placeholderTextColor={C.mut2} value={busca} onChangeText={setBusca} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        <Chip title="Todas" on={!filtro} onPress={() => setFiltro('')} />
        {STATUS.map((s) => <Chip key={s.id} title={s.nome} color={s.cor} on={filtro === s.id} onPress={() => setFiltro(s.id)} />)}
      </ScrollView>
      {vis.map((o) => {
        const s = st(o.status);
        return (
          <Pressable key={o.id} style={styles.item} onPress={() => router.push(`/os/${o.id}`)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.id}>OS #{num(o.numero)}</Text>
              <Text style={styles.cli}>{o.cliente}</Text>
              <Text style={styles.data}>{`${o.marca || ''} ${o.aparelho} · ${dataBR(o.data)} · ${reais(o.valor)}`}</Text>
            </View>
            <View style={[styles.tag, { borderColor: s.cor }]}><Text style={{ color: s.cor, fontSize: 11, fontWeight: '700' }}>{s.nome}</Text></View>
          </Pressable>
        );
      })}
      {!carregando && !vis.length && <Text style={{ color: C.mut, textAlign: 'center', marginTop: 30 }}>Nenhuma OS encontrada.</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  busca: { backgroundColor: C.surface, borderColor: C.line2, borderWidth: 1, borderRadius: 12, padding: 12, color: C.txt, fontSize: 15, marginBottom: 10 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 13, marginBottom: 10 },
  id: { color: C.red2, fontWeight: '800', fontSize: 13 },
  cli: { color: C.txt, fontSize: 15, fontWeight: '600', marginTop: 2 },
  data: { color: C.mut, fontSize: 12, marginTop: 2 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
});
