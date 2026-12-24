// Roteiro de atendimento da K1 (igual a um vendedor): abertura → aparelho → defeito → urgência → horário → confirmar.
// Se o cliente sair do roteiro (pergunta preço, horário, endereço...), a IA responde e volta para a etapa em que estava.
import { classificar, responder, normalizar, agoraSP, DIAS, situacaoHorario, sorteia, nomeAtendente, localizacaoLoja, saudacaoHora, ehOfensa, ehPrivado } from './core.js';
import { vender } from './venda.js';

export const ETAPAS = ['abertura', 'aparelho', 'defeito', 'urgencia', 'horario', 'confirmar'];
const NOME_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const FORA = { preco: 'Perguntou o valor', horario: 'Perguntou o horário', aberto_agora: 'Perguntou se está aberto', localizacao: 'Perguntou o endereço', status_os: 'Perguntou da OS', garantia: 'Perguntou da garantia', pagamento: 'Perguntou o pagamento' };

// ---------- extrair dados do texto ----------
const DEFEITOS = [
  [/tela|display|touch|lcd/, 'Troca de tela'], [/vidro|vidrinho/, 'Troca de vidro'], [/bateria|descarreg|nao segura carga|inchad/, 'Bateria'],
  [/conector|nao carrega|carregador|entrada|carga/, 'Conector de carga'], [/camera|foto/, 'Câmera'], [/molhou|molhad|agua|caiu na|piscina|privada|vaso sanitario/, 'Contato com água'],
  [/nao liga|desligou|apagou|morto/, 'Não liga'], [/esquent|superaquec/, 'Bateria'], [/senha|bloque|conta google|icloud/, 'Desbloqueio'], [/travando|lento|sistema|atualiz|software|formatar/, 'Software'],
  [/som|alto falante|microfone|auricular|nao escuto/, 'Áudio'], [/placa/, 'Reparo em placa'],
];
export function extrairDefeito(t) {
  const n = normalizar(t);
  const achou = DEFEITOS.filter(([r]) => r.test(n)).map(([, v]) => v);
  return achou.length ? [...new Set(achou)].join(', ') : null;
}
export function extrairAparelho(t) {
  const n = normalizar(t);
  const m = n.match(/\b(iphone\s*(?:se|xr|xs|x|\d{1,2})(?:\s*(?:pro max|pro|plus|max|mini))?)/) ||
    n.match(/\b((?:redmi|poco|xiaomi|mi)\s*(?:note\s*)?[a-z]?\d{1,2}[a-z]?(?:\s*(?:pro|plus|s|c))?)/) ||
    n.match(/\b(moto\s*(?:g|e|edge|one)\s*\d{0,3}(?:\s*(?:plus|power|play|stylus))?)/) ||
    n.match(/\b((?:samsung\s*)?(?:galaxy\s*)?(?:a|s|m|j|note)\s?\d{1,3}(?:\s*(?:plus|ultra|fe|s|e))?)\b/) ||
    n.match(/\b((?:lg|asus|zenfone|nokia|realme|motorola)\s*[a-z]*\s*\d{0,3})/);
  if (!m) return null;
  return m[1].replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/Iphone/, 'iPhone');
}
const SIM = /^(sim|s|isso|pode|pode ser|confirmo|confirmado|ok|okay|beleza|blz|fechado|certo|combinado|perfeito|bora|claro|tranquilo|isso mesmo|ta bom|ta otimo|show|sim pode)\b/;
const NAO = /^(nao|n|nada|negativo|melhor nao|outro|mudar|muda|troca)\b/;
const PESQUISANDO = /(so|apenas|to|estou|tou)\s*(pesquis|olhando|vendo|cotando)|so queria saber|so pra saber|so uma duvida|ainda vou ver|vou pensar/;
const URGENTE = /urgent|hoje|agora|rapido|o quanto antes|preciso logo|\bja\b|pra ontem|trabalho|emergencia/;


