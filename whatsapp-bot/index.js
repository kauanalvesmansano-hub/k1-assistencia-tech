// K1 Assistência Tech — robô do WhatsApp (conexão por QR Code + IA própria da K1 no Supabase)
// - Envia os avisos de status que o banco coloca na tabela wa_fila
// - Responde os clientes com a IA própria (função k1-ia), sempre com alguns segundos de atraso
// - Entende áudio do cliente e responde falando (voz local: Vosk + Piper, ver voz.py)
require('dotenv').config();
const http = require('http');
const QRCode = require('qrcode');
const pino = require('pino');
const { createClient } = require('@supabase/supabase-js');
const {
  default: makeWASocket, DisconnectReason, BufferJSON, initAuthCreds, proto,
  fetchLatestBaileysVersion, Browsers, downloadMediaMessage, isLidUser, jidNormalizedUser,
} = require('baileys');
const { gerarCartao } = require('./cartao');
const voz = require('./voz');

const E = process.env;
// K1 Digital (banco novo): basta colar a chave secreta do banco novo em K1_DIGITAL_CHAVE no Render.
// Com ela, o robô usa sozinho o endereço, a gaveta e a loja certos do banco novo.
if (String(E.K1_DIGITAL_CHAVE || '').trim()) {
  E.SUPABASE_URL = 'https://jxoiheqepgrkdxlonjey.supabase.co';
  E.SUPABASE_SERVICE_KEY = E.K1_DIGITAL_CHAVE;
  E.SUPABASE_SCHEMA = 'assistencia';
  E.LOJA_DONO = E.K1_DIGITAL_LOJA || '765b9847-b20a-45e6-8b56-19aae694d4eb';
}
for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'LOJA_DONO']) {
  if (!E[k]) { console.error(`Falta a variável ${k} (veja o .env.example)`); process.exit(1); }
}
// tira espaços e quebras de linha que vêm junto quando a chave é colada no painel
const CHAVE = String(E.SUPABASE_SERVICE_KEY || '').replace(/\s+/g, '');
const URL_SB = String(E.SUPABASE_URL || '').trim();
// K1 Digital: banco único. A Assistência fica na gaveta "assistencia" (SUPABASE_SCHEMA=assistencia no painel do Render).
const SCHEMA = String(E.SUPABASE_SCHEMA || 'public').trim();
const sb = createClient(URL_SB, CHAVE, { auth: { persistSession: false }, db: { schema: SCHEMA } });
const DONO = String(E.LOJA_DONO || '').trim();
// nunca escrever a chave nos registros, nem em mensagens de erro
const semChave = (m) => String(m || '').split(CHAVE).join('***').replace(/sb_secret_\S+/g, 'sb_secret_***').replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '***');
// diagnóstico na partida (não mostra a chave, só o tipo)
(async () => {
  let tipo = 'desconhecida';
  const k = CHAVE;
  if (k.startsWith('sb_secret_')) tipo = 'secret (sb_secret)';
  else if (k.startsWith('sb_publishable_')) tipo = 'PUBLICA (errada: precisa ser a secret/service_role)';
  else if (k.startsWith('eyJ')) { try { tipo = 'JWT role=' + JSON.parse(Buffer.from(k.split('.')[1], 'base64').toString()).role; } catch (e) { tipo = 'JWT ilegível'; } }
  let host = '?'; try { host = new URL(URL_SB).host; } catch (e) { host = 'URL inválida'; }
  console.log(`[diagnóstico] Supabase: ${host} | chave: ${tipo} (${k.length} letras) | loja: ${String(DONO).slice(0, 8)}…`);
  const { error } = await sb.from('wa_sessao').select('chave').limit(1);
  console.log(error ? `[diagnóstico] ERRO ao acessar o banco: ${semChave(error.message)}` : '[diagnóstico] Banco OK');
  const r = await sb.from('wa_estado').upsert({ dono: DONO, conectado: false, atualizado_em: new Date().toISOString() });
  console.log(r.error ? `[diagnóstico] ERRO ao gravar estado: ${semChave(r.error.message)}` : '[diagnóstico] Gravação OK');
})().catch((e) => console.log('[diagnóstico] falhou:', e.message));
const log = pino({ level: 'silent' });

