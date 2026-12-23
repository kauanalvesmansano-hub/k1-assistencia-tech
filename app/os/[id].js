import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, Card, Button, Chip, Row } from '../../src/ui';
import MidiaOS, { apagarMidiaOS } from '../../src/MidiaOS';
import { C } from '../../src/theme';
import { sb } from '../../src/supabase';
import { STATUS, st, num, reais, dataBR } from '../../src/os';

export default function VerOS() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [o, setO] = useState(null);
  const [avisos, setAvisos] = useState([]);
  const [apagar, setApagar] = useState(false);

  const carregar = useCallback(async () => {
    const [{ data }, { data: f }] = await Promise.all([
      sb.from('ordens').select('*').eq('id', id).single(),
      sb.from('wa_fila').select('id,status,erro,criado_em').eq('ordem_id', id).order('id', { ascending: false }).limit(5),
    ]);
    setO(data); setAvisos(f || []);
  }, [id]);
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  async function mudar(status) {
    if (status === o.status) return;
    await sb.from('ordens').update({ status }).eq('id', id);
    carregar();
  }
  async function excluir() {
    if (!apagar) { setApagar(true); setTimeout(() => setApagar(false), 4000); return; }
    await apagarMidiaOS(id); // apaga também as fotos e vídeos dessa OS
    await sb.from('ordens').delete().eq('id', id);
    router.back();
  }
  function whatsManual() {
    let t = String(o.telefone || '').replace(/\D/g, ''); if (t && t.length <= 11) t = '55' + t;
    const txt = `*K1 ASSISTÊNCIA TÉCNICA*\n*OS #${num(o.numero)}* — ${o.cliente}\nAparelho: ${o.marca || ''} ${o.aparelho}\nServiço: ${[...(o.servicos || []), o.outro_servico].filter(Boolean).join(', ') || '-'}\nStatus: ${st(o.status).nome}\nValor: ${reais(o.valor)}\nGarantia: ${o.garantia || '-'}\n\nObrigado pela confiança!`;
    Linking.openURL(`https://wa.me/${t}?text=${encodeURIComponent(txt)}`);
  }

  if (!o) return <Screen><Text style={{ color: C.mut }}>Carregando…</Text></Screen>;
  const s = st(o.status);
  const ultimo = avisos[0];
  return (
    <Screen>
      <View style={styles.bar}><Text style={styles.barT}>ORDEM DE SERVIÇO</Text><Text style={styles.barT}>Nº {num(o.numero)}</Text></View>
      <Text style={[styles.status, { color: s.cor }]}>{s.nome}</Text>

      <Text style={styles.h3}>Mudar status (avisa o cliente)</Text>
      <View style={styles.wrap}>{STATUS.map((x) => <Chip key={x.id} title={x.nome} color={x.cor} on={o.status === x.id} onPress={() => mudar(x.id)} />)}</View>
      {ultimo && (
        <Text style={styles.nota}>
          Último aviso no WhatsApp: {ultimo.status === 'enviado' ? 'enviado ✅' : ultimo.status === 'pendente' ? 'na fila (sai em alguns segundos) ⏳' : 'erro ⚠️ ' + (ultimo.erro || '')}
        </Text>
      )}

      <Row label="Cliente" value={o.cliente} />
      <Row label="Telefone" value={o.telefone || '—'} />
      <Row label="Aparelho" value={`${o.marca || ''} ${o.aparelho}`} />
      {o.imei ? <Row label="IMEI" value={o.imei} /> : null}
      <Row label="Data" value={dataBR(o.data)} />
      <Row label="Serviço solicitado" value={[...(o.servicos || []), o.outro_servico].filter(Boolean).join(' • ') || '—'} />
      {o.defeito ? <Row label="Defeito" value={o.defeito} /> : null}
      <Row label="Serviços realizados" value={o.realizados || '—'} />
      <Card><Text style={{ color: C.mut, fontSize: 12 }}>Valor do serviço</Text><Text style={styles.valor}>{reais(o.valor)}</Text>
        <Text style={{ color: C.mut, fontSize: 12, marginTop: 6 }}>Pagamento: {(o.pagamento || []).join(', ') || '—'} · Garantia: {o.garantia || '—'}</Text></Card>
      {o.observacoes ? <Row label="Observações" value={o.observacoes} /> : null}
      <MidiaOS osId={o.id} />

      <Button title="Editar OS" onPress={() => router.push(`/nova-os?id=${o.id}`)} />
      <Button title="Enviar OS completa no WhatsApp" variant="ghost" onPress={whatsManual} />
      <Button title={apagar ? 'Toque de novo para EXCLUIR' : 'Excluir OS'} variant="ghost" onPress={excluir} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: C.red, borderRadius: 12, padding: 12, flexDirection: 'row', justifyContent: 'space-between' },
  barT: { color: '#fff', fontWeight: '900', fontStyle: 'italic', fontSize: 18 },
  status: { fontSize: 20, fontWeight: '800', marginVertical: 10 },
  h3: { color: C.txt, fontSize: 14, fontWeight: '700', marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  nota: { color: C.mut, fontSize: 12, marginBottom: 12 },
  valor: { color: C.txt, fontSize: 28, fontWeight: '900' },
});
