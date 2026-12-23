import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, AppState, Pressable, Image } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons as Ic } from '@expo/vector-icons';
import { Screen, Button } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { STATUS, reais, hoje } from '../src/os';
import { conferirPecas } from '../src/alertaPecas';
import { BUILD_ATUAL, verificarAtualizacao, instalarAtualizacao } from '../src/atualizacao';

export default function Home() {
  const router = useRouter();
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

  // tocar no cartão do WhatsApp: conectar o robô ou sair da conta
  const menuConta = () => Alert.alert('K1 Assistência Técnica', `WhatsApp automático: ${wa === null ? 'robô não configurado' : wa ? 'conectado' : 'desconectado'}`, [
    { text: 'Conectar o WhatsApp', onPress: () => router.push('/loja') },
    { text: 'Sair da conta', style: 'destructive', onPress: () => Alert.alert('Sair da conta', 'Tem certeza que quer sair?', [
      { text: 'Cancelar', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: () => sb.auth.signOut() }]) },
    { text: 'Fechar', style: 'cancel' },
  ]);
  const ICONES = { aguardando: ['shield-check', 'clock-outline'], aguardando_peca: ['cog', 'package-variant-closed'], manutencao: ['wrench', 'cellphone'], realizado: ['check-circle', 'flag-checkered'] };
  const acoes = [
    { t: 'Nova Ordem de Serviço', i: 'plus-circle', fundo: 'clipboard-check-outline', href: '/nova-os', destaque: true },
    { t: 'Ordens de Serviço', i: 'cube-outline', fundo: 'clipboard-text-outline', href: '/minhas-os' },
    { t: `Peças${faltam ? ` — ⚠️ ${faltam} em falta` : ''}`, i: 'package-variant', fundo: 'cogs', href: '/pecas' },
    { t: `Atendimentos da IA${atend ? ` (${atend} em andamento)` : ''}`, i: 'robot-outline', fundo: 'message-text-outline', href: '/atendimentos' },
    { t: 'Financeiro (entradas e gastos)', i: 'wallet-outline', fundo: 'database', href: '/financeiro' },
    { t: 'Loja e WhatsApp automático', i: 'storefront-outline', fundo: 'whatsapp', href: '/loja' },
    { t: 'Venda Dispositivo', i: 'cellphone-arrow-down', fundo: 'cart-outline', href: '/vendas' },
  ];

  return (
    <Screen>
      <View style={styles.banner}><Image source={require('../assets/banner-home.jpg')} resizeMode="cover" style={{ width: '100%', height: '100%' }} /></View>

      <Pressable style={styles.hero} onPress={menuConta}>
        <Ic name="shield-check" size={40} color={C.red} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.hi}>K1 Assistência Técnica</Text>
          <Text style={styles.sub}>WhatsApp automático: {wa === null ? 'robô não configurado' : wa ? 'conectado ✅' : 'desconectado ⚠️'}</Text>
        </View>
        <Listras />
      </Pressable>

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
          <View key={s.id} style={styles.stat}>
            <Ic name={ICONES[s.id][0]} size={30} color="#fff" />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.num}>{cont[s.id] || 0}</Text>
              <Text style={styles.lbl}>{s.nome}</Text>
            </View>
            <Ic name={ICONES[s.id][1]} size={28} color={s.id === 'aguardando' ? C.red : '#fff'} />
            <Listras />
          </View>
        ))}
        <View style={[styles.stat, styles.statVerde]}>
          <Ic name="cash-multiple" size={30} color={C.green} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.num, { color: C.green, fontSize: 19 }]} numberOfLines={1} adjustsFontSizeToFit>{reais(mes.e)}</Text>
            <Text style={styles.lbl}>Entradas do mês</Text>
          </View>
          <Ic name="chart-line-variant" size={26} color={C.green} />
        </View>
        <View style={styles.stat}>
          <Ic name="database" size={30} color={C.red} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.num, { color: C.red2, fontSize: 19 }]} numberOfLines={1} adjustsFontSizeToFit>{reais(mes.g)}</Text>
            <Text style={styles.lbl}>Gastos do mês</Text>
          </View>
          <Ic name="chart-bar" size={26} color={C.red} />
        </View>
      </View>

      <View style={styles.secao}>
        <Ic name="lightning-bolt" size={30} color={C.red} />
        <Text style={styles.h3}>Ações rápidas</Text>
        <View style={styles.secaoLinha} />
      </View>
      {acoes.map((a) => (
        <Pressable key={a.href} onPress={() => router.push(a.href)} style={({ pressed }) => [styles.acao, a.destaque && styles.acaoDestaque, pressed && { opacity: 0.75 }]}>
          <Ic name={a.i} size={30} color="#fff" />
          <Text style={styles.acaoT} numberOfLines={1}>{a.t}</Text>
          <Ic name={a.fundo} size={34} color="rgba(255,255,255,0.25)" style={{ marginRight: 8 }} />
          <Ic name="chevron-double-right" size={30} color={C.red} />
        </Pressable>
      ))}

      <View style={styles.rodape}>
        <View style={styles.rodapeLinha} />
        <Ic name="shield-check" size={22} color={C.red} />
        <Text style={styles.versao}>Versão 1.0.0 • build {BUILD_ATUAL || 'dev'}</Text>
        <View style={styles.rodapeLinha} />
      </View>
    </Screen>
  );
}

