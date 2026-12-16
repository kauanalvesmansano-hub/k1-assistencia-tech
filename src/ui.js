// Componentes de UI reutilizáveis
import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, SafeAreaView, TextInput, ImageBackground, Image } from 'react-native';
import { C } from './theme';

// Fundo do app: o lobo da K1 (mesma arte do panfleto), escurecido para o texto ficar legível
const FUNDO = require('../assets/fundo.jpg');
export function Screen({ children }) {
  return (
    <ImageBackground source={FUNDO} resizeMode="cover" style={{ flex: 1, backgroundColor: C.bg }} imageStyle={{ opacity: 0.22 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {children}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

// Faixa do topo com o lobo e o logo (igual ao e-mail da K1)
export function Banner({ style }) {
  return (
    <View style={[{ width: '100%', aspectRatio: 1024 / 420, borderRadius: 16, overflow: 'hidden', borderBottomWidth: 3, borderColor: C.red, marginBottom: 14, alignSelf: 'stretch' }, style]}>
      <Image source={require('../assets/email-topo.jpg')} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

export function Title({ children, sub }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={styles.title}>{children}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({ title, onPress, variant = 'primary' }) {
  const bg =
    variant === 'primary' ? C.red :
    variant === 'green' ? C.green :
    C.surface2;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: pressed ? 0.85 : 1 }]}>
      <Text style={styles.btnTxt}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, multiline, style, ...p }) {
  return (
    <View style={{ marginBottom: 12, ...style }}>
      <Text style={styles.fl}>{label}</Text>
      <TextInput placeholderTextColor={C.mut2} multiline={multiline}
        style={[styles.fi, multiline && { minHeight: 70, textAlignVertical: 'top' }]} {...p} />
    </View>
  );
}

export function Chip({ title, on, onPress, color }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && { backgroundColor: color || C.red, borderColor: color || C.red }]}>
      <Text style={{ color: on ? '#fff' : C.txt, fontSize: 13, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={{ color: C.mut, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: C.txt, fontSize: 14, fontWeight: '600', marginTop: 2 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: C.txt, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  sub: { color: C.mut, fontSize: 12, marginTop: 4 },
  card: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 12 },
  btn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  btnTxt: { color: '#fff', fontWeight: '800', fontSize: 14 },
  fl: { color: C.mut, fontSize: 11.5, fontWeight: '600', marginBottom: 6, marginLeft: 3 },
  fi: { backgroundColor: C.surface, borderColor: C.line2, borderWidth: 1, borderRadius: 12, padding: 12, color: C.txt, fontSize: 15 },
  chip: { borderWidth: 1, borderColor: C.line2, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, marginBottom: 8 },
  row: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
});
