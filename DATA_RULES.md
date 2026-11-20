# Regras de dados do cliente — K1 Assistência Tech (LGPD)

Documento de referência para o tratamento de dados pessoais no app, conforme
a Lei Geral de Proteção de Dados (Lei 13.709/18). **Revisar com um
advogado/contador antes de entrar no ar.**

## 1. Papéis
- **Controlador:** a loja (quem decide o uso dos dados).
- **Operador:** o app/SaaS K1 e os provedores (hospedagem, pagamento).
- **Titular:** o cliente que leva o aparelho.

## 2. Dados coletados e por quê (base legal)
| Dado | Finalidade | Base legal |
|---|---|---|
| Nome, WhatsApp | Contato e identificação da OS | Execução de contrato |
| Documento (RG/CPF) | Comprovar propriedade em desbloqueio/reset | Obrigação legal / legítimo interesse |
| Nota fiscal | Comprovar propriedade | Obrigação legal |
| IMEI | Verificar procedência (roubo/furto) | Legítimo interesse / obrigação legal |
| Fotos e vídeo do aparelho | Prova do estado na entrada | Execução de contrato |
| Contato promocional | Marketing | **Consentimento** (opcional, separado) |

## 3. Minimização
Só coletar o necessário. Nada de pedir dado que não entra na OS.

## 4. Retenção e descarte
- Dados da OS: guardados pelo tempo do serviço + prazos fiscais da nota.
- Depois do prazo: descarte seguro (apagar do banco e dos backups).
- Config "salvar OSs por tempo indeterminado" deve respeitar o prazo legal.

## 5. Segurança (obrigatório no backend)
- Senha de usuário com **hash** (bcrypt/argon2), nunca texto puro.
- **Isolamento multi-loja:** cada loja só acessa os próprios dados
  (Row Level Security no Supabase/Postgres).
- Documento, nota e fotos **criptografados em repouso**; acesso restrito.
- Chave Pix / credenciais **só no servidor**, nunca no app.
- Teste grátis e cobrança validados **no servidor** (ver `app/trial.js`).

## 6. Direitos do titular (tela de privacidade)
Acesso, correção, portabilidade, **exclusão** e revogação de consentimento.
O botão "excluir meus dados" precisa realmente apagar no backend.

## 7. Encarregado (DPO) e canal
Indicar um e-mail de contato (ex.: privacidade@k1assistencia.com.br) e
responder às solicitações. A falta de encarregado + canal é a infração
mais comum autuada pela ANPD.

## 8. Consentimento
- Aceite da política = obrigatório para usar o serviço.
- Marketing = consentimento **separado e opcional**. Não pode ser condição
  para o conserto.
