import React from 'react';
import { Text } from 'react-native';
import { Screen, Card, Button } from '../src/ui';
import { C } from '../src/theme';

const ITENS = [
  ['1. Dados que coletamos', 'Nome, WhatsApp, documento, nota fiscal, IMEI, fotos e descrição do defeito.'],
  ['2. Por que usamos', 'Executar o conserto, orçar, verificar a procedência do aparelho e contato sobre o serviço.'],
  ['3. Compartilhamento', 'Só o necessário: consulta de IMEI (Celular Seguro/Anatel) e provedor de pagamento. Nunca vendemos dados.'],
  ['4. Prazo de guarda', 'Pelo tempo do serviço e pelos prazos legais da nota. Depois, descarte seguro.'],
  ['5. Segurança', 'Dados criptografados e com acesso restrito à equipe. Documento e nota são tratados como sensíveis.'],
  ['6. Seus direitos', 'Acessar, corrigir, portar ou excluir seus dados e revogar o consentimento quando quiser.'],
  ['7. Encarregado (DPO)', 'privacidade@k1assistencia.com.br'],
];

export default function Privacidade() {
  return (
    <Screen>
      <Text style={{ color: C.txt, fontSize: 20, fontWeight: '800' }}>Política de Privacidade</Text>
      <Text style={{ color: C.mut, fontSize: 11, marginBottom: 14 }}>LGPD (Lei 13.709/18) · atualizada em 18/11/2026</Text>
      {ITENS.map(([t, p]) => (
        <Card key={t}>
          <Text style={{ color: C.txt, fontWeight: '700', fontSize: 13 }}>{t}</Text>
          <Text style={{ color: C.mut, fontSize: 12, marginTop: 6, lineHeight: 18 }}>{p}</Text>
        </Card>
      ))}
      <Button title="Solicitar / excluir meus dados" variant="ghost" />
    </Screen>
  );
}
