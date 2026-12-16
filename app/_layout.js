import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '../src/theme';
import * as Linking from 'expo-linking';
import { sb } from '../src/supabase';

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
    if (!sessao && !naTelaLogin && seg[0] !== 'privacidade') router.replace('/login');
    if (sessao && naTelaLogin) router.replace('/');
  }, [sessao, seg]);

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
        <Stack.Screen name="index" options={{ title: 'K1 Assistência Tech' }} />
        <Stack.Screen name="nova-senha" options={{ title: 'Nova senha' }} />
        <Stack.Screen name="login" options={{ title: 'Entrar', headerShown: false }} />
        <Stack.Screen name="nova-os" options={{ title: 'Ordem de Serviço' }} />
        <Stack.Screen name="os/[id]" options={{ title: 'Ordem de Serviço' }} />
        <Stack.Screen name="financeiro" options={{ title: 'Financeiro' }} />
        <Stack.Screen name="atendimentos" options={{ title: 'Atendimentos da IA' }} />
        <Stack.Screen name="treinar-ia" options={{ title: 'Treinar a IA' }} />
        <Stack.Screen name="loja" options={{ title: 'Loja e WhatsApp' }} />
        <Stack.Screen name="diagnostico" options={{ title: 'Diagnóstico' }} />
        <Stack.Screen name="desbloqueio" options={{ title: 'Desbloqueio' }} />
        <Stack.Screen name="minhas-os" options={{ title: 'Minhas OS' }} />
        <Stack.Screen name="transmitir-tela" options={{ title: 'Transmitir Tela' }} />
        <Stack.Screen name="trial" options={{ title: 'Assinatura' }} />
        <Stack.Screen name="privacidade" options={{ title: 'Privacidade' }} />
      </Stack>
    </>
  );
}
