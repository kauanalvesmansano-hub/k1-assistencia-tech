// Tela aberta pelo link "redefinir senha" do e-mail
import React, { useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen, Field, Button } from '../src/ui';
import { C } from '../src/theme';
import { sb } from '../src/supabase';

export default function NovaSenha() {
  const router = useRouter();
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState('');
  async function salvar() {
    if (senha.length < 6) return setMsg('A senha precisa ter pelo menos 6 caracteres.');
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) return setMsg(error.message);
    router.replace('/');
  }
  return (
    <Screen>
      <Text style={{ color: C.txt, fontSize: 18, fontWeight: '800', marginBottom: 12 }}>Crie sua nova senha</Text>
      <Field label="Nova senha" value={senha} onChangeText={setSenha} secureTextEntry placeholder="mínimo 6 caracteres" />
      {msg ? <Text style={{ color: C.red2, marginBottom: 10 }}>{msg}</Text> : null}
      <Button title="Salvar nova senha" onPress={salvar} />
    </Screen>
  );
}
