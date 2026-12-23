import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Image, ImageBackground } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { Screen, Field, Button, Chip } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';
import { reais, hoje } from '../src/os';

// Venda de dispositivos: o técnico cadastra os aparelhos à venda; a IA do WhatsApp oferece aos clientes
// e separa o aparelho para quem quer comprar (aparece em "Clientes interessados").
const BALDE = 'pecas-fotos';
const FUNDO_FORM = require('../assets/fundo.jpg');
const ESTADOS = ['Novo', 'Seminovo', 'Usado'];
const VAZIO = { marca: '', modelo: '', memoria: '', cor: '', estado: 'Seminovo', bateria: '', garantia: '90 dias', preco: '', quantidade: '1', observacao: '' };
const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function bytes(b64) {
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
const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function Vendas() {
  const [lista, setLista] = useState([]);
  const [interesses, setInteresses] = useState([]);
  const [fotos, setFotos] = useState({});
  const [f, setF] = useState(VAZIO);
  const [editando, setEditando] = useState(null);
  const [msg, setMsg] = useState('');
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const aviso = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3000); };

  const ler = async () => {
    const [{ data: ap }, { data: it }] = await Promise.all([
      sb.from('aparelhos_venda').select('*').order('modelo'),
      sb.from('vendas_interesse').select('*').eq('status', 'separado').order('criado_em', { ascending: false }).limit(50),
    ]);
    setLista(ap || []); setInteresses(it || []);
    const caminhos = (ap || []).map((a) => a.foto).filter(Boolean);
    if (caminhos.length) {
      const { data } = await sb.storage.from(BALDE).createSignedUrls(caminhos, 3600);
      const m = {}; (data || []).forEach((x) => { if (x.signedUrl) m[x.path] = x.signedUrl; }); setFotos(m);
    }
  };
  useFocusEffect(useCallback(() => { ler(); }, []));

  async function salvar() {
    if (!f.modelo.trim()) return setMsg('Digite o modelo do aparelho.');
    const preco = Number(String(f.preco).replace(',', '.'));
    if (!(preco > 0)) return setMsg('Digite o preço de venda.');
    const bat = f.bateria ? parseInt(f.bateria, 10) : null;
    const dados = { marca: f.marca.trim() || null, modelo: f.modelo.trim(), memoria: f.memoria.trim() || null, cor: f.cor.trim() || null,
      estado: f.estado, bateria: bat >= 0 && bat <= 100 ? bat : null, garantia: f.garantia.trim() || null, preco,
      quantidade: Math.max(0, parseInt(f.quantidade, 10) || 0), observacao: f.observacao.trim().slice(0, 300) || null, alterado_em: new Date().toISOString() };
    const { error } = editando ? await sb.from('aparelhos_venda').update(dados).eq('id', editando) : await sb.from('aparelhos_venda').insert(dados);
    if (error) return setMsg('Erro: ' + error.message);
    setF(VAZIO); setEditando(null); aviso('Salvo ✅ — a IA já pode oferecer este aparelho'); ler();
  }
  const editar = (a) => { setEditando(a.id); setF({ marca: a.marca || '', modelo: a.modelo, memoria: a.memoria || '', cor: a.cor || '', estado: a.estado,
    bateria: a.bateria != null ? String(a.bateria) : '', garantia: a.garantia || '', preco: String(a.preco).replace('.', ','), quantidade: String(a.quantidade), observacao: a.observacao || '' }); };
  async function mudarQtd(a, d) {
    const q = Math.max(0, a.quantidade + d);
    setLista((l) => l.map((x) => (x.id === a.id ? { ...x, quantidade: q } : x)));
    await sb.from('aparelhos_venda').update({ quantidade: q, alterado_em: new Date().toISOString() }).eq('id', a.id);
  }
  function apagar(a) {
    Alert.alert('Apagar aparelho', `Tirar "${a.modelo}" da venda?`, [{ text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: async () => {
        if (a.foto) await sb.storage.from(BALDE).remove([a.foto]);
        await sb.from('aparelhos_venda').delete().eq('id', a.id); ler(); } }]);
  }
  async function foto(a) {
    const usar = async (cam) => {
      const perm = cam ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return aviso('Permissão negada para ' + (cam ? 'câmera' : 'galeria'));
      const r = cam ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
      if (r.canceled || !r.assets?.[0]) return;
      try {
        const peq = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 700 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG });
        const b64 = await FileSystem.readAsStringAsync(peq.uri, { encoding: FileSystem.EncodingType.Base64 });
        const { data: u } = await sb.auth.getUser();
        const caminho = `${u.user.id}/aparelhos/${a.id}.jpg`;
        const { error } = await sb.storage.from(BALDE).upload(caminho, bytes(b64), { contentType: 'image/jpeg', upsert: true });
        if (error) return aviso('Erro ao enviar a foto: ' + error.message);
        await sb.from('aparelhos_venda').update({ foto: caminho }).eq('id', a.id);
        aviso('Foto salva ✅'); ler();
      } catch (e) { aviso('Erro na foto: ' + (e?.message || e)); }
    };
    Alert.alert(a.modelo, 'Foto do aparelho', [{ text: 'Tirar foto', onPress: () => usar(true) }, { text: 'Escolher da galeria', onPress: () => usar(false) }, { text: 'Cancelar', style: 'cancel' }]);
  }
  // cliente que a IA separou: vendido (baixa no estoque + entrada no financeiro) ou desistiu
  function resolver(it) {
    const ap = lista.find((a) => a.id === it.aparelho_id);
    Alert.alert(it.nome || it.telefone, `${it.aparelho_texto || 'Aparelho'}`, [
      { text: 'Vendido ✅', onPress: async () => {
        await sb.from('vendas_interesse').update({ status: 'vendido' }).eq('id', it.id);
        if (ap) {
          await sb.from('aparelhos_venda').update({ quantidade: Math.max(0, ap.quantidade - 1), alterado_em: new Date().toISOString() }).eq('id', ap.id);
          await sb.from('financeiro').insert({ tipo: 'entrada', descricao: `Venda: ${ap.modelo}${ap.memoria ? ' ' + ap.memoria : ''} — ${it.nome || it.telefone}`,
            valor: ap.preco, data: hoje(), categoria: 'Venda', automatico: true });
        }
        aviso('Venda registrada e entrada lançada no financeiro'); ler(); } },
      { text: 'Desistiu', onPress: async () => { await sb.from('vendas_interesse').update({ status: 'desistiu' }).eq('id', it.id); ler(); } },
      { text: 'Fechar', style: 'cancel' },
    ]);
  }

  return (
    <Screen>
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
      {interesses.length ? (
        <View style={styles.box}>
          <Text style={styles.h3}>🔥 Clientes interessados ({interesses.length})</Text>
          {interesses.map((it) => (
            <Pressable key={it.id} style={styles.interesse} onPress={() => resolver(it)}>
              <Text style={{ color: '#fff', fontWeight: '800' }}>{it.nome || 'Cliente'} · {it.telefone}</Text>
              <Text style={{ color: '#ffd', fontSize: 12 }}>{it.aparelho_texto} · separado em {dataHora(it.criado_em)}{it.separado_ate ? ` até ${dataHora(it.separado_ate)}` : ''}</Text>
              <Text style={{ color: '#fcc', fontSize: 11 }}>Toque para marcar como vendido ou desistiu</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {editando ? <Text style={styles.editandoAviso}>✏️ Editando "{f.modelo}" — role até o fim da tela</Text> : null}

      {lista.map((a) => (
        <View key={a.id} style={[styles.item, a.quantidade <= 0 && { opacity: 0.6 }]}>
          <Pressable style={styles.foto} onPress={() => foto(a)}>
            {a.foto && fotos[a.foto] ? <Image source={{ uri: fotos[a.foto] }} style={styles.fotoImg} /> : <Text style={styles.fotoVazia}>📷{'\n'}foto</Text>}
          </Pressable>
          <Pressable style={{ flex: 1 }} onPress={() => editar(a)} onLongPress={() => apagar(a)}>
            <Text style={styles.nome}>{[a.marca, a.modelo, a.memoria].filter(Boolean).join(' ')}</Text>
            <Text style={styles.preco}>{reais(a.preco)}</Text>
            <Text style={{ color: C.mut, fontSize: 12 }}>{[a.estado, a.cor, a.bateria != null ? `bateria ${a.bateria}%` : null, a.garantia ? `garantia ${a.garantia}` : null].filter(Boolean).join(' · ')}</Text>
            {a.quantidade <= 0 ? <Text style={{ color: C.red, fontSize: 12, fontWeight: '800' }}>ESGOTADO — a IA não oferece</Text> : null}
          </Pressable>
          <Pressable style={styles.btn} onPress={() => mudarQtd(a, -1)}><Text style={styles.btnT}>−</Text></Pressable>
          <Text style={styles.qtd}>{a.quantidade}</Text>
          <Pressable style={styles.btn} onPress={() => mudarQtd(a, 1)}><Text style={styles.btnT}>+</Text></Pressable>
        </View>
      ))}
      {!lista.length ? <Text style={{ color: C.mut, textAlign: 'center', marginVertical: 10 }}>Nenhum aparelho à venda ainda. Cadastre abaixo e a IA começa a vender no WhatsApp.</Text> : null}
      <Text style={styles.dica}>Toque na foto para trocar · toque no aparelho para editar · segure para apagar · + − estoque</Text>

      <ImageBackground source={FUNDO_FORM} resizeMode="cover" style={styles.formFundo} imageStyle={{ opacity: 0.28, borderRadius: 18 }}>
        <Text style={styles.formTitulo}>{editando ? '✏️ Editar aparelho' : '📱 Adicionar aparelho à venda'}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="Marca" value={f.marca} onChangeText={set('marca')} placeholder="Apple" /></View>
          <View style={{ flex: 1.4 }}><Field label="Modelo *" value={f.modelo} onChangeText={set('modelo')} placeholder="iPhone 11" /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="Memória" value={f.memoria} onChangeText={set('memoria')} placeholder="128GB" /></View>
          <View style={{ flex: 1 }}><Field label="Cor" value={f.cor} onChangeText={set('cor')} placeholder="Preto" /></View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>{ESTADOS.map((e) => <Chip key={e} title={e} on={f.estado === e} onPress={() => set('estado')(e)} />)}</View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Field label="Bateria (%)" value={f.bateria} onChangeText={set('bateria')} keyboardType="number-pad" placeholder="89" /></View>
          <View style={{ flex: 1 }}><Field label="Garantia" value={f.garantia} onChangeText={set('garantia')} placeholder="90 dias" /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1.4 }}><Field label="Preço de venda (R$) *" value={f.preco} onChangeText={set('preco')} keyboardType="decimal-pad" placeholder="1.899,00" /></View>
          <View style={{ flex: 1 }}><Field label="Quantidade" value={f.quantidade} onChangeText={set('quantidade')} keyboardType="number-pad" /></View>
        </View>
        <Field label="Detalhes para a IA contar ao cliente" value={f.observacao} onChangeText={set('observacao')} placeholder="Revisado, sem marcas de uso, acompanha carregador" />
        <Button title={editando ? 'Salvar alterações' : 'Colocar à venda'} onPress={salvar} />
        {editando ? <Button title="Cancelar edição" variant="ghost" onPress={() => { setEditando(null); setF(VAZIO); }} /> : null}
      </ImageBackground>
    </Screen>
  );
}

const styles = StyleSheet.create({
  msg: { color: C.green, fontWeight: '700', marginBottom: 6 },
  formFundo: { backgroundColor: '#0c0606', borderRadius: 18, padding: 16, marginBottom: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: C.red, shadowColor: C.red, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  formTitulo: { color: '#fff', fontSize: 18, fontWeight: '900', marginBottom: 10, textShadowColor: C.red, textShadowRadius: 8 },
  box: { backgroundColor: '#3a0a0d', borderRadius: 14, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: C.red },
  interesse: { backgroundColor: C.redDeep, borderRadius: 10, padding: 10, marginTop: 8 },
  h3: { color: C.txt, fontSize: 15, fontWeight: '800', marginBottom: 6 },
  editandoAviso: { color: C.txt, backgroundColor: C.surface2, borderRadius: 8, padding: 8, marginBottom: 6, fontSize: 12 },
  item: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: C.line, gap: 8 },
  foto: { width: 64, height: 64, borderRadius: 10, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fotoImg: { width: 64, height: 64 },
  fotoVazia: { color: C.mut, fontSize: 11, textAlign: 'center' },
  nome: { color: C.txt, fontSize: 15, fontWeight: '700' },
  preco: { color: C.green, fontSize: 16, fontWeight: '900', marginVertical: 2 },
  qtd: { color: C.txt, fontSize: 20, fontWeight: '900', minWidth: 28, textAlign: 'center' },
  btn: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  btnT: { color: C.txt, fontSize: 22, fontWeight: '800' },
  dica: { color: C.mut2, fontSize: 11, textAlign: 'center', marginTop: 4, marginBottom: 12 },
});