// ---------- tempos (anti-banimento) ----------
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const aleatorio = (min, max) => Math.floor(min + Math.random() * (max - min));
const INTERVALO_FILA = 5000;           // olha a fila a cada 5 s
const ESPACO_ENTRE_ENVIOS = [6000, 12000];  // 6 a 12 s entre um aviso e outro
const JUNTAR_MSGS = 2500;              // espera 2,5 s para juntar mensagens seguidas do cliente
const PAUSA_HUMANO = 12 * 60 * 60 * 1000; // pediu atendente: IA fica quieta 12 h com aquele número

// ---------- sessão salva no Supabase (não precisa ler o QR de novo ao reiniciar) ----------
async function sessaoSupabase() {
  const cache = new Map(); // guarda na memória para responder rápido (menos idas ao banco)
  const ler = async (chave) => {
    if (cache.has(chave)) return cache.get(chave);
    const { data } = await sb.from('wa_sessao').select('valor').eq('chave', chave).maybeSingle();
    const v = data ? JSON.parse(data.valor, BufferJSON.reviver) : null;
    cache.set(chave, v);
    return v;
  };
  const gravar = async (chave, v) => {
    const { error } = await sb.from('wa_sessao').upsert({ chave, valor: JSON.stringify(v, BufferJSON.replacer) });
    if (error) console.log('Erro ao salvar sessão do WhatsApp:', chave, semChave(error.message));
  };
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
          const linhas = [], apagarChaves = [];
          for (const tipo in dados) for (const id in dados[tipo]) {
            const v = dados[tipo][id], chave = `${tipo}-${id}`;
            cache.set(chave, v || null);
            if (v) linhas.push({ chave, valor: JSON.stringify(v, BufferJSON.replacer) }); else apagarChaves.push(chave);
          }
          for (let i = 0; i < linhas.length; i += 200) {
            const { error } = await sb.from('wa_sessao').upsert(linhas.slice(i, i + 200));
            if (error) console.log('Erro ao salvar chaves do WhatsApp:', semChave(error.message));
          }
          if (apagarChaves.length) await sb.from('wa_sessao').delete().in('chave', apagarChaves);
        },
      },
    },
    salvarCreds: () => gravar('creds', creds),
    limpar: () => { cache.clear(); return sb.from('wa_sessao').delete().neq('chave', ''); },
  };
}

// ---------- estado (QR Code / conectado) ----------
let qrAtual = null, conectado = false, sock = null;
// o QR Code vai como imagem para o app (só o dono da loja consegue ver, pelas regras do banco)
const estado = async (extra) => {
  const { error } = await sb.from('wa_estado').upsert({
    dono: DONO, conectado, atualizado_em: new Date().toISOString(),
    qr: qrAtual ? await QRCode.toDataURL(qrAtual, { width: 320, margin: 2 }) : null, ...extra,
  });
  if (error) console.log('Erro ao salvar o estado/QR no banco:', semChave(error.message));
};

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
const idsDoRobo = new Set(); // ids das mensagens que o próprio robô mandou
async function enviar(jid, conteudo) {
  const m = await sock.sendMessage(jid, conteudo);
  if (m?.key?.id) { idsDoRobo.add(m.key.id); setTimeout(() => idsDoRobo.delete(m.key.id), 10 * 60 * 1000); }
  return m;
}
const ultimoEnvioRobo = new Set(); // envios do próprio robô (para não confundir com resposta sua)
async function digitarEEnviar(jid, texto) {
  ultimoEnvioRobo.add(jid);
  setTimeout(() => ultimoEnvioRobo.delete(jid), 30000);
  await sock.presenceSubscribe(jid).catch(() => {});
  await sock.sendPresenceUpdate('composing', jid);
  // tempo de "digitando" curto, proporcional ao texto (1,5 a 5 s)
  await esperar(Math.min(5000, 1500 + texto.length * 10 + aleatorio(0, 800)));
  await sock.sendPresenceUpdate('paused', jid);
  await enviar(jid, { text: texto });
}

