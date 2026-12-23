// Fotos e vídeos do aparelho na Ordem de Serviço (opcional: o técnico usa se quiser).
// Ficam na gaveta PRIVADA "os-midia", na pasta <conta>/os/<id da OS>/ — só a conta do técnico vê.
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, Alert, Linking, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';
import { sb, SUPABASE_URL, SUPABASE_KEY } from './supabase';
import { C } from './theme';

const BALDE = 'os-midia';
const MAX_VIDEO_MB = 40;

async function minhaPasta(osId) {
  const { data } = await sb.auth.getUser();
  return `${data.user.id}/os/${osId}`;
}

// apaga todas as fotos e vídeos de uma OS (usado quando a OS é excluída)
export async function apagarMidiaOS(osId) {
  try {
    const pasta = await minhaPasta(osId);
    const { data } = await sb.storage.from(BALDE).list(pasta, { limit: 200 });
    if (data?.length) await sb.storage.from(BALDE).remove(data.map((f) => `${pasta}/${f.name}`));
  } catch { /* sem internet: fica para depois */ }
}

// envia o arquivo direto do celular para a gaveta (sem carregar o vídeo inteiro na memória)
async function enviar(uri, caminho, tipo) {
  const { data: s } = await sb.auth.getSession();
  const r = await FileSystem.uploadAsync(`${SUPABASE_URL}/storage/v1/object/${BALDE}/${caminho}`, uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: { Authorization: `Bearer ${s.session.access_token}`, apikey: SUPABASE_KEY, 'Content-Type': tipo, 'x-upsert': 'false' },
  });
  if (r.status < 200 || r.status >= 300) {
    let msg = r.body; try { msg = JSON.parse(r.body).message || msg; } catch {}
    throw new Error(msg || `erro ${r.status}`);
  }
}

export default function MidiaOS({ osId }) {
  const [itens, setItens] = useState([]);
  const [enviando, setEnviando] = useState('');

  const ler = useCallback(async () => {
    try {
      const pasta = await minhaPasta(osId);
      const { data } = await sb.storage.from(BALDE).list(pasta, { limit: 100, sortBy: { column: 'name', order: 'asc' } });
      const arqs = (data || []).filter((f) => f.name && !f.name.startsWith('.'));
      if (!arqs.length) return setItens([]);
      const caminhos = arqs.map((f) => `${pasta}/${f.name}`);
      const { data: urls } = await sb.storage.from(BALDE).createSignedUrls(caminhos, 3600);
      setItens(caminhos.map((c, i) => ({ caminho: c, video: c.endsWith('.mp4'), url: urls?.[i]?.signedUrl })));
    } catch { /* sem internet */ }
  }, [osId]);
  useEffect(() => { ler(); }, [ler]);

  async function capturar(tipo) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Câmera', 'Permissão da câmera negada.');
    const r = tipo === 'video'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, videoMaxDuration: 30, quality: 0.5 })
      : await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7 });
    if (r.canceled || !r.assets?.[0]) return;
    try {
      setEnviando(tipo === 'video' ? 'Enviando vídeo…' : 'Enviando foto…');
      const pasta = await minhaPasta(osId);
      const nome = `${Date.now()}`;
      if (tipo === 'video') {
        const info = await FileSystem.getInfoAsync(r.assets[0].uri, { size: true });
        if (info.size && info.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`vídeo maior que ${MAX_VIDEO_MB} MB — grave um pouco mais curto`);
        await enviar(r.assets[0].uri, `${pasta}/${nome}.mp4`, 'video/mp4');
      } else {
        const peq = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 1200 } }], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG });
        await enviar(peq.uri, `${pasta}/${nome}.jpg`, 'image/jpeg');
      }
      await ler();
    } catch (e) {
      Alert.alert('Não foi possível enviar', String(e?.message || e));
    } finally { setEnviando(''); }
  }

  function abrir(it) {
    Alert.alert(it.video ? 'Vídeo do aparelho' : 'Foto do aparelho', '', [
      { text: it.video ? 'Assistir' : 'Ver em tamanho grande', onPress: () => it.url && Linking.openURL(it.url) },
      { text: 'Apagar', style: 'destructive', onPress: async () => { await sb.storage.from(BALDE).remove([it.caminho]); ler(); } },
      { text: 'Fechar', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.box}>
      <Text style={styles.titulo}>📸 Fotos e vídeo do aparelho</Text>
      <Text style={styles.sub}>Opcional: registre como o aparelho chegou (riscos, trincas, marcas). Só você vê.</Text>
      <View style={styles.botoes}>
        <Pressable style={styles.btn} onPress={() => capturar('foto')} disabled={!!enviando}><Text style={styles.btnT}>📷 Tirar foto</Text></Pressable>
        <Pressable style={styles.btn} onPress={() => capturar('video')} disabled={!!enviando}><Text style={styles.btnT}>🎥 Gravar vídeo (até 30s)</Text></Pressable>
      </View>
      {enviando ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}><ActivityIndicator color={C.red} /><Text style={{ color: C.txt }}>{enviando}</Text></View> : null}
      <View style={styles.grade}>
        {itens.map((it) => (
          <Pressable key={it.caminho} style={styles.mini} onPress={() => abrir(it)}>
            {it.video ? <View style={styles.videoMini}><Text style={{ color: '#fff', fontSize: 26 }}>▶</Text><Text style={{ color: '#ccc', fontSize: 10 }}>vídeo</Text></View>
              : it.url ? <Image source={{ uri: it.url }} style={styles.miniImg} /> : null}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#0c0606', borderRadius: 16, padding: 14, marginVertical: 10, borderWidth: 1.5, borderColor: C.red },
  titulo: { color: '#fff', fontSize: 16, fontWeight: '900' },
  sub: { color: C.mut, fontSize: 12, marginTop: 2 },
  botoes: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btn: { flex: 1, backgroundColor: C.redDeep, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  btnT: { color: '#fff', fontWeight: '800', fontSize: 13 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  mini: { width: 74, height: 74, borderRadius: 10, overflow: 'hidden', backgroundColor: C.surface2 },
  miniImg: { width: 74, height: 74 },
  videoMini: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#222' },
});
