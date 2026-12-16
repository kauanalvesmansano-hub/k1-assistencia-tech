# K1 Assistência Tech — App (React Native / Expo)

App de gestão de assistência técnica de celular. Esta é a **base real** do
app, pronta para gerar um **APK Android** automaticamente pelo GitHub.

> Foi gerada a partir do protótipo do K1. As telas principais já estão aqui;
> as demais (diagnóstico, desbloqueio, ofertas, etc.) entram nas próximas
> versões reaproveitando o mesmo padrão em `src/`.

## Como gerar o APK (sem instalar nada no seu PC)

1. Crie um repositório no seu GitHub (ex.: `k1-assistencia-tech`).
2. Suba estes arquivos para a branch `main`.
3. O GitHub Actions (`.github/workflows/build-apk.yml`) roda sozinho,
   compila o APK nos servidores do GitHub e publica em **Releases**.
4. Baixe o `app-debug.apk` na aba **Releases** do repositório e instale no
   celular (ative "Instalar de fontes desconhecidas").

> O build roda no GitHub porque é lá que tem o Android SDK. Não precisa de
> conta no Expo nem de Android Studio no seu computador.

## Rodar no celular durante o desenvolvimento

```bash
npm install
npx expo start
```
Abra no app **Expo Go** (Android) escaneando o QR code.

## Estrutura
```
app/            telas (expo-router)
  index.js        Início
  nova-os.js      Nova Ordem de Serviço
  minhas-os.js    Lista de OS
  trial.js        Teste grátis 15 dias + cobrança R$ 50
  privacidade.js  Política de Privacidade (LGPD)
src/            tema e componentes de UI
DATA_RULES.md   regras de dados do cliente (LGPD)
```

## Importante (segurança)
- A contagem dos 15 dias e a cobrança estão no app **só para demonstração**.
  No app real, isso vai para o **servidor** (ver `DATA_RULES.md`).
- Chave Pix e credenciais **nunca** no código do app — só no backend.

---

## OS online + financeiro + WhatsApp automático (Supabase + robô)

### 1. Banco (Supabase — grátis)
1. Crie um projeto em https://supabase.com.
2. **SQL Editor > New query**: cole todo o arquivo `supabase/schema.sql` e clique **Run**.
3. **Project Settings > API**: copie a **Project URL** e a chave **anon public**.
4. No GitHub do app: **Settings > Secrets and variables > Actions > New repository secret**:
   - `EXPO_PUBLIC_SUPABASE_URL` = Project URL
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` = chave anon public
5. Faça um build (push na `main` ou *Run workflow*), instale o APK e **crie sua conta** no app.
6. Supabase > **Authentication > Users**: copie o **UID** da sua conta (vai no robô).

### 2. IA própria da K1 (já está no ar)
- Roda no próprio Supabase (Edge Function `k1-ia`), sem nenhuma IA de fora e sem custo.
- É um classificador treinado com frases de exemplo (tabela `ia_treino`). Responde: está aberto/fechado agora,
  horário da semana, endereço + mapa, status da OS pelo WhatsApp do cliente, preços (da tabela da loja), garantia
  e chama o técnico quando pedem.
- No app: **Loja e WhatsApp > Treinar a IA** — ensine frases novas e veja as mensagens que ela não entendeu.

### 3. Robô do WhatsApp na nuvem (Render — grátis)
1. https://render.com > **New > Web Service** > conecte este repositório.
2. **Root Directory:** `whatsapp-bot` · **Runtime:** **Docker** (usa o `Dockerfile`, que já instala a voz) · plano **Free**.
3. **Environment**: cadastre as variáveis do arquivo `whatsapp-bot/.env.example`
   (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY` = chave **service_role**, `LOJA_DONO` = seu UID). O QR Code aparece no app, em **Loja e WhatsApp**.
4. Depois do deploy, abra `https://SEU-ROBO.onrender.com/qr?senha=SUA_QR_SENHA` e leia o QR Code no WhatsApp
   (**Aparelhos conectados > Conectar aparelho**). A sessão fica salva no Supabase: ao reiniciar não pede QR de novo.
5. O plano grátis do Render "dorme" depois de 15 min sem acesso. Para ficar 24h: crie um monitor grátis em
   https://uptimerobot.com (HTTP, a cada 5 min) apontando para `https://SEU-ROBO.onrender.com/`.
6. No app: **Loja e WhatsApp** > preencha endereço, horários da semana, tabela de preços e o link do QR.

### Como funciona
- Mudou o status da OS no app → o banco coloca o aviso na fila → o robô envia em ~20 s a 1 min, simulando "digitando…".
- Entre um aviso e outro o robô espera 25–60 s. A IA espera alguns segundos, junta mensagens seguidas e "digita" antes de responder.
- Se o cliente pedir um atendente, ou se **você** responder pelo celular, a IA fica quieta com aquele cliente por 12 h.
- OS marcada como **Entregue** vira entrada automática no Financeiro.
- ⚠️ Conexão por QR Code não é oficial do WhatsApp: o número pode ser banido. Use um chip só para a loja.

### Atendimento por roteiro + voz
- A IA conduz o cliente: nome → aparelho → defeito → urgência → horário → confirmação (agendamento).
- Se o cliente sair do roteiro (preço, horário, endereço, pagamento, "só pesquisando", mudar o dia), ela responde e volta.
- **Áudio:** o cliente manda áudio → o robô transcreve (Vosk) → responde falando (Piper, voz pt_BR). Tudo no próprio servidor, sem custo.
  Links, listas e resumos também vão por escrito.
- **Avisos em áudio:** opcional (Loja e WhatsApp > "Avisos de status também em áudio").
- **Ligação telefônica de verdade não é possível de graça** (o WhatsApp por QR não faz chamadas); no lugar, vai o áudio.
- No app: **Atendimentos da IA** mostra cada cliente com as etapas, o que saiu do roteiro, e os botões *Criar OS* e *Assumir conversa*.
