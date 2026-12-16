// Entrar / criar conta / confirmar e-mail por código / esqueci minha senha
import React, { useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { Screen, Field, Button } from '../src/ui';
import { C } from '../src/theme';
import { sb, configurado } from '../src/supabase';

const ERROS = {
  'Invalid login credentials': 'E-mail ou senha incorretos. Se esqueceu a senha, toque em "Esqueci minha senha".',
  'Email not confirmed': 'Seu e-mail ainda não foi confirmado. Toque em "Já tenho o código" ou reenvie o e-mail.',
  'User already registered': 'Este e-mail já tem conta. Toque em Entrar ou em "Esqueci minha senha".',
  'Anonymous sign-ins are disabled': 'Preencha o e-mail e a senha.',
  'Token has expired or is invalid': 'Código errado ou vencido. Peça um novo.',
  'New password should be different from the old password.': 'A nova senha precisa ser diferente da antiga.',
};
const traduz = (m) => ERROS[m] || (/rate limit|security purposes/i.test(m) ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  : /at least 6/i.test(m) ? 'A senha precisa ter pelo menos 6 caracteres.'
  : /not authorized/i.test(m) ? 'O envio de e-mail ainda não está liberado para este endereço (falta configurar o envio de e-mails do sistema).'
  : /invalid.*email|email.*invalid/i.test(m) ? 'E-mail inválido.' : m);
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export default function Login() {
  // modo: entrar | codigo (confirmar cadastro) | esqueci | redefinir
  const [modo, setModo] = useState('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [codigo, setCodigo] = useState('');
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [carregando, setCarregando] = useState(false);
  const aviso = (t, ok = false) => setMsg({ t, ok });
  const e = email.trim().toLowerCase();

  async function rodar(fn) { setCarregando(true); try { await fn(); } finally { setCarregando(false); } }

  const entrar = () => rodar(async () => {
    if (!emailOk(e)) return aviso('Digite um e-mail válido.');
    if (senha.length < 6) return aviso('A senha precisa ter pelo menos 6 caracteres.');
    const { error } = await sb.auth.signInWithPassword({ email: e, password: senha });
    if (error) aviso(traduz(error.message));
  });

  const criar = () => rodar(async () => {
    if (!emailOk(e)) return aviso('Digite um e-mail válido.');
    if (senha.length < 6) return aviso('A senha precisa ter pelo menos 6 caracteres.');
    const { data, error } = await sb.auth.signUp({ email: e, password: senha, options: { emailRedirectTo: 'k1tech://login' } });
    if (error) return aviso(traduz(error.message));
    // e-mail que já tem conta: o sistema não avisa nem manda e-mail (por segurança)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return aviso('Este e-mail já tem conta. Toque em Entrar ou, se não lembra a senha, em "Esqueci minha senha".');
    }
    if (!data.session) { setModo('codigo'); aviso('Conta criada! Enviamos um e-mail para você. Toque no botão do e-mail ou digite aqui o código que veio nele.', true); }
  });

  const confirmarCodigo = () => rodar(async () => {
    if (codigo.trim().length < 6) return aviso('Digite o código do e-mail.');
    const { error } = await sb.auth.verifyOtp({ email: e, token: codigo.trim(), type: 'signup' });
    if (error) aviso(traduz(error.message));
  });

  const reenviar = () => rodar(async () => {
    if (!emailOk(e)) return aviso('Digite seu e-mail acima.');
    const { error } = await sb.auth.resend({ type: 'signup', email: e, options: { emailRedirectTo: 'k1tech://login' } });
    aviso(error ? traduz(error.message) : 'Se este e-mail ainda não foi confirmado, enviamos de novo. Veja também a pasta de spam.', !error);
  });

  const pedirNovaSenha = () => rodar(async () => {
    if (!emailOk(e)) return aviso('Digite o e-mail da sua conta.');
    const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: 'k1tech://nova-senha' });
    if (error) return aviso(traduz(error.message));
    setModo('redefinir'); setCodigo(''); setSenha('');
    aviso('Pronto! Se este e-mail tem conta, enviamos um código para redefinir a senha. Veja também o spam.', true);
  });

  const redefinir = () => rodar(async () => {
    if (codigo.trim().length < 6) return aviso('Digite o código do e-mail.');
    if (senha.length < 6) return aviso('A nova senha precisa ter pelo menos 6 caracteres.');
    const { error } = await sb.auth.verifyOtp({ email: e, token: codigo.trim(), type: 'recovery' });
    if (error) return aviso(traduz(error.message));
    const { error: e2 } = await sb.auth.updateUser({ password: senha });
    if (e2) aviso(traduz(e2.message)); // com a sessão aberta, o app já entra sozinho
  });

  const ir = (m) => { setModo(m); setMsg({ t: '' }); setCodigo(''); };
  const titulo = { entrar: 'Entre na sua conta', codigo: 'Confirme seu e-mail', esqueci: 'Esqueci minha senha', redefinir: 'Criar nova senha' }[modo];

  return (
    <Screen>
      <View style={styles.topo}>
        <Image source={require('../assets/icon.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.sub}>Seu celular em boas mãos!</Text>
      </View>
      <Text style={styles.h}>{titulo}</Text>
      {!configurado && <Text style={styles.erro}>App sem Supabase configurado.</Text>}

      <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="voce@email.com" />

      {modo === 'entrar' && <Field label="Senha" value={senha} onChangeText={setSenha} secureTextEntry placeholder="mínimo 6 caracteres" />}
      {(modo === 'codigo' || modo === 'redefinir') && (
        <Field label="Código que chegou no e-mail" value={codigo} onChangeText={(v) => setCodigo(v.replace(/\D/g, '').slice(0, 10))} keyboardType="number-pad" placeholder="000000" />
      )}
      {modo === 'redefinir' && <Field label="Nova senha" value={senha} onChangeText={setSenha} secureTextEntry placeholder="mínimo 6 caracteres" />}

      {msg.t ? <Text style={[styles.erro, msg.ok && { color: C.green }]}>{msg.t}</Text> : null}

      {modo === 'entrar' && (<>
        <Button title={carregando ? 'Aguarde…' : 'Entrar'} onPress={entrar} />
        <Button title="Criar conta" variant="ghost" onPress={criar} />
        <Button title="Esqueci minha senha" variant="ghost" onPress={() => ir('esqueci')} />
        <Button title="Já tenho o código de confirmação" variant="ghost" onPress={() => ir('codigo')} />
      </>)}
      {modo === 'codigo' && (<>
        <Button title={carregando ? 'Aguarde…' : 'Confirmar'} onPress={confirmarCodigo} />
        <Button title="Reenviar e-mail" variant="ghost" onPress={reenviar} />
        <Button title="Voltar" variant="ghost" onPress={() => ir('entrar')} />
      </>)}
      {modo === 'esqueci' && (<>
        <Button title={carregando ? 'Aguarde…' : 'Enviar código para o e-mail'} onPress={pedirNovaSenha} />
        <Button title="Voltar" variant="ghost" onPress={() => ir('entrar')} />
      </>)}
      {modo === 'redefinir' && (<>
        <Button title={carregando ? 'Aguarde…' : 'Salvar nova senha e entrar'} onPress={redefinir} />
        <Button title="Enviar outro código" variant="ghost" onPress={pedirNovaSenha} />
        <Button title="Voltar" variant="ghost" onPress={() => ir('entrar')} />
      </>)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topo: { alignItems: 'center', marginTop: 24, marginBottom: 12 },
  logo: { width: 200, height: 200, borderRadius: 24 },
  sub: { color: C.mut, textAlign: 'center', marginTop: 6, fontStyle: 'italic' },
  h: { color: C.txt, fontSize: 20, fontWeight: '800', marginBottom: 14, textAlign: 'center' },
  erro: { color: C.red2, marginBottom: 10, fontSize: 13 },
});
