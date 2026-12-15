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

  const ERROS = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar (veja a caixa de entrada e o spam).',
    'User already registered': 'Este e-mail já tem conta. Toque em Entrar.',
    'Anonymous sign-ins are disabled': 'Preencha o e-mail e a senha.',
  };
  const traduz = (m) => ERROS[m] || (/rate limit/i.test(m) ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
    : /at least 6/i.test(m) ? 'A senha precisa ter pelo menos 6 caracteres.'
    : /invalid.*email|email.*invalid/i.test(m) ? 'E-mail inválido.' : m);

  async function entrar(criar) {
    setMsg('');
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setMsg('Digite um e-mail válido.');
    if (senha.length < 6) return setMsg('A senha precisa ter pelo menos 6 caracteres.');
    setCarregando(true);
    const { data, error } = criar
      ? await sb.auth.signUp({ email: e, password: senha, options: { emailRedirectTo: 'k1tech://login' } })
      : await sb.auth.signInWithPassword({ email: e, password: senha });
    setCarregando(false);
    if (error) return setMsg(traduz(error.message));
    if (criar && !data.session) setMsg('Conta criada! Abra o e-mail de confirmação NO CELULAR e toque no link — o app abre já confirmado. Depois é só entrar.');
  }

  async function reenviar() {
    const e = email.trim().toLowerCase();
    if (!e) return setMsg('Digite seu e-mail acima.');
    const { error } = await sb.auth.resend({ type: 'signup', email: e, options: { emailRedirectTo: 'k1tech://login' } });
    setMsg(error ? traduz(error.message) : 'E-mail de confirmação reenviado. Veja também a pasta de spam.');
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
      {msg ? <Text style={[styles.erro, /criada|reenviado|confirmada/.test(msg) && { color: C.green }]}>{msg}</Text> : null}
      <Button title={carregando ? 'Aguarde…' : 'Entrar'} onPress={() => entrar(false)} />
      <Button title="Criar conta" variant="ghost" onPress={() => entrar(true)} />
      <Button title="Reenviar e-mail de confirmação" variant="ghost" onPress={reenviar} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: { color: C.red, fontSize: 64, fontWeight: '900', fontStyle: 'italic', textAlign: 'center' },
  t: { color: C.txt, fontSize: 22, fontWeight: '900', fontStyle: 'italic', textAlign: 'center' },
  sub: { color: C.mut, textAlign: 'center', marginTop: 4 },
  erro: { color: C.red2, marginBottom: 10, fontSize: 13 },
});
