// Ponte entre o robô (Node) e a voz local (voz.py): ouvir áudio do cliente e responder falando.
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let proc = null, seq = 0, buffer = '';
const espera = new Map();
let disponivel = null;

function iniciar() {
  if (proc) return proc;
  proc = spawn(process.env.PYTHON || 'python3', [path.join(__dirname, 'voz.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
  proc.stdout.on('data', (d) => {
    buffer += d.toString();
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) {
      const linha = buffer.slice(0, i); buffer = buffer.slice(i + 1);
      try { const r = JSON.parse(linha); const cb = espera.get(r.id); if (cb) { espera.delete(r.id); cb(r); } } catch (e) { /* ignora */ }
    }
  });
  proc.on('exit', () => { proc = null; for (const cb of espera.values()) cb({ ok: false, erro: 'voz parou' }); espera.clear(); });
  return proc;
}
function pedir(obj, tempo = 90000) {
  iniciar();
  return new Promise((res) => {
    const id = ++seq;
    const t = setTimeout(() => { espera.delete(id); res({ ok: false, erro: 'tempo esgotado' }); }, tempo);
    espera.set(id, (r) => { clearTimeout(t); res(r); });
    proc.stdin.write(JSON.stringify({ id, ...obj }) + '\n');
  });
}
const ffmpeg = (args) => new Promise((res, rej) => execFile(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', ...args], (e) => (e ? rej(e) : res())));
const tmp = (ext) => path.join(os.tmpdir(), `k1-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`);
const apagar = (...fs_) => fs_.forEach((f) => fs.unlink(f, () => {}));

// a voz só funciona se os modelos foram baixados (Dockerfile faz isso)
function vozDisponivel() {
  if (disponivel !== null) return disponivel;
  const dir = path.join(__dirname, 'modelos');
  disponivel = fs.existsSync(process.env.VOSK_MODEL || path.join(dir, 'vosk')) && fs.existsSync(process.env.PIPER_MODEL || path.join(dir, 'voz.onnx'));
  if (!disponivel) console.log('Voz desligada: modelos não encontrados em', dir);
  return disponivel;
}

// áudio do WhatsApp (ogg/opus) -> texto
async function ouvir(bufferOgg) {
  if (!vozDisponivel()) return null;
  const ogg = tmp('ogg'), wav = tmp('wav');
  try {
    fs.writeFileSync(ogg, bufferOgg);
    await ffmpeg(['-i', ogg, '-ar', '16000', '-ac', '1', '-f', 'wav', wav]);
    const r = await pedir({ tipo: 'ouvir', wav });
    return r.ok ? r.texto : null;
  } catch (e) { console.log('Erro ao ouvir áudio:', e.message); return null; } finally { apagar(ogg, wav); }
}

// texto da resposta -> fala natural (tira emoji, link, asterisco; lê valores e horas direito)
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function paraFala(t) {
  return String(t || '')
    .replace(/https?:\/\/\S+/g, 'o link está na mensagem')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{20E3}\u{2B00}-\u{2BFF}]/gu, '')
    .replace(/[*_~•]/g, '')
    .replace(/OS #0*(\d+)/g, 'ordem de serviço número $1')
    .replace(/R\$\s?(\d+),(\d{2})/g, (_, r, c) => (c === '00' ? `${r} reais` : `${r} reais e ${c} centavos`))
    .replace(/R\$\s?(\d+)/g, '$1 reais')
    .replace(/\b(\d{1,2})h(\d{2})\b/g, '$1 e $2')
    .replace(/\b(\d{1,2})h\b/g, '$1 horas')
    .replace(/\b(\d{1,2})\/(\d{1,2})\b/g, (_, d, m) => `dia ${+d} de ${MESES[+m - 1] || m}`)
    .replace(/\(sim \/ não\)/g, 'Pode responder sim ou não.')
    .replace(/\(ex\.:[^)]*\)/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\s*\.\s*\./g, '.').replace(/:\s*\./g, ':')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// texto -> áudio de voz do WhatsApp (ogg/opus). Retorna { buffer, segundos } ou null
// voz clonada (ElevenLabs): só é usada se as chaves estiverem configuradas no servidor
async function falarClonada(texto) {
  const chave = String(process.env.ELEVENLABS_API_KEY || '').trim(), vozId = String(process.env.ELEVENLABS_VOICE_ID || '').trim();
  if (!chave || !vozId) return null;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${vozId}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': chave, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    // estabilidade média e semelhança alta: mantém o tom da voz original, sem "inventar" entonação
    body: JSON.stringify({ text: texto, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.55, similarity_boost: 0.95, style: 0, use_speaker_boost: true } }),
  });
  if (!r.ok) { console.log('Voz clonada falhou:', r.status, (await r.text()).slice(0, 150)); return null; }
  const mp3 = tmp('mp3');
  fs.writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
  return mp3;
}

async function falar(texto, voz = 'feminina') {
  const clonada = await falarClonada(paraFala(texto)).catch((e) => { console.log('Voz clonada falhou:', e.message); return null; });
  if (clonada) {
    const ogg = tmp('ogg');
    try {
      await ffmpeg(['-i', clonada, '-c:a', 'libopus', '-b:a', '32k', '-ac', '1', '-ar', '48000', ogg]);
      const buffer = fs.readFileSync(ogg);
      return { buffer, segundos: Math.max(2, Math.round(buffer.length / 4000)) };
    } catch (e) { console.log('Erro ao converter voz clonada:', e.message); } finally { apagar(clonada, ogg); }
  }
  if (!vozDisponivel()) return null;
  const wav = tmp('wav'), ogg = tmp('ogg'), mp3 = wav.slice(0, -4) + '.mp3';
  try {
    const r = await pedir({ tipo: 'falar', texto: paraFala(texto), wav, voz });
    if (!r.ok) { console.log('Erro na fala:', r.erro); return null; }
    await ffmpeg(['-i', r.arquivo || wav, '-c:a', 'libopus', '-b:a', '32k', '-ac', '1', '-ar', '48000', ogg]);
    const buffer = fs.readFileSync(ogg);
    return { buffer, segundos: Math.max(2, Math.round(buffer.length / 4000)) };
  } catch (e) { console.log('Erro ao gerar áudio:', e.message); return null; } finally { apagar(wav, ogg, mp3); }
}

module.exports = { ouvir, falar, paraFala, vozDisponivel };
