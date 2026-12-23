// Atendimentos da IA: cada cliente com o roteiro (etapas), o que saiu do processo e ações rápidas
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Linking, ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';

const ETAPAS = [
  ['abertura', 'Abertura'], ['aparelho', 'Aparelho'], ['defeito', 'Defeito'],
  ['urgencia', 'Urgência'], ['horario', 'Horário'], ['confirmar', 'Confirmar'],
];
const ST = {
  em_andamento: { nome: 'Em andamento', cor: '#4db8ff' },
  confirmado: { nome: 'Agendado', cor: C.green },
  humano: { nome: 'Com o técnico', cor: C.amber },
  cancelado: { nome: 'Cancelado', cor: C.mut },
  venda: { nome: 'Venda separada', cor: C.green },
  convertido: { nome: 'Virou OS', cor: C.mut },
};
const FILTROS = [['', 'Todos'], ['em_andamento', 'Em andamento'], ['confirmado', 'Agendados'], ['humano', 'Com o técnico'], ['convertido', 'Viraram OS']];
const quando = (d) => { const x = new Date(d); return `${String(x.getDate()).padStart(2, '0')}/${String(x.getMonth() + 1).padStart(2, '0')} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; };
const fone = (t) => { const n = String(t || '').replace(/\D/g, '').replace(/^55/, ''); return n.length >= 10 ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : t; };

function Roteiro({ a }) {
  const feito = (k) => a.status === 'confirmado' || a.status === 'convertido' || ETAPAS.findIndex((e) => e[0] === k) < ETAPAS.findIndex((e) => e[0] === a.etapa);
  return (
    <View style={styles.grade}>
      {ETAPAS.map(([k, nome]) => {
        const atual = a.etapa === k && a.status === 'em_andamento';
        const ok = feito(k);
        return (
          <View key={k} style={[styles.etapa, atual && styles.etapaAtual, ok && styles.etapaOk]}>
            <Text style={[styles.etapaT, (atual || ok) && { color: '#fff' }]}>{ok ? '✓ ' : ''}{nome}</Text>
          </View>
        );
      })}
    </View>
  );
}

export default function Atendimentos() {
  const router = useRouter();
  const [lista, setLista] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [aberto, setAberto] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    const { data } = await sb.from('atendimentos').select('*').order('atualizado_em', { ascending: false }).limit(100);
    setLista(data || []); setCarregando(false);
  }, []);
  useFocusEffect(useCallback(() => { carregar(); const t = setInterval(carregar, 15000); return () => clearInterval(t); }, [carregar]));

  async function mudar(a, status) {
    await sb.from('atendimentos').update({ status, atualizado_em: new Date().toISOString() }).eq('id', a.id);
    carregar();
  }
  function criarOS(a) {
    const d = a.dados || {};
    const obs = [d.horario_rotulo && `Agendado pela IA: ${d.horario_rotulo}`, d.urgencia === 'urgente' && 'Cliente pediu urgência'].filter(Boolean).join(' · ');
    const p = new URLSearchParams({ atendimento: a.id, cliente: d.nome || '', telefone: a.telefone || '', aparelho: d.aparelho || '', defeito: d.defeito || '', obs });
    router.push(`/nova-os?${p.toString()}`);
  }

  const vis = lista.filter((a) => !filtro || a.status === filtro);
  const n = (s) => lista.filter((a) => a.status === s).length;

  return (
    <Screen>
      <View style={styles.resumo}>
        <View style={styles.box}><Text style={[styles.num, { color: '#4db8ff' }]}>{n('em_andamento')}</Text><Text style={styles.lbl}>Em andamento</Text></View>
        <View style={styles.box}><Text style={[styles.num, { color: C.green }]}>{n('confirmado')}</Text><Text style={styles.lbl}>Agendados</Text></View>
        <View style={styles.box}><Text style={[styles.num, { color: C.amber }]}>{n('humano')}</Text><Text style={styles.lbl}>Com o técnico</Text></View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
        {FILTROS.map(([k, nome]) => <Chip key={k} title={nome} on={filtro === k} onPress={() => setFiltro(k)} />)}
      </ScrollView>

      {vis.map((a) => {
        const d = a.dados || {};
        const s = ST[a.status] || ST.em_andamento;
        const abre = aberto === a.id;
        return (
          <Pressable key={a.id} style={styles.card} onPress={() => setAberto(abre ? null : a.id)}>
            <View style={styles.topo}>
              <View style={{ flex: 1 }}>
                <Text style={styles.nome}>{d.nome || 'Cliente sem nome'}</Text>
                <Text style={styles.sub}>{fone(a.telefone)} · {quando(a.atualizado_em)}</Text>
              </View>
              <View style={[styles.tag, { borderColor: s.cor }]}><Text style={{ color: s.cor, fontSize: 11, fontWeight: '700' }}>{s.nome}</Text></View>
            </View>

            <Roteiro a={a} />

            {(a.fora || []).length ? (
              <View style={{ marginTop: 8 }}>
                {(a.fora || []).map((f, i) => (
                  <View key={i} style={styles.fora}>
                    <Text style={styles.foraT}>FORA DO PROCESSO</Text>
                    <Text style={{ color: C.txt, fontSize: 13, fontWeight: '600' }}>✕ {f.motivo}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {abre ? (
              <View style={{ marginTop: 10 }}>
                {[['Aparelho', d.aparelho], ['Defeito', d.defeito], ['Urgência', d.urgencia === 'urgente' ? 'Urgente' : d.urgencia ? 'Normal' : null], ['Horário', d.horario_rotulo]]
                  .map(([k, v]) => (<Text key={k} style={styles.dado}><Text style={{ color: C.mut }}>{k}: </Text>{v || '—'}</Text>))}
                <View style={styles.acoes}>
                  {a.status !== 'convertido' ? <Pressable style={[styles.btn, { backgroundColor: C.red }]} onPress={() => criarOS(a)}><Text style={styles.btnT}>Criar OS</Text></Pressable> : null}
                  {a.status === 'humano'
                    ? <Pressable style={styles.btn} onPress={() => mudar(a, 'em_andamento')}><Text style={styles.btnT}>Devolver para a IA</Text></Pressable>
                    : a.status === 'em_andamento' ? <Pressable style={styles.btn} onPress={() => mudar(a, 'humano')}><Text style={styles.btnT}>Assumir conversa</Text></Pressable> : null}
                  <Pressable style={styles.btn} onPress={() => Linking.openURL(`https://wa.me/${String(a.telefone).replace(/\D/g, '')}`)}><Text style={styles.btnT}>WhatsApp</Text></Pressable>
                  {['em_andamento', 'confirmado', 'humano'].includes(a.status) ? <Pressable style={styles.btn} onPress={() => mudar(a, 'cancelado')}><Text style={styles.btnT}>Cancelar</Text></Pressable> : null}
                </View>
              </View>
            ) : <Text style={styles.dica}>Toque para ver os dados e as ações</Text>}
          </Pressable>
        );
      })}
      {!carregando && !vis.length && <Text style={{ color: C.mut, textAlign: 'center', marginTop: 30 }}>Nenhum atendimento ainda. Quando um cliente pedir conserto no WhatsApp, ele aparece aqui.</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  resumo: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  box: { flex: 1, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 14, padding: 12 },
  num: { fontSize: 24, fontWeight: '900' },
  lbl: { color: C.mut, fontSize: 11 },
  card: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 },
  topo: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  nome: { color: C.txt, fontSize: 16, fontWeight: '800' },
  sub: { color: C.mut, fontSize: 12, marginTop: 2 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  etapa: { width: '31.5%', borderWidth: 1, borderColor: C.line2, borderRadius: 10, paddingVertical: 8, alignItems: 'center', backgroundColor: C.bg },
  etapaAtual: { backgroundColor: '#1f6feb', borderColor: '#4db8ff' },
  etapaOk: { backgroundColor: '#123d22', borderColor: C.green },
  etapaT: { color: C.mut, fontSize: 12, fontWeight: '700' },
  fora: { borderWidth: 1, borderStyle: 'dashed', borderColor: C.amber, backgroundColor: '#2a1d05', borderRadius: 10, padding: 8, marginTop: 6 },
  foraT: { color: C.amber, fontSize: 9, fontWeight: '800', marginBottom: 2 },
  dado: { color: C.txt, fontSize: 14, marginBottom: 4 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  btn: { backgroundColor: C.line2, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  btnT: { color: '#fff', fontWeight: '700', fontSize: 13 },
  dica: { color: C.mut2, fontSize: 11, marginTop: 8 },
});