// as listras vermelhas no canto dos cartões (igual ao desenho)
function Listras() {
  return (
    <View style={styles.listras} pointerEvents="none">
      {[0, 1, 2, 3].map((k) => <View key={k} style={styles.listra} />)}
    </View>
  );
}

const borda = { borderColor: C.red, borderWidth: 1.5, shadowColor: C.red, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 8 };
const styles = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8, borderBottomWidth: 2, borderColor: C.red, paddingBottom: 6 },
  topoK1: { color: C.red, fontSize: 26, fontWeight: '900' },
  topoT: { color: '#fff', fontSize: 24, fontWeight: '800' },
  banner: { width: '100%', aspectRatio: 720 / 294, borderRadius: 18, overflow: 'hidden', marginBottom: 12, ...borda },
  upd: { backgroundColor: C.redDeep, borderRadius: 16, padding: 14, marginBottom: 14 },
  hero: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0c0606', borderRadius: 18, padding: 16, marginBottom: 14, overflow: 'hidden', ...borda },
  hi: { color: C.txt, fontSize: 19, fontWeight: '800' },
  sub: { color: '#ddd', fontSize: 13, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11, marginBottom: 6 },
  stat: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#0c0606', borderRadius: 16, padding: 12, minHeight: 82, overflow: 'hidden', ...borda },
  statVerde: { borderColor: C.green, shadowColor: C.green },
  num: { color: C.txt, fontSize: 26, fontWeight: '800' },
  lbl: { color: '#ddd', fontSize: 12, marginTop: 2 },
  listras: { position: 'absolute', right: 6, bottom: 6, flexDirection: 'row', gap: 4 },
  listra: { width: 7, height: 16, backgroundColor: C.red, opacity: 0.85, transform: [{ skewX: '-25deg' }] },
  secao: { flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: 10 },
  h3: { color: C.txt, fontSize: 20, fontWeight: '800', marginLeft: 6 },
  secaoLinha: { flex: 1, height: 3, backgroundColor: C.red, marginLeft: 12, borderRadius: 2 },
  acao: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0c0606', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10, ...borda },
  acaoDestaque: { backgroundColor: '#8f0a10' },
  acaoT: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '700', marginLeft: 14 },
  rodape: { flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 6, gap: 8 },
  rodapeLinha: { flex: 1, height: 2, backgroundColor: C.red, opacity: 0.6 },
  versao: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