// grava e envia um áudio de voz (mostra "gravando áudio..." antes, igual uma pessoa)
async function falarEEnviar(jid, texto) {
  const cfgV = await configLoja();
  const a = await voz.falar(texto, cfgV.voz || 'feminina');
  if (!a) return false;
  ultimoEnvioRobo.add(jid);
  setTimeout(() => ultimoEnvioRobo.delete(jid), 30000);
  await sock.presenceSubscribe(jid).catch(() => {});
  await sock.sendPresenceUpdate('recording', jid);
  await esperar(Math.min(5000, 1000 + aleatorio(500, 1500)));
  await sock.sendPresenceUpdate('paused', jid);
  await enviar(jid, { audio: a.buffer, mimetype: 'audio/ogg; codecs=opus', ptt: true });
  return true;
}
// texto com link, lista ou confirmação também vai escrito (o cliente consegue clicar/ler depois)
const precisaTexto = (t) => /https?:\/\/|•|Vou confirmar|Horário de atendimento|OS #/.test(t);
async function configLoja() {
  const { data } = await sb.from('lojas').select('ia_ligada,responder_audio,avisos_audio,voz,atendente_nome,atender_ligacao,nome').eq('dono', DONO).maybeSingle();
  return data || {};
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
        // aviso velho (robô estava desligado) não é mandado fora de hora
        if (Date.now() - new Date(it.criado_em).getTime() > 24 * 3600 * 1000) {
          await sb.from('wa_fila').update({ status: 'erro', erro: 'expirado (mais de 24 h sem WhatsApp conectado)' }).eq('id', it.id);
          continue;
        }
        const cfg = await configLoja();
        let imagem = null;
        if (it.ordem_id) {
          const { data: os } = await sb.from('ordens').select('*').eq('id', it.ordem_id).maybeSingle();
          if (os) imagem = await gerarCartao(os).catch((e) => { console.log('Erro ao gerar imagem:', e.message); return null; });
        }
        if (imagem) {
          ultimoEnvioRobo.add(jid); setTimeout(() => ultimoEnvioRobo.delete(jid), 30000);
          await sock.presenceSubscribe(jid).catch(() => {});
          await sock.sendPresenceUpdate('composing', jid); await esperar(aleatorio(1000, 2500));
          await sock.sendPresenceUpdate('paused', jid);
          await enviar(jid, { image: imagem, caption: it.mensagem });
          if (cfg.avisos_audio) { await esperar(aleatorio(800, 1500)); await falarEEnviar(jid, it.mensagem); }
          await sb.from('wa_fila').update({ status: 'enviado', enviado_em: new Date().toISOString() }).eq('id', it.id);
          await sb.from('wa_conversa').insert({ telefone: final8(jid.split('@')[0]), papel: 'robo', texto: it.mensagem });
          console.log(`Aviso (imagem) enviado: fila #${it.id}`);
          await esperar(aleatorio(...ESPACO_ENTRE_ENVIOS));
          continue;
        }
        if (cfg.avisos_audio) { const foi = await falarEEnviar(jid, it.mensagem); if (foi) await esperar(aleatorio(2000, 5000)); }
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

// ---------- IA própria (Edge Function k1-ia no Supabase) ----------
async function respostaIA(telefone, textoCliente) {
  const r = await fetch(`${URL_SB}/functions/v1/k1-ia`, {
    method: 'POST',
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ dono: DONO, telefone, texto: textoCliente }),
  });
  if (!r.ok) throw new Error('k1-ia ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  if (!j.resposta) return null;
  return j.humano ? j.resposta + ' [HUMANO]' : j.resposta;
}

