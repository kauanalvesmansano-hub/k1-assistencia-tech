import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, AppState } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { Screen, Button, Banner } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { STATUS, reais, hoje } from '../src/os';
import { conferirPecas } from '../src/alertaPecas';
import { BUILD_ATUAL, verificarAtualizacao, instalarAtualizacao } from '../src/atualizacao';

export default function Home() {
  const [cont, setCont] = useState({});
  const [mes, setMes] = useState({ e: 0, g: 0 });
  const [wa, setWa] = useState(null);
  const [atend, setAtend] = useState(0);
  const [nova, setNova] = useState(null);
  const [faltam, setFaltam] = useState(0);
  const [baixando, setBaixando] = useState(null);
  const [aviso, setAviso] = useState('');

  async function atualizar(n) {
    try { setAviso(''); setBaixando(0); await instalarAtualizacao(n, setBaixando); }
    catch (e) { setAviso('Não foi possível baixar. Confira a internet e tente de novo.'); }
    setBaixando(null);
  }
  // confere atualização ao abrir, ao voltar para o app e a cada 30 min; pergunta antes de instalar
  useEffect(() => {
    let perguntado = 0;
    const conferir = () => verificarAtualizacao().then((n) => {
      if (!n) return;
      setNova(n);
      if (perguntado === n.build) return; perguntado = n.build;
      Alert.alert('Atualização disponível', `Tem uma versão nova do K1 Assistência Tech (versão ${n.build}). Quer atualizar agora?`,
        [{ text: 'Depois', style: 'cancel' }, { text: 'Atualizar', onPress: () => atualizar(n) }]);
    });
    conferir();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') conferir(); });
    const t = setInterval(conferir, 30 * 60 * 1000);
    return () => { sub.remove(); clearInterval(t); };
  }, []);

  useFocusEffect(useCallback(() => {
    const lerWa = () => sb.from('wa_estado').select('conectado,atualizado_em').maybeSingle()
      .then(({ data }) => setWa(data ? data.conectado && Date.now() - new Date(data.atualizado_em).getTime() < 3 * 60 * 1000 : null));
    const tw = setInterval(lerWa, 15000);
    conferirPecas().then((l) => setFaltam(l.length)).catch(() => {}); // avisa (com voz) se faltar peça
    (async () => {
      const ini = hoje().slice(0, 8) + '01';
      const [{ data: os }, { data: fin }, { data: est }] = await Promise.all([
        sb.from('ordens').select('status').neq('status', 'entregue'),
        sb.from('financeiro').select('tipo,valor').gte('data', ini),
        sb.from('wa_estado').select('conectado,atualizado_em').maybeSingle(),
      ]);
      sb.from('atendimentos').select('id', { count: 'exact', head: true }).eq('status', 'em_andamento').then(({ count }) => setAtend(count || 0));
      const c = {}; (os || []).forEach((o) => { c[o.status] = (c[o.status] || 0) + 1; }); setCont(c);
      let e = 0, g = 0; (fin || []).forEach((f) => { if (f.tipo === 'entrada') e += +f.valor; else g += +f.valor; });
      setMes({ e, g }); setWa(est ? est.conectado && Date.now() - new Date(est.atualizado_em).getTime() < 3 * 60 * 1000 : null);
    })();
    return () => clearInterval(tw);
  }, []));

  return (
    <Screen>
      <Banner />
      <View style={styles.hero}>
        <Text style={styles.hi}>K1 Assistência Técnica</Text>
        <Text style={styles.sub}>
          WhatsApp automático: {wa === null ? 'robô não configurado' : wa ? 'conectado ✅' : 'desconectado ⚠️'}
        </Text>
      </View>

      {nova ? (
        <View style={styles.upd}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>Nova versão disponível (build {nova.build})</Text>
          <Text style={{ color: '#ffd', fontSize: 12, marginTop: 2 }}>
            {baixando !== null ? `Baixando… ${Math.round(baixando * 100)}%` : 'Toque em Atualizar e depois em Instalar na tela do Android.'}
          </Text>
          {aviso ? <Text style={{ color: '#fff', fontSize: 12 }}>{aviso}</Text> : null}
          {baixando === null ? <Button title="Atualizar agora" variant="ghost" onPress={() => atualizar(nova)} /> : null}
        </View>
      ) : null}

      <View style={styles.grid}>
        {STATUS.slice(0, 4).map((s) => (
          <View key={s.id} style={[styles.stat, { borderLeftColor: s.cor, borderLeftWidth: 4 }]}>
            <Text style={styles.num}>{cont[s.id] || 0}</Text>
            <Text style={styles.lbl}>{s.nome}</Text>
          </View>
        ))}
        <View style={styles.stat}><Text style={[styles.num, { color: C.green, fontSize: 18 }]}>{reais(mes.e)}</Text><Text style={styles.lbl}>Entradas do mês</Text></View>
        <View style={styles.stat}><Text style={[styles.num, { color: C.red2, fontSize: 18 }]}>{reais(mes.g)}</Text><Text style={styles.lbl}>Gastos do mês</Text></View>
      </View>

      <Text style={styles.h3}>Ações rápidas</Text>
      <Link href="/nova-os" asChild><Button title="+ Nova Ordem de Serviço" /></Link>
      <Link href="/minhas-os" asChild><Button title="Ordens de Serviço" variant="ghost" /></Link>
      <Link href="/pecas" asChild><Button title={`Peças${faltam ? ` — ⚠️ ${faltam} em falta` : ''}`} variant="ghost" /></Link>
      <Link href="/atendimentos" asChild><Button title={`Atendimentos da IA${atend ? ` (${atend} em andamento)` : ''}`} variant="ghost" /></Link>
      <Link href="/financeiro" asChild><Button title="Financeiro (entradas e gastos)" variant="ghost" /></Link>
      <Link href="/loja" asChild><Button title="Loja e WhatsApp automático" variant="ghost" /></Link>
      <Button title="Sair da conta" variant="ghost" onPress={() => sb.auth.signOut()} />
      <Text style={{ color: C.mut2, fontSize: 11, textAlign: 'center', marginTop: 12 }}>Versão 1.0.0 · build {BUILD_ATUAL || 'dev'}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  upd: { backgroundColor: C.redDeep, borderRadius: 16, padding: 14, marginBottom: 14 },
  hero: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 18, marginBottom: 16 },
  hi: { color: C.txt, fontSize: 22, fontWeight: '800' },
  sub: { color: C.mut, fontSize: 12, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11, marginBottom: 8 },
  stat: { width: '47%', flexGrow: 1, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 16, padding: 14 },
  num: { color: C.txt, fontSize: 24, fontWeight: '800' },
  lbl: { color: C.mut, fontSize: 11, marginTop: 4 },
  h3: { color: C.txt, fontSize: 15, fontWeight: '700', marginTop: 18, marginBottom: 4 },
});
