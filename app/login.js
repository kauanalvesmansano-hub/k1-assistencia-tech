import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Field, Button } from '../src/ui';
import { C } from '../src/theme';
import { sb, configurado } from '../src/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function entrar(criar) {
    setMsg(''); setCarregando(true);
    const f = criar ? sb.auth.signUp : sb.auth.signInWithPassword;
    const { data, error } = await f.call(sb.auth, { email: email.trim(), password: senha });
    setCarregando(false);
    if (error) return setMsg(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
    if (criar && !data.session) setMsg('Conta criada! Confirme pelo link que chegou no seu e-mail e depois entre.');
  }

  return (
    <Screen>
      <View style={{ marginTop: 40, marginBottom: 24 }}>
        <Text style={styles.logo}>K1</Text>
        <Text style={styles.t}>ASSISTÊNCIA TÉCNICA</Text>
        <Text style={styles.sub}>Seu celular em boas mãos!</Text>
      </View>
      {!configurado && <Text style={styles.erro}>App sem Supabase configurado. Cadastre os Secrets no GitHub (veja o README).</Text>}
      <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="voce@email.com" />
      <Field label="Senha" value={senha} onChangeText={setSenha} secureTextEntry placeholder="mínimo 6 caracteres" />
      {msg ? <Text style={styles.erro}>{msg}</Text> : null}
      <Button title={carregando ? 'Aguarde…' : 'Entrar'} onPress={() => entrar(false)} />
      <Button title="Criar conta" variant="ghost" onPress={() => entrar(true)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: { color: C.red, fontSize: 64, fontWeight: '900', fontStyle: 'italic', textAlign: 'center' },
  t: { color: C.txt, fontSize: 22, fontWeight: '900', fontStyle: 'italic', textAlign: 'center' },
  sub: { color: C.mut, textAlign: 'center', marginTop: 4 },
  erro: { color: C.red2, marginBottom: 10, fontSize: 13 },
});
