import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Switch, Image } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { Screen, Field, Button, Card } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';

const VAZIO = { nome: 'K1 Assistência Técnica', endereco: '', horario: '', maps_link: '', robo_url: '', tabela_precos: '', info_extra: '', ia_ligada: true, avisos_ligados: true, responder_audio: true, avisos_audio: false, formas_pagamento: 'Pix, dinheiro e cartão',
  horarios: { seg: '08:00-18:00', ter: '08:00-18:00', qua: '08:00-18:00', qui: '08:00-18:00', sex: '08:00-18:00', sab: '08:00-12:00', dom: '' } };
const DIAS = [['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'], ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo']];

export default function Loja() {
  const [l, setL] = useState(VAZIO);
  const [wa, setWa] = useState(null);
  const [msg, setMsg] = useState('');
  const set = (k) => (v) => setL((x) => ({ ...x, [k]: v }));

  useFocusEffect(useCallback(() => {
    sb.from('lojas').select('*').maybeSingle().then(({ data }) => data && setL({ ...VAZIO, ...data }));
    const ler = () => sb.from('wa_estado').select('*').maybeSingle().then(({ data }) => setWa(data));
    ler();
    const t = setInterval(ler, 8000); // atualiza o QR Code e o status sozinho
    return () => clearInterval(t);
  }, []));

  async function salvar() {
    const { dono, criado_em, ...dados } = l;
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.from('lojas').upsert({ dono: u.user.id, ...dados });
    setMsg(error ? error.message : 'Salvo ✅'); setTimeout(() => setMsg(''), 2500);
  }

  return (
    <Screen>
      <Card>
        <Text style={styles.h3}>WhatsApp automático</Text>
        <Text style={{ color: C.mut, fontSize: 13 }}>
          Status do robô: {!wa ? 'ainda não ligado' : wa.conectado ? 'conectado ✅' : 'esperando ler o QR Code ⚠️'}
        </Text>
        {wa && !wa.conectado && wa.qr ? (
          <View style={{ alignItems: 'center', marginTop: 12 }}>
            <Image source={{ uri: wa.qr }} style={{ width: 240, height: 240, borderRadius: 8 }} />
            <Text style={{ color: C.mut, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
              No celular do chip da loja: WhatsApp → Aparelhos conectados → Conectar aparelho → aponte para este QR Code.
              {'\n'}Abra esta tela em outro aparelho (ex.: notebook) para conseguir escanear.
            </Text>
          </View>
        ) : null}
        <View style={styles.sw}><Text style={styles.swT}>Avisar cliente quando o status mudar</Text><Switch value={l.avisos_ligados} onValueChange={set('avisos_ligados')} trackColor={{ true: C.red }} /></View>
        <View style={styles.sw}><Text style={styles.swT}>IA própria da K1 responde os clientes</Text><Switch value={l.ia_ligada} onValueChange={set('ia_ligada')} trackColor={{ true: C.red }} /></View>
        <View style={styles.sw}><Text style={styles.swT}>Responder em áudio quando o cliente mandar áudio</Text><Switch value={l.responder_audio} onValueChange={set('responder_audio')} trackColor={{ true: C.red }} /></View>
        <View style={styles.sw}><Text style={styles.swT}>Avisos de status também em áudio</Text><Switch value={l.avisos_audio} onValueChange={set('avisos_audio')} trackColor={{ true: C.red }} /></View>
      </Card>

      <Text style={styles.h3}>Dados que a IA usa para responder</Text>
      <Field label="Nome da loja" value={l.nome} onChangeText={set('nome')} />
      <Field label="Endereço" value={l.endereco} onChangeText={set('endereco')} placeholder="Rua..., nº, bairro, cidade" />
      <Field label="Link do Google Maps" value={l.maps_link} onChangeText={set('maps_link')} autoCapitalize="none" />
      <Text style={styles.h3}>Horário de funcionamento</Text>
      <Text style={{ color: C.mut, fontSize: 12, marginBottom: 8 }}>Formato 08:00-18:00. Com almoço: 08:00-12:00,13:30-18:00. Vazio = fechado.</Text>
      {DIAS.map(([d, nome]) => (
        <Field key={d} label={nome} value={(l.horarios || {})[d] || ''} placeholder="fechado"
          onChangeText={(v) => setL((x) => ({ ...x, horarios: { ...(x.horarios || {}), [d]: v } }))} />
      ))}
      <Field label="Tabela de preços" value={l.tabela_precos} onChangeText={set('tabela_precos')} multiline placeholder={'Troca de tela Galaxy A12: R$ 250\nBateria iPhone 11: R$ 180'} />
      <Field label="Formas de pagamento" value={l.formas_pagamento} onChangeText={set('formas_pagamento')} placeholder="Pix, dinheiro e cartão (até 3x)" />
      <Field label="Outras informações (garantia, etc.)" value={l.info_extra} onChangeText={set('info_extra')} multiline />
      {msg ? <Text style={{ color: C.green }}>{msg}</Text> : null}
      <Button title="Salvar" onPress={salvar} />
      <Link href="/treinar-ia" asChild><Button title="Treinar a IA da loja" variant="ghost" /></Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h3: { color: C.txt, fontSize: 15, fontWeight: '800', marginBottom: 8, marginTop: 4 },
  sw: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  swT: { color: C.txt, flex: 1, fontSize: 14 },
});
