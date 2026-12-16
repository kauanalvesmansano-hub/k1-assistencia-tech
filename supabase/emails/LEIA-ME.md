# E-mails da K1 (Supabase > Authentication > Emails > Templates)

| Modelo | Assunto | Arquivo |
|---|---|---|
| Confirm signup | Confirme seu cadastro — K1 Assistência Técnica | confirmar-cadastro.html |
| Reset password | Redefinir senha — K1 Assistência Técnica | redefinir-senha.html |

Também em Authentication > URL Configuration:
- Site URL: `k1tech://login`
- Redirect URLs: `k1tech://login` e `k1tech://nova-senha`

Para mandar e-mail para qualquer cliente (não só para a sua conta), configure um SMTP próprio
em Authentication > Emails > SMTP Settings (ex.: Gmail com senha de app, ou Resend grátis).
