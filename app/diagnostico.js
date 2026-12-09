import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Link } from 'expo-router';
import { Screen, Card, Title, Button } from '../src/ui';
import { C } from '../src/theme';

const TESTES = [
  { nome: 'Toque na tela (multitoque)', status: 'ok' },
  { nome: 'Pixels / manchas no display', status: 'ok' },
  { nome: 'Saúde da bateria', status: 'warn', detalhe: '82%' },
  { nome: 'Câmeras (frontal/traseira)', status: 'ok' },
  { nome: 'Alto-falante e microfone', status: 'ok' },
  { nome: 'Conector de carga', status: 'bad', detalhe: 'Falha' },
];

const corStatus = { ok: C.green, warn: C.amber, bad: C.red };
const textoStatus = { ok: 'OK', warn: 'Atenção', bad: 'Falha' };

export default function Diagnostico() {
  return (
    <Screen>
      <Title sub="Conectado via USB · lendo aparelho">Diagnóstico</Title>

      <Card>
        <Text style={styles.dev}>Samsung Galaxy A55 5G</Text>
        <Text style={styles.devs}>128GB · Preto · Android 14</Text>
      </Card>

      <Text style={styles.h3}>Testes automáticos</Text>
      {TESTES.map((t) => (
        <Card key={t.nome} style={styles.testRow}>
          <Text style={styles.testNome}>{t.nome}</Text>
          <Text style={[styles.testStatus, { color: corStatus[t.status] }]}>
            {t.detalhe || textoStatus[t.status]}
          </Text>
        </Card>
      ))}

      <Text style={styles.h3}>Procedência</Text>
      <Card>
        <Text style={styles.proc}>IMEI consultado: 35 •••••• ••••• 7</Text>
        <Text style={styles.procOk}>✓ Sem restrição na base nacional (Celular Seguro / Anatel)</Text>
        <Text style={styles.procMut}>Checado: roubo · furto · extravio · bloqueio GSMA</Text>
      </Card>

      <Text style={styles.h3}>Orçamento sugerido pelo app</Text>
      <Card>
        <Text style={styles.price}>R$ 190,00</Text>
        <View style={styles.brk}><Text style={styles.brkL}>Conector de carga (peça)</Text><Text style={styles.brkV}>R$ 80</Text></View>
        <View style={styles.brk}><Text style={styles.brkL}>Mão de obra</Text><Text style={styles.brkV}>R$ 110</Text></View>
        <View style={styles.brk}><Text style={[styles.brkL, { color: C.amber }]}>Bateria 82% — sugerir troca</Text><Text style={[styles.brkV, { color: C.amber }]}>+R$ 150</Text></View>
      </Card>

      <Link href="/nova-os" asChild>
        <Button title="Gerar Ordem de Serviço" />
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dev: { color: C.txt, fontSize: 16, fontWeight: '800' },
  devs: { color: C.mut, fontSize: 12, marginTop: 2 },
  h3: { color: C.txt, fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  testRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  testNome: { color: C.txt, fontSize: 13, flex: 1 },
  testStatus: { fontSize: 13, fontWeight: '800' },
  proc: { color: C.txt, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  procOk: { color: C.green, fontSize: 12, marginBottom: 4 },
  procMut: { color: C.mut, fontSize: 11 },
  price: { color: C.red2, fontSize: 24, fontWeight: '900', marginBottom: 8 },
  brk: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  brkL: { color: C.mut, fontSize: 12 },
  brkV: { color: C.txt, fontSize: 12, fontWeight: '700' },
});
