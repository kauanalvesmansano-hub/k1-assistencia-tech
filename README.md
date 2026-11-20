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
