import { Text as RNText } from 'react-native';
import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '../src/theme';
import * as Linking from 'expo-linking';
import { sb } from '../src/supabase';
import { iniciarAvisoAgenda } from '../src/avisoAgenda';

export default function Layout() {
  const [sessao, setSessao] = useState(undefined);
  const router = useRouter();
  const seg = useSegments();

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSessao(s));
    // link de confirmação do e-mail (k1tech://login#access_token=...): já entra na conta
    const abrirLink = (url) => {
      if (!url || !url.includes('access_token')) return;
      const p = Object.fromEntries(url.split(/[#?]/).slice(1).join('&').split('&').map((x) => x.split('=').map(decodeURIComponent)));
      if (p.access_token && p.refresh_token) {
        sb.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token })
          .then(() => { if (p.type === 'recovery') setTimeout(() => router.replace('/nova-senha'), 300); });
      }
    };
    Linking.getInitialURL().then(abrirLink);
    const sub = Linking.addEventListener('url', ({ url }) => abrirLink(url));
    return () => { data.subscription.unsubscribe(); sub.remove(); };
  }, []);

  useEffect(() => {
    if (sessao === undefined) return;
    const naTelaLogin = seg[0] === 'login';
    if (!sessao && !naTelaLogin) router.replace('/login');
    if (sessao && naTelaLogin) router.replace('/');
  }, [sessao, seg]);

  // fala em voz alta quando um cliente marca horário pela IA do WhatsApp
  useEffect(() => (sessao ? iniciarAvisoAgenda() : undefined), [sessao?.user?.id]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.txt,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'K1 Assistência Tech', headerTitle: () => (
          <RNText style={{ fontSize: 22, fontWeight: '900', color: C.txt }}><RNText style={{ color: C.red }}>K1</RNText> Assistência Tech</RNText>) }} />
        <Stack.Screen name="nova-senha" options={{ title: 'Nova senha' }} />
        <Stack.Screen name="login" options={{ title: 'Entrar', headerShown: false }} />
        <Stack.Screen name="nova-os" options={{ title: 'Ordem de Serviço' }} />
        <Stack.Screen name="os/[id]" options={{ title: 'Ordem de Serviço' }} />
        <Stack.Screen name="financeiro" options={{ title: 'Financeiro' }} />
        <Stack.Screen name="atendimentos" options={{ title: 'Atendimentos da IA' }} />
        <Stack.Screen name="treinar-ia" options={{ title: 'Treinar a IA' }} />
        <Stack.Screen name="loja" options={{ title: 'Loja e WhatsApp' }} />
        <Stack.Screen name="minhas-os" options={{ title: 'Minhas OS' }} />
        <Stack.Screen name="pecas" options={{ title: 'Peças / Estoque' }} />
        <Stack.Screen name="vendas" options={{ title: 'Venda Dispositivo' }} />
      </Stack>
    </>
  );
}
