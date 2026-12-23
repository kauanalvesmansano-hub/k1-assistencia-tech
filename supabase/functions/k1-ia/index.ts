// Edge Function "k1-ia": a IA própria da K1, rodando dentro do Supabase (grátis).
// O robô do WhatsApp chama: POST /functions/v1/k1-ia  { dono, telefone, texto }
// Só funciona com a chave secreta (service_role): com a chave pública o banco não libera nada.
import { createClient } from "npm:@supabase/supabase-js@2";
import { treinar } from "./core.js";
import { conversar } from "./roteiro.js";

const soNum = (t: string) => String(t || "").replace(/\D/g, "");
const HORA = 3600 * 1000;

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST", { status: 405 });
  const chave = req.headers.get("apikey") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!chave) return Response.json({ erro: "sem chave" }, { status: 401 });
  const { dono, telefone, texto } = await req.json().catch(() => ({}));
  if (!dono || !texto || !telefone) return Response.json({ erro: "envie dono, telefone e texto" }, { status: 400 });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, chave, { auth: { persistSession: false }, db: { schema: Deno.env.get("K1_SCHEMA") || (Deno.env.get("SUPABASE_URL")!.includes("jxoiheqepgrkdxlonjey") ? "assistencia" : "public") } });
  const tel = soNum(telefone), tel8 = tel.slice(-8);
  const [{ data: loja, error: e1 }, { data: frases }, { data: ordens }, { data: ats }] = await Promise.all([
    sb.from("lojas").select("*").eq("dono", dono).maybeSingle(),
    sb.from("ia_treino").select("intencao,frase").or(`dono.is.null,dono.eq.${dono}`),
    sb.from("ordens").select("numero,telefone,aparelho,marca,status,valor,realizados")
      .eq("dono", dono).not("telefone", "is", null).order("numero", { ascending: false }).limit(1000),
    sb.from("atendimentos").select("*").eq("dono", dono).like("telefone", `%${tel8}`)
      .order("atualizado_em", { ascending: false }).limit(1),
  ]);
  if (e1) return Response.json({ erro: e1.message }, { status: 403 });
  if (!frases?.length) return Response.json({ erro: "sem acesso ao banco (use a chave service_role)" }, { status: 403 });
  if (loja && loja.ia_ligada === false) return Response.json({ resposta: null, motivo: "ia desligada" });

  // atendimento em andamento (vale por 24 h); se o técnico assumiu, a IA fica quieta por 12 h
  const ultimo = ats?.[0];
  const idade = ultimo ? Date.now() - new Date(ultimo.atualizado_em).getTime() : Infinity;
  if (ultimo?.status === "humano" && idade < 12 * HORA) return Response.json({ resposta: null, humano: true, motivo: "técnico assumiu" });
  const ativo = ultimo?.status === "em_andamento" && idade < 24 * HORA ? ultimo : null;
  // aparelhos à venda (se a loja usa a Venda Dispositivo)
  const { data: aparelhos } = await sb.from("aparelhos_venda").select("id,marca,modelo,memoria,cor,estado,bateria,garantia,preco,quantidade,observacao,ativo").eq("dono", dono).gt("quantidade", 0).limit(200);

  if (loja) loja._pixUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/k1-pix`;
  const minhas = (ordens || []).filter((o) => soNum(o.telefone).slice(-8) === tel8);
  const r = conversar({ texto, atendimento: ativo, modelo: treinar(frases), loja, ordens: minhas, aparelhos: aparelhos || [] });

  if (r.atendimento) {
    const a = r.atendimento;
    const campos = { etapa: a.etapa, status: a.status, dados: a.dados, fora: a.fora, atualizado_em: new Date().toISOString() };
    if (ativo) await sb.from("atendimentos").update(campos).eq("id", ativo.id);
    else await sb.from("atendimentos").insert({ dono, telefone: tel, ...campos });
  } else if (r.humano && ultimo) {
    await sb.from("atendimentos").update({ status: "humano", atualizado_em: new Date().toISOString() }).eq("id", ultimo.id);
  } else if (r.humano) {
    await sb.from("atendimentos").insert({ dono, telefone: tel, etapa: "abertura", status: "humano" });
  }
  if (r.interesse) {
    await sb.from("vendas_interesse").insert({ dono, telefone: tel, ...r.interesse });
  }
  if (!r.atendimento && !r.intencao && !r.humano) {
    await sb.from("ia_nao_entendeu").insert({ dono, telefone: tel8, texto: String(texto).slice(0, 500) });
  }
  return Response.json({ resposta: r.resposta, humano: !!r.humano, etapa: r.atendimento?.etapa || null, status: r.atendimento?.status || null });
});
