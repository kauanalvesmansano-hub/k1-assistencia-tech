// Componentes de UI reutilizáveis
import React from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, SafeAreaView } from 'react-native';
import { C } from './theme';

export function Screen({ children }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {children}
      </ScrollView>
    </SafeAreaView>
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
  row: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10 },
});
