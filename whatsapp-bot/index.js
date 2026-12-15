// K1 Assistência Tech — robô do WhatsApp (conexão por QR Code + IA grátis da Groq)
// - Envia os avisos de status que o banco coloca na tabela wa_fila
// - Responde os clientes com IA, sempre com alguns segundos de atraso
require('dotenv').config();
const http = require('http');
const QRCode = require('qrcode');
const pino = require('pino');
const { createClient } = require('@supabase/supabase-js');
const {
  default: makeWASocket, DisconnectReason, BufferJSON, initAuthCreds, proto,
  fetchLatestBaileysVersion, Browsers,
} = require('@whiskeysockets/baileys');

const E = process.env;
for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'LOJA_DONO']) {
  if (!E[k]) { console.error(`Falta a variável ${k} (veja o .env.example)`); process.exit(1); }
}
const sb = createClient(E.SUPABASE_URL, E.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const DONO = E.LOJA_DONO;
const log = pino({ level: 'silent' });

// ---------- tempos (anti-banimento) ----------
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const aleatorio = (min, max) => Math.floor(min + Math.random() * (max - min));
const INTERVALO_FILA = 20000;          // olha a fila a cada 20 s
const ESPACO_ENTRE_ENVIOS = [25000, 60000]; // 25 a 60 s entre um aviso e outro
const JUNTAR_MSGS = 8000;              // espera 8 s para juntar mensagens seguidas do cliente
const PAUSA_HUMANO = 12 * 60 * 60 * 1000; // pediu atendente: IA fica quieta 12 h com aquele número

// ---------- sessão salva no Supabase (não precisa ler o QR de novo ao reiniciar) ----------
async function sessaoSupabase() {
  const ler = async (chave) => {
    const { data } = await sb.from('wa_sessao').select('valor').eq('chave', chave).maybeSingle();
    return data ? JSON.parse(data.valor, BufferJSON.reviver) : null;
  };
  const gravar = (chave, v) => sb.from('wa_sessao').upsert({ chave, valor: JSON.stringify(v, BufferJSON.replacer) });
  const apagar = (chave) => sb.from('wa_sessao').delete().eq('chave', chave);
  const creds = (await ler('creds')) || initAuthCreds();
  return {
    state: {
      creds,
      keys: {
        get: async (tipo, ids) => {
          const r = {};
          await Promise.all(ids.map(async (id) => {
            let v = await ler(`${tipo}-${id}`);
            if (tipo === 'app-state-sync-key' && v) v = proto.Message.AppStateSyncKeyData.fromObject(v);
            r[id] = v;
          }));
          return r;
        },
        set: async (dados) => {
          const tarefas = [];
          for (const tipo in dados) for (const id in dados[tipo]) {
            const v = dados[tipo][id];
            tarefas.push(v ? gravar(`${tipo}-${id}`, v) : apagar(`${tipo}-${id}`));
          }
          await Promise.all(tarefas);
        },
      },
    },
    salvarCreds: () => gravar('creds', creds),
    limpar: () => sb.from('wa_sessao').delete().neq('chave', ''),
  };
}

// ---------- estado (QR Code / conectado) ----------
let qrAtual = null, conectado = false, sock = null;
const estado = (extra) => sb.from('wa_estado').upsert({ dono: DONO, conectado, qr: qrAtual, atualizado_em: new Date().toISOString(), ...extra });

// ---------- utilidades de telefone ----------
const soNumeros = (t) => String(t || '').replace(/\D/g, '');
const final8 = (t) => soNumeros(t).slice(-8);
async function jidDoTelefone(tel) {
  let n = soNumeros(tel);
  if (n.length <= 11) n = '55' + n;
  const tentativas = [n];
  // celular BR: tenta com e sem o 9 extra
  if (n.startsWith('55') && n.length === 13) tentativas.push(n.slice(0, 4) + n.slice(5));
  if (n.startsWith('55') && n.length === 12) tentativas.push(n.slice(0, 4) + '9' + n.slice(4));
  for (const t of tentativas) {
    const [r] = (await sock.onWhatsApp(t).catch(() => [])) || [];
    if (r && r.exists) return r.jid;
  }
  return null;
}
const ultimoEnvioRobo = new Set(); // envios do próprio robô (para não confundir com resposta sua)
async function digitarEEnviar(jid, texto) {
  ultimoEnvioRobo.add(jid);
  setTimeout(() => ultimoEnvioRobo.delete(jid), 30000);
  await sock.presenceSubscribe(jid).catch(() => {});
  await sock.sendPresenceUpdate('composing', jid);
  // tempo de "digitando" proporcional ao tamanho do texto (4 a 18 s)
  await esperar(Math.min(18000, 4000 + texto.length * 40 + aleatorio(0, 2500)));
  await sock.sendPresenceUpdate('paused', jid);
  await sock.sendMessage(jid, { text: texto });
}

// ---------- fila de avisos de status ----------
let filaRodando = false;
async function processarFila() {
  if (!conectado || filaRodando) return;
  filaRodando = true;
  try {
    const { data: itens } = await sb.from('wa_fila').select('*')
      .eq('dono', DONO).eq('status', 'pendente').order('criado_em').limit(5);
    for (const it of itens || []) {
      if (!conectado) break;
      try {
        const jid = await jidDoTelefone(it.telefone);
        if (!jid) throw new Error('número sem WhatsApp');
        await digitarEEnviar(jid, it.mensagem);
        await sb.from('wa_fila').update({ status: 'enviado', enviado_em: new Date().toISOString() }).eq('id', it.id);
        await sb.from('wa_conversa').insert({ telefone: final8(jid.split('@')[0]), papel: 'robo', texto: it.mensagem });
        console.log(`Aviso enviado: fila #${it.id}`);
      } catch (e) {
        await sb.from('wa_fila').update({ status: 'erro', erro: String(e.message || e) }).eq('id', it.id);
        console.log(`Erro no aviso #${it.id}:`, e.message);
      }
      await esperar(aleatorio(...ESPACO_ENTRE_ENVIOS));
    }
  } finally { filaRodando = false; }
}

// ---------- IA (Groq, grátis) ----------
const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const NOME_ST = { aguardando: 'Aguardando atendimento', aguardando_peca: 'Aguardando peça', manutencao: 'Em manutenção', realizado: 'Serviço realizado — pronto para retirada', entregue: 'Entregue' };

async function respostaIA(telefone8, textoCliente) {
  const [{ data: loja }, { data: ordens }, { data: hist }] = await Promise.all([
    sb.from('lojas').select('*').eq('dono', DONO).maybeSingle(),
    sb.from('ordens').select('numero,telefone,aparelho,marca,status,valor,realizados,defeito,data,garantia')
      .eq('dono', DONO).not('telefone', 'is', null).order('numero', { ascending: false }).limit(1000),
    sb.from('wa_conversa').select('papel,texto').eq('telefone', telefone8).order('criado_em', { ascending: false }).limit(12),
  ]);
  if (loja && loja.ia_ligada === false) return null;
  const minhas = (ordens || []).filter((o) => final8(o.telefone) === telefone8).slice(0, 10);
  const os = minhas.length
    ? minhas.map((o) => `OS #${String(o.numero).padStart(4, '0')} — ${o.marca || ''} ${o.aparelho} — ${NOME_ST[o.status]} — valor ${reais(o.valor)}${o.realizados ? ' — feito: ' + o.realizados : ''}`).join('\n')
    : 'Nenhuma OS encontrada para este número.';
  const sistema = `Você é o atendente virtual da ${loja?.nome || 'K1 Assistência Técnica'}, assistência técnica de celulares.
Responda sempre em português do Brasil, curto (no máximo 3 frases), educado e natural, como uma pessoa no WhatsApp. Não use markdown além de *negrito*.
Dados da loja:
- Endereço: ${loja?.endereco || 'não informado'}${loja?.maps_link ? ' — mapa: ' + loja.maps_link : ''}
- Horário: ${loja?.horario || 'não informado'}
- Preços: ${loja?.tabela_precos || 'não informados — diga que o valor depende de avaliação e convide a trazer o aparelho'}
- Outras informações: ${loja?.info_extra || '-'}
Ordens de serviço deste cliente:
${os}
Regras: nunca invente preço, prazo ou status que não estejam acima. Se não souber, diga que vai confirmar com o técnico. Se o cliente pedir para falar com uma pessoa/atendente/técnico, responda que vai chamar o técnico e inclua no final a palavra [HUMANO]. Não fale de assuntos que não sejam da loja.`;
  const mensagens = [{ role: 'system', content: sistema }];
  for (const h of (hist || []).reverse()) mensagens.push({ role: h.papel === 'cliente' ? 'user' : 'assistant', content: h.texto });
  mensagens.push({ role: 'user', content: textoCliente });

  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${E.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: E.GROQ_MODELO || 'llama-3.3-70b-versatile', messages: mensagens, temperature: 0.4, max_tokens: 300 }),
  });
  if (!r.ok) throw new Error('Groq ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  return (j.choices?.[0]?.message?.content || '').trim();
}

