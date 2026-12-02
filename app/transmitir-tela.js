import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Card } from '../src/ui';
import { C } from '../src/theme';

const PASSOS = [
  {
    t: '1. Ativar Opções do Desenvolvedor no celular do cliente',
    d: 'Configurações > Sobre o telefone > toque 7x em "Número da versão". Depois entre em Opções do desenvolvedor e ative "Depuração USB".',
  },
  {
    t: '2. Conectar o celular no notebook via USB',
    d: 'Vai aparecer no celular a caixa "Permitir depuração USB neste computador?". Isso é uma proteção de segurança do Android — o cliente (ou você) precisa tocar em "Permitir" no aparelho. Não existe forma de pular essa tela, e é assim que deve ser: é o que protege o celular de acesso indevido.',
  },
  {
    t: '3. Transmitir a tela no notebook',
    d: 'Com a depuração autorizada, use o scrcpy (gratuito, open-source) no notebook: ele espelha a tela do celular em uma janela, com controle de mouse/teclado. Dá pra ver trinca de tela, touch fantasma, manchas, pixels queimados, sem precisar confiar só no que o cliente descreve.',
  },
  {
    t: 'Quando a tela está quebrada e não responde a toque',
    d: 'Mesmo sem touch, o scrcpy ainda mostra a imagem (só não permite clicar nela). Dá pra confirmar se o problema é só no vidro/touch (imagem aparece normal) ou se é a tela toda (sem imagem, manchada, com listras) — ajuda a decidir se troca só o touch ou o conjunto completo.',
  },
];

export default function TransmitirTela() {
  return (
    <Screen>
      <Text style={styles.h1}>Transmitir Tela (Diagnóstico)</Text>
      <Text style={styles.sub}>
        Veja a tela do celular do cliente no seu notebook via USB, antes de decidir trocar a tela.
      </Text>

      {PASSOS.map((p) => (
        <Card key={p.t} style={{ marginBottom: 10 }}>
          <Text style={styles.stepTitle}>{p.t}</Text>
          <Text style={styles.stepBody}>{p.d}</Text>
        </Card>
      ))}

      <Card style={{ borderColor: C.red, marginTop: 4 }}>
        <Text style={styles.warnTitle}>Por que não dá pra pular a autorização</Text>
        <Text style={styles.stepBody}>
          Essa caixa de "Permitir depuração USB" é do próprio sistema Android, pensada
          justamente contra acesso não autorizado a um aparelho (inclusive roubado).
          Não oferecemos nem vamos oferecer um jeito de contornar essa tela — é a mesma
          proteção que protege a loja e o cliente.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h1: { color: C.txt, fontSize: 22, fontWeight: '800', marginBottom: 4 },
  sub: { color: C.mut, fontSize: 12, marginBottom: 16 },
  stepTitle: { color: C.txt, fontSize: 14, fontWeight: '700', marginBottom: 4 },
  stepBody: { color: C.mut, fontSize: 12, lineHeight: 18 },
  warnTitle: { color: C.red, fontSize: 13, fontWeight: '800', marginBottom: 4 },
});