// ---------- pré-diagnóstico (experiência de bancada): explica, orienta e dá o prazo médio ----------
// Sempre deixa claro que é uma orientação: o diagnóstico definitivo é feito na avaliação.
const DIAG = {
  'Troca de tela': { o: 'tela trincada, manchas, listras ou toque falhando normalmente pedem a troca do conjunto da tela (display + touch). Às vezes listras vêm do cabo flex — a avaliação confirma.', c: 'se o vidro estiver trincado, evite passar o dedo nas rachaduras e, se puder, coloque uma película ou fita por cima para não se cortar.', p: '1 a 2 horas' },
  'Troca de vidro': { o: 'quando só o vidro trincou e a imagem e o toque estão perfeitos, em muitos modelos dá para trocar só o vidro, o que sai mais em conta.', c: 'evite pressionar a área trincada para não danificar a tela por baixo.', p: '2 a 4 horas' },
  'Bateria': { o: 'bateria que descarrega rápido, desliga sozinha com carga ou está estufada costuma estar no fim da vida útil — a troca resolve.', c: 'se a bateria estiver estufada (tela levantando ou traseira abaulada), pare de usar e de carregar o aparelho, por segurança.', p: 'cerca de 40 minutos' },
  'Conector de carga': { o: 'quando o carregador fica folgado, só carrega em certa posição ou não carrega, na maioria das vezes é sujeira no conector ou o conector gasto. Primeiro limpamos; se não resolver, trocamos.', c: 'teste antes com outro cabo e outra fonte — às vezes o problema está no carregador.', p: 'cerca de 1 hora' },
  'Contato com água': { o: 'aparelho que molhou precisa de limpeza técnica na placa o quanto antes, porque a oxidação avança com o tempo.', c: 'desligue o aparelho agora, NÃO tente carregar e não coloque no arroz (atrasa o atendimento). Traga o quanto antes.', p: '24 a 48 horas (secagem e limpeza da placa)' },
  'Não liga': { o: 'aparelho que não liga pode ser bateria, conector, botão ou placa. Fazemos um teste completo para achar a causa exata antes de qualquer serviço.', c: 'deixe carregando uns 30 minutos com outro carregador antes de trazer — às vezes é só bateria zerada.', p: 'diagnóstico no mesmo dia' },
  'Desbloqueio': { o: 'para desbloqueio, por segurança, pedimos documento e comprovação de que o aparelho é seu (nota fiscal ou caixa).', c: 'traga um documento com foto e, se tiver, a nota fiscal ou a caixa do aparelho.', p: 'varia conforme o modelo' },
  'Software': { o: 'travamentos e lentidão normalmente se resolvem com atualização, limpeza ou reinstalação do sistema.', c: 'se possível, faça backup das fotos e contatos antes de trazer.', p: '1 a 3 horas' },
  'Câmera': { o: 'câmera embaçada, preta ou que não foca pode ser a lente (vidro) ou o módulo da câmera — testamos na hora para indicar a peça certa.', c: 'limpe a lente com um pano macio antes, às vezes é só sujeira.', p: 'cerca de 1 hora' },
  'Áudio': { o: 'som baixo ou falhando costuma ser sujeira na saída de som, alto-falante ou microfone com defeito.', c: 'confira se não está no modo silencioso ou conectado a algum fone Bluetooth.', p: 'cerca de 1 hora' },
  'Reparo em placa': { o: 'reparo em placa é um serviço especializado, feito com micro-solda após um diagnóstico detalhado.', c: 'não deixe outras pessoas abrirem o aparelho antes, para não piorar o defeito.', p: '1 a 3 dias úteis' },
};
function preDiagnostico(defeito) {
  const itens = String(defeito || '').split(',').map((x) => x.trim()).filter((x) => DIAG[x]);
  if (!itens.length) return '';
  const d = DIAG[itens[0]];
  return `🔎 *Pelo que você descreveu:* ${d.o}\n⚠️ *Enquanto isso:* ${d.c}\n⏱️ *Prazo médio:* ${d.p} — confirmado na avaliação.\n\n`;
}