// junta mensagens seguidas do mesmo cliente e responde uma vez só
const pendentes = new Map(); // jid -> { textos, timer, msgKey }
const pausados = new Map();  // jid -> até quando a IA fica quieta
function receber(msg) {
  const jid = msg.key.remoteJid;
  const texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption || '';
  if (!texto.trim()) return;
  const p = pendentes.get(jid) || { textos: [] };
  p.textos.push(texto.trim()); p.key = msg.key;
  clearTimeout(p.timer);
  p.timer = setTimeout(() => responder(jid).catch((e) => console.log('Erro IA:', e.message)), JUNTAR_MSGS);
  pendentes.set(jid, p);
}
async function responder(jid) {
  const p = pendentes.get(jid); pendentes.delete(jid);
  if (!p || !E.GROQ_API_KEY) return;
  const tel8 = final8(jid.split('@')[0]);
  const texto = p.textos.join('\n');
  await sb.from('wa_conversa').insert({ telefone: tel8, papel: 'cliente', texto });
  if ((pausados.get(jid) || 0) > Date.now()) return;
  await esperar(aleatorio(3000, 9000));            // "viu" a mensagem depois de alguns segundos
  await sock.readMessages([p.key]).catch(() => {});
  let resp = await respostaIA(tel8, texto);
  if (!resp) return;
  if (resp.includes('[HUMANO]')) { resp = resp.replace('[HUMANO]', '').trim(); pausados.set(jid, Date.now() + PAUSA_HUMANO); }
  await digitarEEnviar(jid, resp);
  await sb.from('wa_conversa').insert({ telefone: tel8, papel: 'robo', texto: resp });
}