// junta mensagens seguidas do mesmo cliente e responde uma vez só
const pendentes = new Map(); // jid -> { textos, timer, msgKey }
const pausados = new Map();
const pausaInicio = new Map(); // jid -> quando a pausa começou
const pausar = (jid) => { pausados.set(jid, Date.now() + PAUSA_HUMANO); pausaInicio.set(jid, Date.now()); };
const xingamentos = new Map(); // jid -> quantas vezes xingou (zera em 6 h)
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const PALAVROES = 'porra|caralho|caralh[oa]|merda|bosta|puta|puto|putaria|fdp|filh[oa] da puta|vsf|vai se f[ou]der|vai tomar no|tnc|tomar no cu|cuzao|cuzona|\\bcu\\b|arrombad[oa]|desgracad[oa]|lixo de|idiota|imbecil|otari[oa]|babaca|burr[oa]|retardad[oa]|corn[oa]|vagabund[oa]|piranha|safad[oa]|pqp|krl|crl|fudid[oa]|foder|fuder|escrot[oa]|nojent[oa]|lazarent[oa]|inutil|incompetente|ladr[aã]o|ladra|golpista';
const XINGAMENTO = new RegExp(`(${PALAVROES})`);
const XINGAMENTO_G = new RegExp(`(${PALAVROES})`, 'g');  // jid -> até quando a IA fica quieta
async function receber(msg) {
  const jid = msg.key.remoteJid;
  let texto = msg.message?.conversation || msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption || '';
  let deAudio = false;
  if (!texto && msg.message?.audioMessage) {
    deAudio = true;
    try {
      const buf = await downloadMediaMessage(msg, 'buffer', {}, { logger: log, reuploadRequest: sock.updateMediaMessage });
      texto = (await voz.ouvir(buf)) || '';
      console.log('Áudio recebido →', texto || '(não entendi)');
    } catch (e) { console.log('Erro ao baixar áudio:', e.message); }
    if (!texto) texto = '__audio_nao_entendido__';
  }
  if (!texto.trim()) return;
  const p = pendentes.get(jid) || { textos: [] };
  // nas versões novas o WhatsApp pode esconder o número (@lid); o número real vem em remoteJidAlt
  const alt = msg.key.remoteJidAlt || msg.key.senderPn || '';
  if (alt.endsWith('@s.whatsapp.net')) p.tel = alt.split('@')[0];
  p.textos.push(texto.trim()); p.key = msg.key; p.audio = p.audio || deAudio;
  clearTimeout(p.timer);
  p.timer = setTimeout(() => responder(jid).catch((e) => console.log('Erro IA:', e.message)), JUNTAR_MSGS);
  pendentes.set(jid, p);
}
async function responder(jid) {
  const p = pendentes.get(jid); pendentes.delete(jid);
  if (!p) return;
  const telefone = p.tel || jid.split('@')[0];
  const tel8 = final8(telefone);
  const textos = p.textos.filter((t) => t !== '__audio_nao_entendido__');
  if (!textos.length) {
    await esperar(aleatorio(500, 1500));
    await sock.readMessages([p.key]).catch(() => {});
    if ((pausados.get(jid) || 0) <= Date.now()) await digitarEEnviar(jid, 'Desculpe, não consegui entender o áudio 😅 Pode mandar de novo ou escrever?');
    return;
  }
  const texto = textos.join('\n');
  await sb.from('wa_conversa').insert({ telefone: tel8, papel: 'cliente', texto });
  if ((pausados.get(jid) || 0) > Date.now()) {
    // se você tocou em "Devolver para a IA" no app depois da pausa, a IA volta a responder
    const inicio = pausaInicio.get(jid) || 0;
    const { data: at } = await sb.from('atendimentos').select('status,atualizado_em').eq('dono', DONO)
      .like('telefone', `%${tel8}`).order('atualizado_em', { ascending: false }).limit(1).maybeSingle();
    if (at && at.status === 'em_andamento' && new Date(at.atualizado_em).getTime() > inicio) {
      pausados.delete(jid); pausaInicio.delete(jid);
      console.log('IA devolvida pelo app — voltando a responder este cliente.');
    } else { console.log('IA pausada para este cliente (você respondeu pelo celular).'); return; }
  }
  await esperar(aleatorio(500, 1500));             // "viu" a mensagem
  await sock.readMessages([p.key]).catch(() => {});
  const cfg = await configLoja();
  if (cfg.ia_ligada === false) return;
  // cliente xingando: pede respeito; se continuar, fica mais firme (sem perder a educação)
  if (XINGAMENTO.test(semAcento(texto))) {
    const n = (xingamentos.get(jid) || 0) + 1; xingamentos.set(jid, n);
    setTimeout(() => xingamentos.delete(jid), 6 * 3600 * 1000);
    const resto = semAcento(texto).replace(XINGAMENTO_G, ' ').replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).filter((w) => w.length > 2);
    const aviso = n === 1 ? 'Entendo que você possa estar chateado(a), e quero muito te ajudar 🙏 Só peço que a gente converse com respeito, tá bom? Me conta o que aconteceu.'
      : n === 2 ? 'Vou continuar te atendendo, mas peço novamente: sem xingamentos, por favor. Aqui a gente trata todo mundo com respeito e espera o mesmo. Em que posso te ajudar?'
      : n === 3 ? 'Com palavrões eu não consigo continuar o atendimento. Quando quiser conversar com respeito, estou aqui para resolver o seu problema. Se preferir, o técnico pode falar com você depois.'
      : 'Agora chega! 😠 Para de encher o saco, que eu estou trabalhando. Quando quiser resolver o seu aparelho com educação, é só mandar mensagem.';
    console.log(`Cliente xingou (${n}ª vez) — pedindo respeito.`);
    if (n >= 5) return; // depois do aviso bravo, não responde mais xingamento
    await digitarEEnviar(jid, aviso);
    if (resto.length < 3 || n >= 3) return; // só xingou: para aqui; se tinha uma pergunta junto, responde também
    await esperar(aleatorio(800, 1500));
  }
  let resp = await respostaIA(telefone, texto);
  console.log(resp ? 'IA respondeu.' : 'IA ficou quieta (atendimento humano ou sem resposta).');
  if (!resp) return;
  if (resp.includes('[HUMANO]')) { resp = resp.replace('[HUMANO]', '').trim(); pausar(jid); }
  // cliente mandou áudio → responde em áudio (e também por escrito quando tem link, lista ou resumo)
  let foiAudio = false;
  if (p.audio && cfg.responder_audio !== false) foiAudio = await falarEEnviar(jid, resp);
  if (!foiAudio || precisaTexto(resp)) {
    if (foiAudio) await esperar(aleatorio(500, 1200));
    await digitarEEnviar(jid, resp);
  }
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
    }
    if (connection === 'connecting') console.log('Conectando ao WhatsApp…');
    if (connection === 'open') { conectado = true; qrAtual = null; await estado({ codigo: null, pedir_codigo: null }); console.log('WhatsApp conectado!'); }
    if (connection === 'close') {
      conectado = false; await estado();
      const codigo = lastDisconnect?.error?.output?.statusCode;
      console.log(`Conexão fechada (código ${codigo}): ${lastDisconnect?.error?.message || ''}`);
      if (codigo === DisconnectReason.loggedOut) {
        console.log('Número desconectado/banido. Limpando sessão — será pedido um QR novo.');
        await sessao.limpar();
      }
      // 515 = o WhatsApp pede para reiniciar logo depois de ler o QR: reconecta na hora
      // 440 = outra cópia do robô assumiu (acontece na troca de versão): espera a cópia velha ser desligada
      const espera = codigo === DisconnectReason.restartRequired ? 500
        : codigo === DisconnectReason.connectionReplaced ? 90000 : aleatorio(5000, 15000);
      setTimeout(() => iniciar().catch((e) => console.log('Erro ao reconectar:', e.message)), espera);
    }
  });
  // ligação no WhatsApp: o WhatsApp não deixa robô atender a chamada de voz,
  // então recusa na hora e já manda um áudio (com voz real) + texto chamando para conversar por aqui
  sock.ev.on('call', async (chamadas) => {
    for (const c of chamadas) {
      if (c.status !== 'offer' || c.isGroup) continue;
      const cfg = await configLoja();
      if (cfg.atender_ligacao === false) continue;
      const jid = jidNormalizedUser(c.callerPn || c.from); // número de quem ligou (sem o ":aparelho")
      console.log('Ligação recebida — respondendo por áudio.');
      try {
      await esperar(aleatorio(1500, 3000));
      await sock.rejectCall(c.id, c.from).catch((e) => console.log('Erro ao recusar ligação:', e.message));
      const eu = (cfg.atendente_nome || 'Júlia').trim(), loja = cfg.nome || 'K1 Assistência Técnica';
      const fala = `Oi! Aqui é a ${eu}, da ${loja}. Não consigo atender ligação agora, mas pode me mandar um áudio ou uma mensagem aqui mesmo que eu já te respondo, tá bom?`;
      await esperar(aleatorio(1000, 2000));
      const foi = await falarEEnviar(jid, fala);
      if (!foi) await digitarEEnviar(jid, fala);
      else { await esperar(aleatorio(800, 1500)); await digitarEEnviar(jid, `Oi! Aqui é a ${eu}, da ${loja} 😊 Pode me mandar áudio ou mensagem que eu te respondo rapidinho!`); }
      console.log(foi ? 'Áudio da ligação enviado.' : 'Voz indisponível — mandei por texto.');
      } catch (e) { console.log('Erro ao responder a ligação:', e.message); }
    }
  });

  sock.ev.on('messages.upsert', ({ messages, type }) => {
    for (const m of messages) {
      const jid = m.key.remoteJid || '';
      const idade = Date.now() / 1000 - Number(m.messageTimestamp || 0);
      if (type !== 'notify' && !(type === 'append' && idade < 120)) continue; // ignora histórico antigo
      if (!m.key.fromMe) console.log(`Mensagem recebida (${type}) de ${jid.split('@')[1] || '?'}${m.message ? '' : ' — sem conteúdo (não deu para abrir)'}`);
      const pessoa = jid.endsWith('@s.whatsapp.net') || isLidUser(jid);
      // mensagens enviadas pelo número da loja (por você ou pelo robô) não pausam mais a IA:
      // ela responde todas as mensagens dos clientes
      if (m.key.fromMe) continue;
      if (!pessoa) continue; // ignora grupos, status e canais
      receber(m).catch((e) => console.log('Erro ao receber:', e.message));
    }
  });
}

