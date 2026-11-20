import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Card, Button } from '../src/ui';
import { C } from '../src/theme';

function Field({ label, placeholder, value, onChangeText, multiline }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fl}>{label}</Text>
      <TextInput
        style={[styles.fi, multiline && { height: 72, textAlignVertical: 'top' }]}
        placeholder={placeholder}
        placeholderTextColor={C.mut2}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
      />
    </View>
  );
}

export default function NovaOS() {
  const router = useRouter();
  const [nome, setNome] = useState('');
  const [tel, setTel] = useState('');
  const [modelo, setModelo] = useState('');
  const [defeito, setDefeito] = useState('');

  return (
    <Screen>
      <Text style={styles.h3}>Dados do cliente</Text>
      <Field label="Nome do cliente" placeholder="João Silva" value={nome} onChangeText={setNome} />
      <Field label="Telefone / WhatsApp" placeholder="(43) 99999-9999" value={tel} onChangeText={setTel} />

      <Text style={styles.h3}>Dados do aparelho</Text>
      <Field label="Marca e modelo" placeholder="Samsung Galaxy A54" value={modelo} onChangeText={setModelo} />
      <Field label="Defeito relatado" placeholder="Tela trincada e não liga" value={defeito} onChangeText={setDefeito} multiline />

      <View style={styles.alert}>
        <Text style={{ color: C.red2, fontWeight: '700', fontSize: 12 }}>Evidências obrigatórias</Text>
        <Text style={{ color: C.mut, fontSize: 11, marginTop: 4 }}>
          Na próxima etapa, grave 1 vídeo e no mínimo 3 fotos do aparelho na entrada.
        </Text>
      </View>

      <Button title="Próximo: registrar evidências" onPress={() => router.push('/minhas-os')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  h3: { color: C.txt, fontSize: 15, fontWeight: '700', marginBottom: 8, marginTop: 6 },
  fl: { color: C.mut, fontSize: 11.5, fontWeight: '600', marginBottom: 7, marginLeft: 3 },
  fi: { backgroundColor: C.surface, borderColor: C.line2, borderWidth: 1, borderRadius: 13, padding: 14, color: C.txt, fontSize: 14 },
  alert: { backgroundColor: 'rgba(255,59,59,0.08)', borderColor: 'rgba(255,59,59,0.3)', borderWidth: 1, borderRadius: 13, padding: 13, marginVertical: 8 },
});
