// Edge Function "k1-ia": a IA própria da K1, rodando dentro do Supabase (grátis).
// O robô do WhatsApp chama: POST /functions/v1/k1-ia  { dono, telefone, texto }
// Só funciona com a chave secreta (service_role) do projeto: com a chave pública o banco não libera nada.
import { createClient } from "npm:@supabase/supabase-js@2";
import { responder, treinar } from "./core.js";

const final8 = (t: string) => String(t || "").replace(/\D/g, "").slice(-8);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST", { status: 405 });
  const chave = req.headers.get("apikey") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!chave) return Response.json({ erro: "sem chave" }, { status: 401 });
  const { dono, telefone, texto } = await req.json().catch(() => ({}));
  if (!dono || !texto) return Response.json({ erro: "envie dono e texto" }, { status: 400 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, chave, { auth: { persistSession: false } });
  const [{ data: loja, error: e1 }, { data: frases }, { data: ordens }] = await Promise.all([
    sb.from("lojas").select("*").eq("dono", dono).maybeSingle(),
    sb.from("ia_treino").select("intencao,frase").or(`dono.is.null,dono.eq.${dono}`),
    sb.from("ordens").select("numero,telefone,aparelho,marca,status,valor,realizados")
      .eq("dono", dono).not("telefone", "is", null).order("numero", { ascending: false }).limit(1000),
  ]);
  if (e1) return Response.json({ erro: e1.message }, { status: 403 });
  if (!frases?.length) return Response.json({ erro: "sem acesso ao banco (use a chave service_role)" }, { status: 403 });

  const tel = final8(telefone);
  const minhas = (ordens || []).filter((o) => final8(o.telefone) === tel);
  const r = responder({ texto, modelo: treinar(frases), loja, ordens: minhas });
  if (!r.intencao) await sb.from("ia_nao_entendeu").insert({ dono, telefone: tel, texto: String(texto).slice(0, 500) });
  return Response.json(r);
});
