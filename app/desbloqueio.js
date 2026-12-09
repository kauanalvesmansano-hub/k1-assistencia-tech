import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Card, Title, Button } from '../src/ui';
import { C } from '../src/theme';

const COMPROVACAO = [
  { nome: 'Nota fiscal do aparelho', status: 'Anexada' },
  { nome: 'Documento do cliente', status: 'Anexado' },
  { nome: 'IMEI da nota confere', status: 'Confere' },
  { nome: 'Celular Seguro / Anatel', status: 'Sem restrição' },
];

const FORMAS = [
  { t: '1 · Conta do próprio dono', d: 'Login na conta Google/Apple do cliente (recuperação oficial)' },
  { t: '2 · Reset de fábrica', d: 'Remove a senha de tela esquecida — dono reentra com a conta' },
  { t: '3 · Desbloqueio de rede', d: 'Solicitação de unlock de chip à operadora, com a nota fiscal' },
];

export default function Desbloqueio() {
  return (
    <Screen>
      <Title sub="Só libera após comprovar que o cliente é o dono">Desbloqueio</Title>

      <Text style={styles.h3}>Comprovação obrigatória</Text>
      {COMPROVACAO.map((c) => (
        <Card key={c.nome} style={styles.row}>
          <Text style={styles.rowNome}>{c.nome}</Text>
          <Text style={styles.rowOk}>{c.status}</Text>
        </Card>
      ))}

      <Text style={styles.h3}>Formas de desbloqueio</Text>
      {FORMAS.map((f) => (
        <Card key={f.t}>
          <Text style={styles.formaT}>{f.t}</Text>
          <Text style={styles.formaD}>{f.d}</Text>
        </Card>
      ))}

      <Card style={{ borderColor: C.amber }}>
        <Text style={styles.warn}>
          Registrado na OS: nota, documento, IMEI, consulta e assinatura gravados com data/hora.
        </Text>
      </Card>

      <Button title="Autorizar e registrar na OS" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  h3: { color: C.txt, fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  rowNome: { color: C.txt, fontSize: 13, flex: 1 },
  rowOk: { color: C.green, fontSize: 12, fontWeight: '800' },
  formaT: { color: C.txt, fontSize: 13, fontWeight: '800', marginBottom: 4 },
  formaD: { color: C.mut, fontSize: 12, lineHeight: 17 },
  warn: { color: C.amber, fontSize: 12, lineHeight: 18 },
});