// ---------- conexão ----------
async function iniciar() {
  const sessao = await sessaoSupabase();
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
  sock = makeWASocket({ version, auth: sessao.state, logger: log, browser: Browsers.ubuntu('Chrome'), markOnlineOnConnect: false, syncFullHistory: false });
  sock.ev.on('creds.update', sessao.salvarCreds);
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      qrAtual = qr; conectado = false; await estado();
      console.log('\nLeia o QR Code no WhatsApp (Aparelhos conectados > Conectar aparelho):');
      console.log(await QRCode.toString(qr, { type: 'terminal', small: true }));
      console.log(`Ou abra: /qr?senha=SUA_QR_SENHA no endereço do servidor\n`);
    }
    if (connection === 'open') { conectado = true; qrAtual = null; await estado(); console.log('WhatsApp conectado!'); }
    if (connection === 'close') {
      conectado = false; await estado();
      const codigo = lastDisconnect?.error?.output?.statusCode;
      if (codigo === DisconnectReason.loggedOut) {
        console.log('Número desconectado/banido. Limpando sessão — será pedido um QR novo.');
        await sessao.limpar();
      }
      setTimeout(iniciar, aleatorio(5000, 15000));
    }
  });
  sock.ev.on('messages.upsert', ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      const jid = m.key.remoteJid || '';
      if (m.key.fromMe) {
        // você respondeu pelo celular: a IA fica quieta com esse cliente por 12 h
        if (jid.endsWith('@s.whatsapp.net') && !ultimoEnvioRobo.has(jid) &&
          (m.message?.conversation || m.message?.extendedTextMessage)) pausados.set(jid, Date.now() + PAUSA_HUMANO);
        continue;
      }
      if (!jid.endsWith('@s.whatsapp.net')) continue; // ignora grupos, status e canais
      receber(m);
    }
  });
}

// ---------- servidor HTTP (página do QR + "ping" para não dormir) ----------
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/qr') {
    if (!E.QR_SENHA || url.searchParams.get('senha') !== E.QR_SENHA) { res.writeHead(403); return res.end('Senha errada'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (conectado) return res.end('<h2 style="font-family:sans-serif">WhatsApp já está conectado ✅</h2>');
    if (!qrAtual) return res.end('<meta http-equiv="refresh" content="5"><p style="font-family:sans-serif">Gerando QR Code…</p>');
    const img = await QRCode.toDataURL(qrAtual, { width: 320 });
    return res.end(`<meta http-equiv="refresh" content="20"><body style="background:#0b0b0c;color:#fff;font-family:sans-serif;text-align:center"><h2>K1 — conectar WhatsApp</h2><img src="${img}"><p>WhatsApp &gt; Aparelhos conectados &gt; Conectar aparelho</p></body>`);
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(conectado ? 'K1 robô: conectado' : 'K1 robô: aguardando QR Code');
}).listen(E.PORT || 3000, () => console.log('Servidor no ar na porta', E.PORT || 3000));

setInterval(() => processarFila().catch((e) => console.log('Erro fila:', e.message)), INTERVALO_FILA);
iniciar().catch((e) => { console.error(e); process.exit(1); });
