import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, Alert, Image, ImageBackground } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { Screen, Field, Button } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { emFalta, conferirPecas } from '../src/alertaPecas';

const VAZIA = { nome: '', quantidade: '0', minimo: '1', custo: '', observacao: '' };
const PADRAO = ['Tela', 'Bateria', 'Conector de carga']; // já vêm cadastradas na primeira vez
const BALDE = 'pecas-fotos';
// imagens prontas das peças padrão (aparecem até o técnico tirar uma foto de verdade)
const IMG_PADRAO = { tela: require('../assets/pecas/tela.png'), bateria: require('../assets/pecas/bateria.png'), conector: require('../assets/pecas/conector.png') };
const imgPadrao = (nome) => { const n = String(nome || '').toLowerCase(); return n.includes('tela') || n.includes('display') ? IMG_PADRAO.tela : n.includes('bateria') ? IMG_PADRAO.bateria : n.includes('conector') ? IMG_PADRAO.conector : null; };
const FUNDO_FORM = require('../assets/fundo.jpg');
const DESFAZER_MS = 2 * 60 * 1000; // tocou "+" por engano: o "−" logo em seguida desfaz o gasto

const reais = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function base64ParaBytes(b64) {
  const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let bin = '';
  if (typeof global.atob === 'function') bin = global.atob(b64);
  else {
    const s = b64.replace(/[^A-Za-z0-9+/]/g, '');
    for (let i = 0; i < s.length; i += 4) {
      const n = (T.indexOf(s[i]) << 18) | (T.indexOf(s[i + 1]) << 12) | ((T.indexOf(s[i + 2]) & 63) << 6) | (T.indexOf(s[i + 3]) & 63);
      bin += String.fromCharCode((n >> 16) & 255);
      if (s[i + 2]) bin += String.fromCharCode((n >> 8) & 255);
      if (s[i + 3]) bin += String.fromCharCode(n & 255);
    }
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export default function Pecas() {
  const [lista, setLista] = useState([]);
  const [fotos, setFotos] = useState({});
  const [f, setF] = useState(VAZIA);
  const [editando, setEditando] = useState(null);
  const [busca, setBusca] = useState('');
  const [msg, setMsg] = useState('');
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const aviso = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3000); };

  async function lerFotos(pecas) {
    const caminhos = pecas.map((p) => p.foto).filter(Boolean);
    if (!caminhos.length) return setFotos({});
    const { data } = await sb.storage.from(BALDE).createSignedUrls(caminhos, 3600);
    const m = {};
    (data || []).forEach((x) => { if (x.signedUrl) m[x.path] = x.signedUrl; });
    setFotos(m);
  }

  const ler = async () => {
    const { data } = await sb.from('pecas').select('*').order('nome');
    let pecas = data || [];
    // primeira vez nesta conta: já deixa Tela, Bateria e Conector de carga cadastradas
    const { data: u } = await sb.auth.getUser();
    const chave = `k1_pecas_padrao_${u?.user?.id || ''}`;
    if (u?.user && !(await AsyncStorage.getItem(chave))) {
      const tem = new Set(pecas.map((p) => p.nome.trim().toLowerCase()));
      const faltam = PADRAO.filter((n) => !tem.has(n.toLowerCase())).map((nome) => ({ nome, quantidade: 0, minimo: 1 }));
      if (faltam.length) {
        const { error } = await sb.from('pecas').insert(faltam);
        if (!error) pecas = ((await sb.from('pecas').select('*').order('nome')).data) || pecas;
      }
      await AsyncStorage.setItem(chave, '1');
    }
    setLista(pecas);
    lerFotos(pecas);
  };
  useFocusEffect(useCallback(() => { ler(); }, []));

  async function salvar() {
    if (!f.nome.trim()) return setMsg('Digite o nome da peça.');
    const dados = { nome: f.nome.trim(), quantidade: parseInt(f.quantidade, 10) || 0, minimo: parseInt(f.minimo, 10) || 0,
      custo: f.custo ? Number(String(f.custo).replace(',', '.')) : null, observacao: f.observacao || null, alterado_em: new Date().toISOString() };
    const { error } = editando ? await sb.from('pecas').update(dados).eq('id', editando) : await sb.from('pecas').insert(dados);
    if (error) return setMsg('Erro: ' + error.message);
    setF(VAZIA); setEditando(null); aviso('Salvo ✅');
    await ler(); conferirPecas();
  }

  // "+" = comprou uma unidade: entra o gasto no financeiro do mês. "−" = tirou/usou uma unidade.
  async function mudar(p, d) {
    if (d < 0 && Number(p.quantidade) <= 0) return;
    const q = Math.max(0, Number(p.quantidade) + d);
    setLista((l) => l.map((x) => (x.id === p.id ? { ...x, quantidade: q } : x)));
    const { error } = await sb.from('pecas').update({ quantidade: q, alterado_em: new Date().toISOString() }).eq('id', p.id);
    if (error) { aviso('Erro: ' + error.message); return ler(); }
    const custo = Number(p.custo) || 0;
    if (d > 0 && custo > 0) {
      const { error: e2 } = await sb.from('financeiro').insert({ tipo: 'gasto', descricao: `Compra de peça: ${p.nome} (1 un.)`,
        valor: custo, data: hojeLocal(), categoria: 'Peças', automatico: true, peca_id: p.id });
      aviso(e2 ? 'Estoque somado, mas o gasto não foi lançado: ' + e2.message : `Gasto de ${reais(custo)} lançado no financeiro do mês`);
    } else if (d > 0) {
      aviso('Estoque somado. Coloque o valor da peça para o gasto entrar no financeiro.');
    } else {
      // desfaz o "+" tocado por engano há pouco (apaga o gasto automático mais recente dessa peça)
      const desde = new Date(Date.now() - DESFAZER_MS).toISOString();
      const { data: rec } = await sb.from('financeiro').select('id').eq('peca_id', p.id).eq('automatico', true)
        .gte('criado_em', desde).order('criado_em', { ascending: false }).limit(1);
      if (rec?.length) { await sb.from('financeiro').delete().eq('id', rec[0].id); aviso('Compra desfeita: o gasto saiu do financeiro'); }
    }
    conferirPecas();
  }

  async function foto(p) {
    const usar = async (deCamera) => {
      const perm = deCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return aviso('Permissão negada para ' + (deCamera ? 'câmera' : 'galeria'));
      const r = deCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
      if (r.canceled || !r.assets?.[0]) return;
      try {
        const peq = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 600 } }],
          { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG });
        const b64 = await FileSystem.readAsStringAsync(peq.uri, { encoding: FileSystem.EncodingType.Base64 });
        const { data: u } = await sb.auth.getUser();
        const caminho = `${u.user.id}/${p.id}.jpg`;
        const { error } = await sb.storage.from(BALDE).upload(caminho, base64ParaBytes(b64), { contentType: 'image/jpeg', upsert: true });
        if (error) return aviso('Erro ao enviar a foto: ' + error.message);
        await sb.from('pecas').update({ foto: caminho, alterado_em: new Date().toISOString() }).eq('id', p.id);
        aviso('Foto salva ✅'); ler();
      } catch (e) { aviso('Erro na foto: ' + (e?.message || e)); }
    };
    const opcoes = [{ text: 'Tirar foto', onPress: () => usar(true) }, { text: 'Escolher da galeria', onPress: () => usar(false) }];
    if (p.foto) opcoes.push({ text: 'Remover foto', style: 'destructive', onPress: async () => {
      await sb.storage.from(BALDE).remove([p.foto]); await sb.from('pecas').update({ foto: null }).eq('id', p.id); ler(); } });
    Alert.alert(p.nome, 'Foto da peça', [...opcoes, { text: 'Cancelar', style: 'cancel' }]);
  }

  function apagar(p) {
    Alert.alert('Apagar peça', `Apagar "${p.nome}" do estoque?`, [{ text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: async () => {
        if (p.foto) await sb.storage.from(BALDE).remove([p.foto]);
        await sb.from('pecas').delete().eq('id', p.id); ler(); } }]);
  }
  const editar = (p) => { setEditando(p.id); setF({ nome: p.nome, quantidade: String(p.quantidade), minimo: String(p.minimo), custo: p.custo ? String(p.custo).replace('.', ',') : '', observacao: p.observacao || '' }); };

  const faltando = lista.filter(emFalta);
  const q = busca.toLowerCase();
  const vis = lista.filter((p) => p.nome.toLowerCase().includes(q));

  return (
    <Screen>
      {faltando.length ? (
        <Pressable style={styles.alerta} onPress={() => conferirPecas({ forcar: true })}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>⚠️ {faltando.length} peça(s) em falta</Text>
          <Text style={{ color: '#ffe', fontSize: 12 }}>{faltando.map((p) => `${p.nome} (${p.quantidade})`).join(', ')} — toque para ouvir o aviso</Text>
        </Pressable>
      ) : null}
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      {editando ? <Text style={styles.editandoAviso}>✏️ Editando "{f.nome}" — role até o fim da tela</Text> : null}

      <TextInput style={styles.busca} placeholder="Buscar peça" placeholderTextColor={C.mut2} value={busca} onChangeText={setBusca} />
      {vis.map((p) => {
        const falta = emFalta(p);
        const url = p.foto ? fotos[p.foto] : null;
        return (
          <View key={p.id} style={[styles.item, falta && { borderColor: C.red, borderWidth: 2 }]}>
            <Pressable style={styles.foto} onPress={() => foto(p)}>
              {url ? <Image source={{ uri: url }} style={styles.fotoImg} /> : imgPadrao(p.nome) ? <Image source={imgPadrao(p.nome)} style={styles.fotoImg} /> : <Text style={styles.fotoVazia}>📷{'\n'}foto</Text>}
            </Pressable>
            <Pressable style={{ flex: 1 }} onPress={() => editar(p)} onLongPress={() => apagar(p)}>
              <Text style={styles.nome}>{p.nome}</Text>
              <Text style={styles.valor}>{Number(p.custo) > 0 ? reais(p.custo) : 'sem valor'}</Text>
              <Text style={{ color: falta ? C.red : C.mut, fontSize: 12 }}>
                {falta ? (Number(p.quantidade) <= 0 ? 'ACABOU' : 'POUCAS UNIDADES') + ' · ' : ''}aviso com {p.minimo} ou menos{p.observacao ? ` · ${p.observacao}` : ''}
              </Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={() => mudar(p, -1)}><Text style={styles.btnT}>−</Text></Pressable>
            <Text style={[styles.qtd, falta && { color: C.red }]}>{p.quantidade}</Text>
            <Pressable style={styles.btn} onPress={() => mudar(p, 1)}><Text style={styles.btnT}>+</Text></Pressable>
          </View>
        );
      })}
      {!lista.length ? <Text style={{ color: C.mut, textAlign: 'center', marginTop: 10 }}>Nenhuma peça cadastrada ainda.</Text> : null}
      <Text style={styles.dica}>Toque na foto para trocar · toque na peça para editar · segure para apagar{'\n'}+ comprou (entra o gasto no financeiro) · − tirou/usou uma peça</Text>

      <ImageBackground source={FUNDO_FORM} resizeMode="cover" style={styles.formFundo} imageStyle={{ opacity: 0.28, borderRadius: 18 }}>
        <Text style={styles.formTitulo}>{editando ? '✏️ Editar peça' : '➕ Adicionar peça'}</Text>
        <Field label="Nome da peça" value={f.nome} onChangeText={set('nome')} placeholder="Tela Galaxy A12" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="Quantidade" value={f.quantidade} onChangeText={set('quantidade')} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="Avisar quando chegar a" value={f.minimo} onChangeText={set('minimo')} keyboardType="number-pad" /></View>
        </View>
        <Field label="Valor da peça (R$)" value={f.custo} onChangeText={set('custo')} keyboardType="decimal-pad" placeholder="quanto você paga nela" />
        <Field label="Observação / fornecedor" value={f.observacao} onChangeText={set('observacao')} placeholder="opcional" />
        <Button title={editando ? 'Salvar alterações' : 'Adicionar peça'} onPress={salvar} />
        {editando ? <Button title="Cancelar edição" variant="ghost" onPress={() => { setEditando(null); setF(VAZIA); }} /> : null}
      </ImageBackground>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h3: { color: C.txt, fontSize: 15, fontWeight: '800', marginBottom: 8 },
  formFundo: { backgroundColor: '#0c0606', borderRadius: 18, padding: 16, marginBottom: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: C.red, shadowColor: C.red, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  formTitulo: { color: '#fff', fontSize: 18, fontWeight: '900', marginBottom: 10, textShadowColor: C.red, textShadowRadius: 8 },
  alerta: { backgroundColor: C.red, borderRadius: 12, padding: 12, marginBottom: 10 },
  msg: { color: C.green, fontWeight: '700', marginBottom: 6 },
  editandoAviso: { color: C.txt, backgroundColor: C.surface2, borderRadius: 8, padding: 8, marginBottom: 6, fontSize: 12 },
  busca: { backgroundColor: C.surface, color: C.txt, borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: C.line, gap: 8 },
  foto: { width: 58, height: 58, borderRadius: 10, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fotoImg: { width: 58, height: 58 },
  fotoVazia: { color: C.mut, fontSize: 11, textAlign: 'center' },
  nome: { color: C.txt, fontSize: 15, fontWeight: '700' },
  valor: { color: C.green, fontSize: 14, fontWeight: '800', marginVertical: 2 },
  qtd: { color: C.txt, fontSize: 20, fontWeight: '900', minWidth: 30, textAlign: 'center' },
  btn: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  btnT: { color: C.txt, fontSize: 22, fontWeight: '800' },
  dica: { color: C.mut2, fontSize: 11, textAlign: 'center', marginTop: 4, marginBottom: 12 },
});
