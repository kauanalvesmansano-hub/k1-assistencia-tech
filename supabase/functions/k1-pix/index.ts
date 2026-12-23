// Edge Function "k1-pix": devolve a IMAGEM do QR Code Pix da loja (o cliente toca no link e paga).
// Usa só a chave Pix cadastrada pelo dono: ninguém consegue trocar a chave pelo link.
import { createClient } from "npm:@supabase/supabase-js@2";
import QRCode from "npm:qrcode@1.5.4";
import { codigoPix } from "./pix.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method !== "GET") return new Response("Use GET", { status: 405 });
  const u = new URL(req.url);
  const dono = u.searchParams.get("l") || "";
  const valor = Number(u.searchParams.get("v") || 0);
  const ref = (u.searchParams.get("r") || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25);
  if (!UUID.test(dono) || !(valor >= 0 && valor < 1000000)) return new Response("Link inválido", { status: 400 });
  const { data: L } = await sb.from("lojas").select("pix_chave,pix_nome,pix_cidade,nome").eq("dono", dono).maybeSingle();
  if (!L?.pix_chave) return new Response("Pix não cadastrado", { status: 404 });
  const cod = codigoPix({ chave: L.pix_chave, nome: L.pix_nome || L.nome, cidade: L.pix_cidade, valor, ref });
  if (!cod) return new Response("Pix não cadastrado", { status: 404 });
  const png = await QRCode.toBuffer(cod, { type: "png", width: 600, margin: 3, errorCorrectionLevel: "M" });
  return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=300" } });
});
