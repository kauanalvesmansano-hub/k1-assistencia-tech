import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen } from '../src/ui';
import { C } from '../src/theme';

const OS = [
  { id: 'OS-2026-000125', cli: 'João Silva', data: '18/11/2026 · 21:35', st: 'Em Andamento' },
  { id: 'OS-2026-000124', cli: 'Maria Oliveira', data: '17/11/2026 · 16:20', st: 'Concluída' },
  { id: 'OS-2026-000123', cli: 'Carlos Souza', data: '16/11/2026 · 14:10', st: 'Concluída' },
  { id: 'OS-2026-000122', cli: 'Ana Costa', data: '15/11/2026 · 19:45', st: 'Em Andamento' },
];

export default function MinhasOS() {
  return (
    <Screen>
      {OS.map((o) => {
        const andamento = o.st === 'Em Andamento';
        return (
          <View key={o.id} style={styles.item}>
            <View style={{ flex: 1 }}>
              <Text style={styles.id}>{o.id}</Text>
              <Text style={styles.cli}>{o.cli}</Text>
              <Text style={styles.data}>{o.data}</Text>
            </View>
            <View style={[styles.tag, { backgroundColor: andamento ? 'rgba(255,59,59,0.16)' : 'rgba(42,209,103,0.16)' }]}>
              <Text style={{ color: andamento ? C.red2 : C.green, fontSize: 10, fontWeight: '700' }}>{o.st}</Text>
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 13, marginBottom: 10 },
  id: { color: C.red2, fontWeight: '700', fontSize: 13 },
  cli: { color: C.txt, fontSize: 13, marginTop: 2 },
  data: { color: C.mut, fontSize: 11, marginTop: 2 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
});