// ---------- servidor HTTP (página do QR + "ping" para não dormir) ----------
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/qr') {
    if (!E.QR_SENHA || url.searchParams.get('senha') !== E.QR_SENHA) { res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Abra o QR Code pelo app K1: Loja e WhatsApp.'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (conectado) return res.end('<h2 style="font-family:sans-serif">WhatsApp já está conectado ✅</h2>');
    if (!qrAtual) return res.end('<meta http-equiv="refresh" content="5"><p style="font-family:sans-serif">Gerando QR Code…</p>');
    const img = await QRCode.toDataURL(qrAtual, { width: 320 });
    return res.end(`<meta http-equiv="refresh" content="20"><body style="background:#0b0b0c;color:#fff;font-family:sans-serif;text-align:center"><h2>K1 — conectar WhatsApp</h2><img src="${img}"><p>WhatsApp &gt; Aparelhos conectados &gt; Conectar aparelho</p></body>`);
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(conectado ? 'K1 robô: conectado' : 'K1 robô: aguardando QR Code');
}).listen(E.PORT || 3000, () => console.log('Servidor no ar na porta', E.PORT || 3000));

// ---------- conectar pelo número (código de 8 letras, sem precisar ler QR) ----------
let pedindo = false;
setInterval(async () => {
  if (pedindo || conectado || !sock || sock.authState?.creds?.registered) return;
  const { data } = await sb.from('wa_estado').select('pedir_codigo').eq('dono', DONO).maybeSingle();
  if (!data?.pedir_codigo) return;
  pedindo = true;
  try {
    const c = await sock.requestPairingCode(data.pedir_codigo);
    const codigo = String(c).replace(/(.{4})(?=.)/, '$1-');
    await sb.from('wa_estado').update({ codigo, pedir_codigo: null }).eq('dono', DONO);
    console.log('Código de conexão gerado para o número pedido no app.');
  } catch (e) {
    console.log('Erro ao gerar código de conexão:', e.message);
    await sb.from('wa_estado').update({ codigo: 'ERRO', pedir_codigo: null }).eq('dono', DONO);
  } finally { pedindo = false; }
}, 4000);

// ---------- não deixar o servidor gratuito dormir (o Render desliga após 15 min sem visitas) ----------
if (E.RENDER_EXTERNAL_URL) setInterval(() => fetch(E.RENDER_EXTERNAL_URL).catch(() => {}), 10 * 60 * 1000);

// avisa o app a cada minuto que o robô continua ligado
setInterval(() => estado().catch(() => {}), 60 * 1000);

setInterval(() => processarFila().catch((e) => console.log('Erro fila:', e.message)), INTERVALO_FILA);
iniciar().catch((e) => { console.error(e); process.exit(1); });
