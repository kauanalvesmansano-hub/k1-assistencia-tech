import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Link } from 'expo-router';
import { Screen, Card, Button } from '../src/ui';
import { C } from '../src/theme';

const STATS = [
  { n: '5', l: 'Chamados Hoje' },
  { n: '3', l: 'Finalizados' },
  { n: '2', l: 'Em Atendimento' },
  { n: 'R$ 842', l: 'Total do Dia' },
];

export default function Home() {
  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.hi}>Olá, Kauan!</Text>
        <Text style={styles.sub}>Resumo da sua assistência hoje.</Text>
      </View>

      <View style={styles.grid}>
        {STATS.map((s) => (
          <View key={s.l} style={styles.stat}>
            <Text style={styles.num}>{s.n}</Text>
            <Text style={styles.lbl}>{s.l}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.h3}>Ações rápidas</Text>
      <Link href="/nova-os" asChild>
        <Button title="+ Nova Ordem de Serviço" />
      </Link>
      <Link href="/diagnostico" asChild>
        <Button title="Diagnóstico (USB)" variant="ghost" />
      </Link>
      <Link href="/desbloqueio" asChild>
        <Button title="Desbloqueio" variant="ghost" />
      </Link>
      <Link href="/minhas-os" asChild>
        <Button title="Minhas OS" variant="ghost" />
      </Link>
      <Link href="/transmitir-tela" asChild>
        <Button title="Transmitir Tela (Diagnóstico)" variant="ghost" />
      </Link>
      <Link href="/trial" asChild>
        <Button title="Assinatura / Teste grátis" variant="ghost" />
      </Link>
      <Link href="/privacidade" asChild>
        <Button title="Política de Privacidade" variant="ghost" />
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 18, marginBottom: 16 },
  hi: { color: C.txt, fontSize: 24, fontWeight: '800' },
  sub: { color: C.mut, fontSize: 12, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11, marginBottom: 8 },
  stat: { width: '47%', flexGrow: 1, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 16, padding: 14 },
  num: { color: C.txt, fontSize: 24, fontWeight: '800' },
  lbl: { color: C.mut, fontSize: 11, marginTop: 4 },
  h3: { color: C.txt, fontSize: 15, fontWeight: '700', marginTop: 18, marginBottom: 4 },
});
