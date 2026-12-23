import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Switch, Image } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { Screen, Field, Button, Card, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';

const VAZIO = { nome: 'K1 Assistência Técnica', endereco: '', horario: '', maps_link: '', robo_url: '', tabela_precos: '', info_extra: '', ia_ligada: true, avisos_ligados: true, responder_audio: true, avisos_audio: false, formas_pagamento: 'Pix, dinheiro e cartão', pix_chave: '', pix_nome: '', pix_cidade: '', atendente_nome: 'Júlia', voz: 'feminina', atender_ligacao: true,
  horarios: { seg: '08:00-18:00', ter: '08:00-18:00', qua: '08:00-18:00', qui: '08:00-18:00', sex: '08:00-18:00', sab: '08:00-12:00', dom: '' } };
const ROBO = 'https://k1-robo-whatsapp.onrender.com';
const DIAS = [['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'], ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo']];

export default function Loja() {
  const [l, setL] = useState(VAZIO);
  const [wa, setWa] = useState(null);
  const [msg, setMsg] = useState('');
  const [numero, setNumero] = useState('');
  const [pedidoMsg, setPedidoMsg] = useState('');
  const set = (k) => (v) => setL((x) => ({ ...x, [k]: v }));

  useFocusEffect(useCallback(() => {
    sb.from('lojas').select('*').maybeSingle().then(({ data }) => data && setL({ ...VAZIO, ...data }));
    const ler = () => sb.from('wa_estado').select('*').maybeSingle().then(({ data }) => setWa(data));
    const acordar = () => fetch(ROBO).catch(() => {}); // o servidor gratuito dorme; isso acorda ele
    acordar(); ler();
    const t = setInterval(ler, 4000); // atualiza o QR Code, o código e o status sozinho
    const t2 = setInterval(acordar, 5 * 60 * 1000);
    return () => { clearInterval(t); clearInterval(t2); };
  }, []));

  const vivo = wa && Date.now() - new Date(wa.atualizado_em).getTime() < 3 * 60 * 1000;

  async function pedirCodigo() {
    setPedidoMsg('Gerando o código… aguarde até 1 minuto.');
    fetch(ROBO).catch(() => {});
    const { error } = await sb.rpc('pedir_codigo_whatsapp', { numero });
    if (error) setPedidoMsg(error.message.includes('inválido') ? 'Número inválido. Use DDD + número, ex.: 44 99999-9999' : 'Erro: ' + error.message);
  }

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
        <Text style={{ color: wa?.conectado && vivo ? C.green : C.mut, fontSize: wa?.conectado && vivo ? 16 : 13, fontWeight: wa?.conectado && vivo ? '800' : '400' }}>
          Status do robô: {!wa ? 'ainda não ligado' : !vivo ? 'robô fora do ar — acordando… ⏳' : wa.conectado ? 'WhatsApp CONECTADO ✅' : 'esperando conectar o WhatsApp ⚠️'}
        </Text>
        {wa && !wa.conectado ? (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.h4}>Opção 1 — Conectar pelo número (mais fácil, pelo próprio celular)</Text>
            <Field label="Número do WhatsApp da loja (com DDD)" value={numero} onChangeText={setNumero} keyboardType="phone-pad" placeholder="44 99999-9999" />
            <Button title="Gerar código de conexão" onPress={pedirCodigo} />
            {wa.codigo && wa.codigo !== 'ERRO' ? (
              <View style={{ alignItems: 'center', marginTop: 10 }}>
                <Text selectable style={{ color: C.txt, fontSize: 34, fontWeight: '900', letterSpacing: 4 }}>{wa.codigo}</Text>
                <Text style={styles.dica}>
                  No WhatsApp da loja: ⋮ → Aparelhos conectados → Conectar aparelho → toque em “Conectar com número de telefone” (embaixo) → digite este código.
                </Text>
              </View>
            ) : wa.codigo === 'ERRO' ? <Text style={{ color: C.red, marginTop: 6 }}>Não deu para gerar o código. Tente de novo em 1 minuto.</Text>
              : pedidoMsg ? <Text style={styles.dica}>{pedidoMsg}</Text> : null}

            <Text style={[styles.h4, { marginTop: 16 }]}>Opção 2 — Ler o QR Code (precisa de outro aparelho mostrando a tela)</Text>
            {wa.qr && Date.now() - new Date(wa.atualizado_em).getTime() < 70000 ? (
              <View style={{ alignItems: 'center' }}>
                <Image source={{ uri: wa.qr }} style={{ width: 240, height: 240, borderRadius: 8 }} />
                <Text style={styles.dica}>
                  O QR Code aparece aqui no app e no notebook. Escaneie com o celular da loja: WhatsApp → Aparelhos conectados → Conectar aparelho.
                </Text>
              </View>
            ) : <Text style={styles.dica}>Acordando o robô e gerando um QR Code novo… aguarde até 1 minuto.</Text>}
          </View>
        ) : null}
        <View style={styles.sw}><Text style={styles.swT}>Avisar cliente quando o status mudar</Text><Switch value={l.avisos_ligados} onValueChange={set('avisos_ligados')} trackColor={{ true: C.red }} /></View>
        <View style={styles.sw}><Text style={styles.swT}>IA própria da K1 responde os clientes</Text><Switch value={l.ia_ligada} onValueChange={set('ia_ligada')} trackColor={{ true: C.red }} /></View>
        <View style={styles.sw}><Text style={styles.swT}>Responder em áudio quando o cliente mandar áudio</Text><Switch value={l.responder_audio} onValueChange={set('responder_audio')} trackColor={{ true: C.red }} /></View>
        <Text style={[styles.h4, { marginTop: 14 }]}>Atendente</Text>
        <Field label="Nome da atendente (como ela se apresenta)" value={l.atendente_nome} onChangeText={set('atendente_nome')} placeholder="Júlia" />
        <Text style={{ color: C.mut, fontSize: 12, marginBottom: 6 }}>Voz dos áudios</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[['feminina', 'Feminina (Francisca)'], ['thalita', 'Feminina jovem (Thalita)'], ['masculina', 'Masculina (Antônio)']].map(([v, t]) => (
            <Chip key={v} title={t} on={(l.voz || 'feminina') === v} onPress={() => set('voz')(v)} />
          ))}
        </View>
        <View style={styles.sw}><Text style={styles.swT}>Quando o cliente ligar: recusar e responder na hora com áudio</Text><Switch value={l.atender_ligacao !== false} onValueChange={set('atender_ligacao')} trackColor={{ true: C.red }} /></View>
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
      <Text style={{ color: '#fff', fontWeight: 'bold', marginTop: 14 }}>💠 Pix da loja</Text>
      <Text style={{ color: C.mut, fontSize: 12, marginBottom: 4 }}>A IA manda o Pix copia e cola com o valor certo e o QR Code para o cliente (venda de aparelho, OS pronta ou quando ele perguntar). O dinheiro cai direto na sua conta, sem taxa. Celular: coloque com DDD, ex.: (44) 99999-9999.</Text>
      <Field label="Chave Pix (CPF, CNPJ, celular, e-mail ou aleatória)" value={l.pix_chave || ''} onChangeText={set('pix_chave')} autoCapitalize="none" placeholder="(44) 99999-9999" maxLength={77} />
      <Field label="Nome de quem recebe (igual no banco)" value={l.pix_nome || ''} onChangeText={set('pix_nome')} placeholder="João da Silva" maxLength={60} />
      <Field label="Cidade" value={l.pix_cidade || ''} onChangeText={set('pix_cidade')} placeholder="Maringá" maxLength={40} />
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
  h4: { color: C.txt, fontSize: 14, fontWeight: '800', marginBottom: 6 },
  dica: { color: C.mut, fontSize: 12, textAlign: 'center', marginTop: 8 },
});
