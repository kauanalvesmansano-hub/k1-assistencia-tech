import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '../src/theme';

export default function Layout() {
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
        <Stack.Screen name="nova-os" options={{ title: 'Nova Ordem de Serviço' }} />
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
