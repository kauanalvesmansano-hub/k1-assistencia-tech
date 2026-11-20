import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen, Card, Button } from '../src/ui';
import { C } from '../src/theme';

const DAYS = 15;
const MS = DAYS * 864e5;
const KEY = 'k1_trial_start';

// AVISO DE SEGURANÇA: esta contagem está no aparelho só para demonstração.
// No app real, o início do teste e o bloqueio dos R$ 50 DEVEM ficar no
// servidor, amarrados à conta da loja — senão o cliente reinstala/limpa os
// dados e volta ao teste grátis. Ver DATA_RULES.md.

export default function Trial() {
  const [left, setLeft] = useState(MS);

  useEffect(() => {
    let timer;
    (async () => {
      let start = parseInt(await AsyncStorage.getItem(KEY), 10);
      if (!start || isNaN(start)) {
        start = Date.now();
        await AsyncStorage.setItem(KEY, String(start));
      }
      const end = start + MS;
      const tick = () => setLeft(Math.max(0, end - Date.now()));
      tick();
      timer = setInterval(tick, 1000);
    })();
    return () => clearInterval(timer);
  }, []);

  const expired = left <= 0;
  const d = Math.floor(left / 864e5);
  const h = Math.floor((left % 864e5) / 36e5);
  const m = Math.floor((left % 36e5) / 6e4);
  const s = Math.floor((left % 6e4) / 1e3);
  const pad = (n) => String(n).padStart(2, '0');

  if (expired) {
    return (
      <Screen>
        <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
          <Text style={{ color: C.red2, fontSize: 20, fontWeight: '800' }}>Seu teste grátis terminou</Text>
          <Text style={{ color: C.mut, fontSize: 12, marginTop: 6, textAlign: 'center' }}>
            Seus dados estão salvos. Assine para continuar.
          </Text>
          <Text style={{ color: C.txt, fontSize: 48, fontWeight: '800', marginTop: 18 }}>R$ 50<Text style={{ fontSize: 16, color: C.mut }}>/mês</Text></Text>
          <Text style={{ color: C.mut2, fontSize: 11 }}>por loja · cobrança todo dia 10</Text>
        </Card>
        <Button title="Assinar por R$ 50/mês" variant="green" />
      </Screen>
    );
  }

  return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: 24, borderColor: 'rgba(42,209,103,0.35)' }}>
        <Text style={{ color: C.green, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>TESTE GRÁTIS ATIVO</Text>
        <Text style={{ color: C.mut, fontSize: 12, marginTop: 14 }}>Tempo restante</Text>
        <Text style={styles.timer}>{d}d {pad(h)}h {pad(m)}m {pad(s)}s</Text>
        <Text style={{ color: C.mut2, fontSize: 11, marginTop: 10 }}>de {DAYS} dias grátis</Text>
      </Card>
      <Text style={{ color: C.mut, fontSize: 12, textAlign: 'center', marginVertical: 8 }}>
        Depois do teste, continue por R$ 50/mês.
      </Text>
      <Button title="Assinar agora" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  timer: { color: C.txt, fontSize: 30, fontWeight: '800', marginTop: 6 },
});
