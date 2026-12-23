-- Chave Pix da loja (a IA manda Pix copia e cola + QR Code)
alter table public.lojas
  add column if not exists pix_chave text check (pix_chave is null or length(pix_chave) <= 77),
  add column if not exists pix_nome text check (pix_nome is null or length(pix_nome) <= 60),
  add column if not exists pix_cidade text check (pix_cidade is null or length(pix_cidade) <= 40);