// ---------- horário pedido pelo cliente ----------
function dataSP(agora = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(agora).map((x) => [x.type, x.value]));
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
}
const faixas = (v) => (v ? String(v).split(',').map((f) => f.trim().split('-')).filter((x) => x.length === 2).map(([a, b]) => [hm(a), hm(b)]) : []);
const hm = (s) => { const [h, m] = s.trim().split(':').map(Number); return h * 60 + (m || 0); };
const fmtH = (min) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;

export function rotuloDia(offset, agora = new Date()) {
  const d = new Date(dataSP(agora).getTime() + offset * 86400000);
  const dia = NOME_DIA[d.getUTCDay()];
  const dm = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return offset === 0 ? `hoje (${dia})` : offset === 1 ? `amanhã (${dia})` : `${dia} ${dm}`;
}
function isoDia(offset, min, agora) {
  const d = new Date(dataSP(agora).getTime() + offset * 86400000);
  return `${d.toISOString().slice(0, 10)}T${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
export function sugerirHorarios(horarios, urgente, agora = new Date()) {
  const { dia, min } = agoraSP(agora);
  const out = [];
  for (let o = 0; o < 7 && out.length < 2; o++) {
    const fs = faixas(horarios?.[DIAS[(dia + o) % 7]]);
    for (const [a, b] of fs) {
      let ini = a;
      if (o === 0) ini = Math.max(a, Math.ceil((min + 40) / 30) * 30);
      if (ini <= b - 30) { out.push({ offset: o, min: ini }); break; }
    }
  }
  return urgente ? out : out.slice(0, 2);
}
export function lerHorario(texto, horarios, agora = new Date()) {
  const n = normalizar(texto);
  const { dia, min: agoraMin } = agoraSP(agora);
  let offset = null;
  if (/depois de amanha/.test(n)) offset = 2;
  else if (/amanha/.test(n)) offset = 1;
  else if (/\b(hoje|agora)\b/.test(n)) offset = 0;
  else {
    const nomes = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
    for (const [k, v] of Object.entries(nomes)) if (n.includes(k)) { offset = (v - dia + 7) % 7; break; }
  }
  let min = null;
  const t = n.match(/\b(\d{1,2})\s*(?:h|:|horas?|hrs?)\s*(\d{2})?\b/) || n.match(/\bas\s+(\d{1,2})(?:\s*e\s*(meia|\d{2}))?\b/);
  if (t) { let h = +t[1]; const mm = t[2] === 'meia' ? 30 : +(t[2] || 0); if (h < 8 && /tarde|noite/.test(n)) h += 12; if (h >= 0 && h < 24) min = h * 60 + mm; }
  else if (/meio dia/.test(n)) min = 720;
  else if (/manha|cedo/.test(n)) min = -1; // primeira hora da manhã
  else if (/tarde/.test(n)) min = -2;
  if (offset === null && min === null) return null;
  if (offset === null) offset = min !== null && min > 0 && min > agoraMin + 30 ? 0 : 1;
  const fs = faixas(horarios?.[DIAS[(dia + offset) % 7]]);
  if (!fs.length) return { erro: `Nesse dia (${rotuloDia(offset, agora)}) a loja fica fechada.` };
  if (min === -1) min = fs[0][0];
  if (min === -2) { const f = fs.find(([, y]) => y > 780) || fs[fs.length - 1]; min = Math.max(f[0], Math.min(780, f[1] - 30)); }
  if (min === null) return { offset, precisaHora: true, faixas: fs };
  if (offset === 0 && min < agoraMin + 15) return { erro: 'Esse horário de hoje já passou.' };
  if (!fs.some(([a, b]) => min >= a && min < b)) return { erro: `Nesse horário estamos fechados. ${rotuloDia(offset, agora)} atendemos ${fs.map(([a, b]) => `das ${fmtH(a)} às ${fmtH(b)}`).join(' e ')}.` };
  return { offset, min, iso: isoDia(offset, min, agora), rotulo: `${rotuloDia(offset, agora)} às ${fmtH(min)}` };
}

// ---------- perguntas de cada etapa ----------
function pergunta(etapa, a, loja, agora) {
  const d = a.dados || {};
  switch (etapa) {
    case 'abertura': return 'Para começar, qual é o seu nome?';
    case 'aparelho': return `Qual é o modelo do aparelho? (ex.: iPhone 11, Galaxy A12, Moto G8)`;
    case 'defeito': return `E o que está acontecendo com o ${d.aparelho || 'aparelho'}? (tela quebrada, bateria, não carrega, não liga...)`;
    case 'urgencia': return 'É urgente? Você precisa dele hoje, ou pode ser nos próximos dias?';
    case 'horario': {
      const s = sugerirHorarios(loja?.horarios, d.urgencia === 'urgente', agora);
      const op = s.map((x) => `• ${rotuloDia(x.offset, agora)} às ${fmtH(x.min)}`).join('\n');
      return `Que dia e horário fica bom para você trazer o aparelho?${op ? `\nTenho disponível:\n${op}\n(ou me diga outro horário)` : ''}`;
    }
    case 'confirmar': return `Vou confirmar:\n👤 ${d.nome || '-'}\n📱 ${d.aparelho || '-'}\n🔧 ${d.defeito || '-'}\n🗓️ ${d.horario_rotulo || '-'}\n\nEstá tudo certo? (sim / não)`;
    default: return '';
  }
}
const proxima = (a) => {
  const d = a.dados || {};
  if (!d.nome) return 'abertura';
  if (!d.aparelho) return 'aparelho';
  if (!d.defeito) return 'defeito';
  if (!d.urgencia) return 'urgencia';
  if (!d.horario) return 'horario';
  return 'confirmar';
};
function precoEstimado(loja, d) {
  const linhas = String(loja?.tabela_precos || '').split('\n').filter(Boolean);
  const chaves = normalizar(`${d.aparelho || ''} ${d.defeito || ''}`).split(' ').filter((w) => w.length > 2);
  const ok = linhas.filter((l) => { const ln = normalizar(l); return chaves.filter((c) => ln.includes(c)).length >= 2; });
  return ok.length ? ok.slice(0, 2).join('\n') : null;
}

// ---------- conversa ----------
// a = atendimento atual (ou null). Retorna { resposta, atendimento (novo estado ou null), humano }
export function conversar({ texto, atendimento, modelo, loja, ordens, aparelhos = [], agora = new Date() }) {
  const n = normalizar(texto);
  const cls = classificar(modelo, texto);
  // venda de aparelhos: se o cliente quer COMPRAR, o vendedor atende (o conserto segue igual)
  if (!atendimento || String(atendimento.etapa || '').startsWith('venda')) {
    const v = vender({ texto, atendimento, aparelhos, loja, cls });
    if (v) return v;
  }
  const intencao = ['1', '6'].includes(n) ? 'conserto' : cls.intencao;

  // sem atendimento aberto: só abre o roteiro se o cliente quer consertar/orçar algo
  if (ehPrivado(n) || (!atendimento && ehOfensa(n))) { const r0 = responder({ texto, modelo, loja, ordens, agora }); return { resposta: r0.resposta, atendimento: null, humano: r0.humano, intencao: r0.intencao }; }
  if (!atendimento) {
    const temProblema = extrairDefeito(texto);
    const INFO = ['status_os', 'horario', 'aberto_agora', 'localizacao', 'pagamento', 'garantia', 'agradecimento', 'despedida', 'saudacao', 'humano'];
    if (intencao === 'conserto' || (temProblema && !(INFO.includes(intencao) && cls.confianca >= 0.6)) || (intencao === 'preco' && !precoEstimado(loja, { aparelho: extrairAparelho(texto), defeito: temProblema }))) {
      const a = { etapa: 'abertura', status: 'em_andamento', dados: {}, fora: [] };
      const ap = extrairAparelho(texto), df = extrairDefeito(texto);
      if (ap) a.dados.aparelho = ap;
      if (df) a.dados.defeito = df;
      a.etapa = proxima(a);
      const ab = `${saudacaoHora(agora)}! Aqui é a ${nomeAtendente(loja)}, da ${loja?.nome || 'K1 Assistência Técnica'} 😊 ${sorteia(['Fique tranquilo(a), vou te ajudar com o conserto', 'Pode contar comigo, já vou cuidar do seu atendimento', 'Que bom que você nos procurou, vou te ajudar'])}${ap || df ? ` (${[ap, df].filter(Boolean).join(' — ')})` : ''}.`;
      return { resposta: `${ab}\n${df ? '\n' + preDiagnostico(df) : ''}${pergunta(a.etapa, a, loja, agora)}`, atendimento: a, humano: false };
    }
    const r = responder({ texto, modelo, loja, ordens, agora });
    return { resposta: r.resposta, atendimento: null, humano: r.humano, intencao: r.intencao };
  }

  const a = { ...atendimento, dados: { ...(atendimento.dados || {}) }, fora: [...(atendimento.fora || [])] };
  const d = a.dados;
  const etapa = a.etapa;

  if (intencao === 'humano' && cls.confianca >= 0.6) {
    a.status = 'humano';
    return { resposta: 'Claro, com todo prazer! Já chamei o técnico e ele continua seu atendimento por aqui em instantes 👍', atendimento: a, humano: true };
  }
  if (/^(cancela|cancelar|desisto|deixa pra la|nao quero mais)/.test(n)) {
    a.status = 'cancelado';
    return { resposta: 'Tudo bem, cancelei o agendamento sem problema nenhum. Quando precisar, estaremos aqui de portas abertas para você! 🙏', atendimento: a, humano: false };
  }
  if (PESQUISANDO.test(n)) {
    if (!a.fora.some((f) => f.motivo === 'Só pesquisando')) a.fora.push({ etapa, motivo: 'Só pesquisando' });
    const est = precoEstimado(loja, d);
    return { resposta: `Sem problema, pode pesquisar à vontade! 😉${est ? `\nPara te ajudar, o valor de referência é:\n${est}` : ''}\nA avaliação aqui é sem compromisso. ${pergunta(etapa, a, loja, agora)}`, atendimento: a, humano: false };
  }

  // fora do processo: pergunta outra coisa no meio do roteiro → responde e volta
  const ehPergunta = /\?|^(quanto|qual|quais|onde|que horas|como|voces|vcs|tem|abre|fecha|ate que|aceita|faz|fazem)\b/.test(n);
  if (FORA[intencao] && cls.confianca >= 0.55 && ehPergunta && !(etapa === 'horario' && ['horario', 'aberto_agora'].includes(intencao) && lerHorario(texto, loja?.horarios, agora))) {
    a.fora.push({ etapa, motivo: FORA[intencao] });
    let r;
    if (intencao === 'preco') {
      const est = precoEstimado(loja, d);
      r = est ? `O valor de referência é:\n${est}\nO valor final é confirmado na avaliação.` : `O valor depende da avaliação${d.aparelho ? ` do ${d.aparelho}` : ''}. Fazemos o orçamento na hora e sem compromisso.`;
    } else r = responder({ texto, modelo, loja, ordens, agora }).resposta;
    return { resposta: `${r}\n\nVoltando ao seu agendamento: ${pergunta(etapa, a, loja, agora)}`, atendimento: a, humano: false };
  }

  switch (etapa) {
    case 'abertura': {
      let nome = texto.trim().replace(/^(meu nome e|meu nome é|me chamo|sou o|sou a|eu sou o|eu sou a|aqui e o|aqui é o|aqui e a|aqui é a|e o|é o|e a|é a)\s+/i, '').split(/[\s,.!]+/).slice(0, 2).join(' ');
      if (!nome || nome.length < 2 || /\d/.test(nome)) return { resposta: pergunta('abertura', a, loja, agora), atendimento: a };
      d.nome = nome.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
      break;
    }
    case 'aparelho': d.aparelho = extrairAparelho(texto) || texto.trim().slice(0, 40); { const df = extrairDefeito(texto); if (df && !d.defeito) d.defeito = df; } break;
    case 'defeito': d.defeito = extrairDefeito(texto) || texto.trim().slice(0, 80); break;
    case 'urgencia': {
      const calmo = /^nao|sem pressa|tranquilo|nao e urgente|pode ser|proximos|semana|qualquer|tanto faz|depois|sem urgencia|quando der/.test(n);
      if (URGENTE.test(n) && !calmo) d.urgencia = 'urgente';
      else if (calmo || SIM.test(n)) d.urgencia = SIM.test(n) && !calmo ? 'urgente' : 'normal';
      else return { resposta: pergunta('urgencia', a, loja, agora), atendimento: a };
      break;
    }
    case 'horario': {
      const h = lerHorario(texto, loja?.horarios, agora);
      if (!h) return { resposta: `Não entendi o horário 😅 ${pergunta('horario', a, loja, agora)}`, atendimento: a };
      if (h.erro) return { resposta: `${h.erro}\n${pergunta('horario', a, loja, agora)}`, atendimento: a };
      if (h.precisaHora) return { resposta: `Certo, ${rotuloDia(h.offset, agora)}. Que horas? Atendemos ${h.faixas.map(([x, y]) => `das ${fmtH(x)} às ${fmtH(y)}`).join(' e ')}.`, atendimento: a };
      d.horario = h.iso; d.horario_rotulo = h.rotulo;
      break;
    }
    case 'confirmar': {
      const novo = lerHorario(texto, loja?.horarios, agora);
      if (novo && !novo.erro && !novo.precisaHora && !SIM.test(n)) {
        a.fora.push({ etapa, motivo: 'Mudou o dia' });
        d.horario = novo.iso; d.horario_rotulo = novo.rotulo;
        return { resposta: `Claro, tranquilo! Mudei para ${novo.rotulo}.\n${pergunta('confirmar', a, loja, agora)}`, atendimento: a };
      }
      if (SIM.test(n)) {
        a.status = 'confirmado'; a.etapa = 'concluido';
        const end = loja?.endereco ? `\n\n${localizacaoLoja(loja)}` : '';
        return { resposta: `Agendado com sucesso, ${d.nome}! ✅ Te esperamos ${d.horario_rotulo}.${/água/.test(d.defeito || '') ? '\n💧 Como o aparelho molhou, se conseguir trazer antes, melhor: a oxidação avança com o tempo.' : ''}${end}\n\n📋 *Para agilizar:*\n• Traga o aparelho e, se tiver, o carregador\n• Se puder, faça backup das fotos e contatos\n• Traga a senha de desbloqueio (ou desative) para testarmos tudo depois do conserto\n\n🛡️ Nossos serviços têm garantia e você recebe a ordem de serviço por aqui.\nQualquer dúvida, é só me chamar. Obrigada pela confiança! 🙏`, atendimento: a };
      }
      if (NAO.test(n)) {
        a.fora.push({ etapa, motivo: 'Mudou o dia' });
        delete d.horario; delete d.horario_rotulo; a.etapa = 'horario';
        return { resposta: `Sem problema! ${pergunta('horario', a, loja, agora)}`, atendimento: a };
      }
      return { resposta: pergunta('confirmar', a, loja, agora), atendimento: a };
    }
    default: break;
  }
  a.etapa = proxima(a);
  let extra = '';
  if (etapa === 'defeito' || (etapa === 'aparelho' && d.defeito && !atendimento.dados?.defeito)) { const est = precoEstimado(loja, d); extra = `Obrigada por explicar, ${d.nome || ''}!\n\n${preDiagnostico(d.defeito)}${est ? `💰 Valor de referência:\n${est}\n\n` : ''}`.replace(', !', '!'); }
  if (etapa === 'urgencia' && d.urgencia === 'urgente') extra = `Entendi, vamos priorizar! ${situacaoHorario(loja?.horarios, agora).texto}\n`;
  if (etapa === 'abertura') extra = `Muito prazer, ${d.nome}! 😊 `;
  return { resposta: `${extra}${pergunta(a.etapa, a, loja, agora)}`, atendimento: a, humano: false };
}
