-- Roteiro de atendimento + voz
alter table public.ia_treino drop constraint if exists ia_treino_intencao_check;
alter table public.ia_treino add constraint ia_treino_intencao_check check (intencao in
  ('saudacao','aberto_agora','horario','localizacao','status_os','preco','garantia','agradecimento','humano','conserto','pagamento'));
insert into public.ia_treino (intencao, frase) values
('conserto','quero consertar meu celular'),
('conserto','preciso arrumar meu celular'),
('conserto','meu celular quebrou'),
('conserto','quebrei a tela'),
('conserto','a tela quebrou'),
('conserto','preciso trocar a tela'),
('conserto','quero fazer um orcamento'),
('conserto','voces consertam iphone'),
('conserto','voces arrumam samsung'),
('conserto','meu celular nao liga'),
('conserto','meu celular nao carrega'),
('conserto','a bateria ta viciada'),
('conserto','quero agendar'),
('conserto','quero levar meu celular'),
('conserto','da pra arrumar'),
('conserto','consegue consertar'),
('conserto','meu celular caiu na agua'),
('conserto','trocar a bateria'),
('conserto','conserto de celular'),
('conserto','preciso de assistencia'),
('pagamento','aceita cartao'),
('pagamento','aceitam cartao'),
('pagamento','aceita pix'),
('pagamento','qual a forma de pagamento'),
('pagamento','pode parcelar'),
('pagamento','parcela no cartao'),
('pagamento','aceita debito'),
('pagamento','aceita credito'),
('pagamento','como posso pagar'),
('pagamento','tem pix'),
('pagamento','forma de pagamento'),
('horario','que horas voces fecham'),
('horario','que horas fecham'),
('horario','que horas abrem'),
('horario','fecham que horas'),
('horario','abrem que horas'),
('horario','horario que fecha');

alter table public.lojas add column if not exists responder_audio boolean default true;
alter table public.lojas add column if not exists avisos_audio boolean default false;
alter table public.lojas add column if not exists formas_pagamento text default 'Pix, dinheiro e cartão';

create table if not exists public.atendimentos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null references auth.users on delete cascade,
  telefone text not null,
  etapa text not null default 'abertura',
  status text not null default 'em_andamento'
    check (status in ('em_andamento','confirmado','humano','cancelado','convertido')),
  dados jsonb not null default '{}'::jsonb,
  fora jsonb not null default '[]'::jsonb,
  ordem_id uuid references public.ordens on delete set null,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now()
);
create index if not exists atend_dono_idx on public.atendimentos(dono, atualizado_em desc);
create index if not exists atend_tel_idx on public.atendimentos(dono, telefone, atualizado_em desc);
create index if not exists atend_ordem_idx on public.atendimentos(ordem_id);
alter table public.atendimentos enable row level security;
create policy "atend le" on public.atendimentos for select to authenticated using (dono = (select auth.uid()));
create policy "atend muda" on public.atendimentos for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "atend apaga" on public.atendimentos for delete to authenticated using (dono = (select auth.uid()));
-- criar atendimento: só o robô (service_role)
