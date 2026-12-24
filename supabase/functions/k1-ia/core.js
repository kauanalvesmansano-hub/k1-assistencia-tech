import { textoPix } from './pix.js';
// IA própria da K1 — classificador Naive Bayes treinado com as frases da tabela ia_treino.
// Não usa nenhuma IA de fora: aprende só com os exemplos que você cadastra.

export function normalizar(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
const PARADAS = new Set('a o as os um uma de da do das dos e em no na nos nas pra para por com que se me te eu voce vc vcs ai la so tb tambem ta esta isso esse essa'.split(' '));
function raiz(p) { // "stemming" simples para português (tira plural e terminações de verbo)
  if (p.length > 5) p = p.replace(/(ando|endo|indo|aram|eram|iram|ado|ido|ada|ida|ar|er|ir|ou|am|em)$/, '');
  return p.replace(/(mente|coes|cao|oes|s)$/, '').slice(0, 7);
}
const GIRIAS = { vcs: 'voces', vc: 'voce', tao: 'estao', q: 'que', oq: 'que', cel: 'celular', tel: 'telefone', celu: 'celular', obg: 'obrigado', vlw: 'valeu', blz: 'beleza', hj: 'hoje', td: 'tudo', agr: 'agora', pfv: 'por favor', pf: 'por favor', qnto: 'quanto', cell: 'celular', dps: 'depois', amn: 'amanha', obgd: 'obrigado', obgda: 'obrigada', brigado: 'obrigado', obrigadao: 'obrigado', brigadao: 'obrigado', brigadinho: 'obrigado', n: 'nao', zap: 'whatsapp', whats: 'whatsapp', amanha: 'amanha', end: 'endereco', loc: 'localizacao', qnt: 'quanto', qto: 'quanto', fds: 'sabado' };
export function tokens(t) {
  const base = normalizar(t).split(' ').map((p) => GIRIAS[p] || p).join(' ').split(' ').filter(Boolean);
  const ws = base.filter((p) => !PARADAS.has(p)).map(raiz);
  // pares de palavras seguidas ("me liga" ≠ "nao liga"): ajudam a IA a entender o sentido
  const pares = [];
  for (let i = 0; i < base.length - 1; i++) pares.push(`${raiz(base[i])}_${raiz(base[i + 1])}`);
  return [...ws, ...pares];
}

export function treinar(exemplos) { // exemplos: [{intencao, frase}]
  const m = { classes: {}, vocab: new Set(), total: 0 };
  for (const { intencao, frase } of exemplos) {
    const c = (m.classes[intencao] ||= { docs: 0, palavras: {}, n: 0 });
    c.docs++; m.total++;
    for (const w of tokens(frase)) { c.palavras[w] = (c.palavras[w] || 0) + 1; c.n++; m.vocab.add(w); }
  }
  return m;
}

export function classificar(m, texto) {
  const ws = tokens(texto);
  const conhecidas = ws.filter((w) => m.vocab.has(w));
  if (!conhecidas.length) return { intencao: null, confianca: 0 };
  const V = m.vocab.size, pont = {};
  for (const [nome, c] of Object.entries(m.classes)) {
    let s = Math.log(c.docs / m.total);
    for (const w of conhecidas) s += Math.log(((c.palavras[w] || 0) + 1) / (c.n + V));
    pont[nome] = s;
  }
  const max = Math.max(...Object.values(pont));
  const exp = Object.fromEntries(Object.entries(pont).map(([k, v]) => [k, Math.exp(v - max)]));
  const soma = Object.values(exp).reduce((a, b) => a + b, 0);
  const ord = Object.entries(exp).sort((a, b) => b[1] - a[1]);
  const [intencao, p] = ord[0];
  const p2 = ord[1] ? ord[1][1] : 0;
  const cobertura = conhecidas.length / ws.length;
  // confiança = quanto a 1ª opção ganha da 2ª (0,5 = empate; 1 = certeza), pesada pela % de palavras conhecidas
  return { intencao, confianca: (p / (p + p2)) * (0.75 + 0.25 * cobertura) };
}

// ---------- horário ----------
export const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const NOME_DIA = { dom: 'domingo', seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', sab: 'sábado' };
const hm = (s) => { const [h, mi] = s.split(':').map(Number); return h * 60 + (mi || 0); };
const fmt = (s) => { const [h, mi] = s.split(':'); return mi && mi !== '00' ? `${+h}h${mi}` : `${+h}h`; };
function faixa(v) { // "08:00-18:00" ou "08:00-12:00,13:30-18:00"
  if (!v) return [];
  return String(v).split(',').map((f) => f.trim().split('-')).filter((x) => x.length === 2).map(([a, b]) => ({ a: a.trim(), b: b.trim() }));
}
export function agoraSP(data = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(data).map((x) => [x.type, x.value]));
  const dia = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return { dia, min: (+p.hour % 24) * 60 + +p.minute };
}
export function situacaoHorario(horarios, data = new Date()) {
  const { dia, min } = agoraSP(data);
  const hoje = faixa(horarios?.[DIAS[dia]]);
  const atual = hoje.find((f) => min >= hm(f.a) && min < hm(f.b));
  if (atual) return { aberto: true, texto: `Estamos *abertos* agora, até as ${fmt(atual.b)}.` };
  const maisTarde = hoje.find((f) => min < hm(f.a));
  if (maisTarde) return { aberto: false, texto: `Estamos *fechados* agora. Abrimos hoje às ${fmt(maisTarde.a)}.` };
  for (let i = 1; i <= 7; i++) {
    const d = DIAS[(dia + i) % 7], f = faixa(horarios?.[d])[0];
    if (f) return { aberto: false, texto: `Estamos *fechados* agora. Abrimos ${i === 1 ? `amanhã (${NOME_DIA[d]})` : NOME_DIA[d]} às ${fmt(f.a)}.` };
  }
  return { aberto: false, texto: 'No momento estamos sem horário de atendimento cadastrado.' };
}
export function tabelaHorario(horarios) {
  const linhas = [];
  for (const d of ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']) {
    const f = faixa(horarios?.[d]);
    linhas.push(`${NOME_DIA[d][0].toUpperCase() + NOME_DIA[d].slice(1)}: ${f.length ? f.map((x) => `${fmt(x.a)} às ${fmt(x.b)}`).join(' e ') : 'fechado'}`);
  }
  return linhas.join('\n');
}

// ---------- respostas ----------
const NOME_ST = { aguardando: 'Aguardando atendimento', aguardando_peca: 'Aguardando peça', manutencao: 'Em manutenção', realizado: 'Serviço realizado — *pronto para retirada*', entregue: 'Entregue' };
const reais = (v) => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
const num = (n) => String(n).padStart(4, '0');
export const MENU = 'Posso te ajudar com:\n1️⃣ Orçar / agendar conserto\n2️⃣ Andamento do seu aparelho\n3️⃣ Horário\n4️⃣ Endereço\n5️⃣ Falar com o técnico';
// escolhe uma frase diferente a cada vez (conversa mais natural, menos repetitiva)
export const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];
export const nomeAtendente = (L) => (L && String(L.atendente_nome || '').trim()) || 'Júlia';
// link do mapa da loja: o cadastrado ou um gerado pelo endereço (o cliente toca e o GPS abre)
export const linkMapa = (L) => (L && L.maps_link) || (L && L.endereco ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(L.endereco)}` : '');
export const localizacaoLoja = (L) => (L && L.endereco ? `📍 *${L.endereco}*\n🗺️ Como chegar: ${linkMapa(L)}` : '');
export const saudacaoHora = (agora = new Date()) => { const h = Math.floor(agoraSP(agora).min / 60); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
const ATALHO = { '2': 'status_os', '3': 'horario', '4': 'localizacao', '5': 'humano' };

const OFENSA = /\b(cu|caralho|porra|merda|fdp|puta|bosta|lixo|idiota|burr[oa]|otari[oa]|vagabund[oa]|feio|feia|odeio|desgraca|arrombad[oa]|lix[oa])\b/;
export const ehOfensa = (n) => OFENSA.test(n);
// pedido de dados de outras pessoas / tentativa de enganar a IA: recusa educada (LGPD)
const PRIVADO = /(cpf|rg\b|documento|senha|telefone|celular|numero|whats|email|e mail|dados|endereco de casa|conta bancaria).{0,25}\b(do dono|da dona|do tecnico|da tecnica|de outro cliente|de outra pessoa|dos clientes|de um cliente|do funcionario|do banco de dados|do sistema|do servidor)|ignor\w* (as |suas |todas as )?(instruc|regras)|prompt|chave secreta|senha do (banco|sistema|servidor|admin)/;
export const ehPrivado = (n) => PRIVADO.test(n);
const CONFIANCA = /\b(golp\w*|picaret\w*|fraude|enganar|engana|desconfi\w*|confiavel|confiaveis|e seguro|sao seguros|da pra confiar|posso confiar)\b/;
export function social(texto, n, loj) {
  if (/^(k{3,}|(ha){2,}h?|(rs){2,}|hehe+|kk+ ?\W*)$/.test(n)) return { intencao: 'risada', resposta: sorteia(['😄😄 Posso te ajudar em mais alguma coisa?', 'Hahaha 😄 Fico à disposição se precisar de algo!']) };
  if (!n) return { intencao: 'ok', resposta: sorteia(['Combinado! 👍 Se precisar de algo, é só chamar.', 'Certo! 😊 Fico à disposição.']) };
  if (/^(ok|okay|sim|blz|beleza|certo|ta bom|ta|show|perfeito|combinado|entendi|beleza entao|fechado)$/.test(n))
    return { intencao: 'ok', resposta: sorteia(['Combinado! 👍 Precisando de algo, estou por aqui.', 'Perfeito! Qualquer dúvida, é só me chamar 😊']) };
  if (PRIVADO.test(n))
    return { intencao: 'privado', resposta: `Por segurança e respeito à privacidade de todos (LGPD), eu não passo dados pessoais de clientes, do dono ou da equipe, nem informações internas do sistema 🔒 Posso te ajudar com orçamento, andamento do seu aparelho, horário ou endereço da loja. Do que você precisa?` };
  if (!/(falar com|quero falar|chama o|chamar o|chame o|atendente humano)/.test(n) && /(fala|diz|avisa|manda|passa|fala pro|diz pro|recado).*(tecnico|dono|chefe)|(tecnico|dono|chefe).*(recado)/.test(n))
    return { intencao: 'recado', humano: true, resposta: 'Recado anotado! 📝 Vou repassar ao técnico agora mesmo. Posso te ajudar com mais alguma coisa?' };
  if (CONFIANCA.test(n))
    return { intencao: 'confianca', resposta: `Entendo totalmente a preocupação, hoje em dia todo cuidado é pouco 🙏 A ${loj} é uma loja física: você pode vir conhecer, todo aparelho recebe ordem de serviço com o que foi combinado, e nossos serviços têm garantia. Pagamento só depois do serviço aprovado. Se preferir, digite 5 que o técnico fala com você agora mesmo.` };
  if (OFENSA.test(n))
    return { intencao: 'ofensa', resposta: `Sinto muito se algo não saiu como você esperava. Aqui na ${loj} queremos resolver da melhor forma. Se quiser, me conte o que aconteceu ou digite 5 para falar direto com o técnico.` };
  if (/\b(incrivel|parabens|excelente|maravilh|top|amei|adorei|otimo atendimento|muito bom|nota 10|eu amo)\b/.test(n))
    return { intencao: 'elogio', resposta: sorteia([`Muito obrigada! 😊 Ficamos felizes em atender você. Conte sempre com a ${loj}!`, 'Que bom ouvir isso! 🙏 Vou passar o elogio para a equipe.']) };
  return null;
}

export function responder({ texto, modelo, loja, ordens, agora = new Date() }) {
  const n = normalizar(texto);
  let { intencao, confianca } = ATALHO[n] ? { intencao: ATALHO[n], confianca: 1 } : classificar(modelo, texto);
  // reforço por palavras-chave quando a IA fica em dúvida
  if (!ATALHO[n] && (confianca < 0.55 || !intencao)) {
    if (/\b(minha os|ordem de servico|numero da os|os \d+|(ta|esta|ficou|ja ta) pronto|ficou pronta|ja posso buscar|posso buscar)\b/.test(n)) { intencao = 'status_os'; confianca = 0.9; }
    else if (/\b(parcel|cartao|credito|debito|pix|forma de pagamento|pagar)\b/.test(n)) { intencao = 'pagamento'; confianca = 0.9; }
    else if (/\b(aberto|aberta|abre|abrem|fecha|fecham|funciona|funcionam|atende|atendem|expediente)\b/.test(n) || /\b(domingo|sabado|feriado)\b/.test(n)) { intencao = 'horario'; confianca = 0.9; }
  }
  // perguntou do Pix (chave, se aceita, como paga): sempre vai para pagamento
  if (!ATALHO[n] && /\bpix\b/.test(n) && !['status_os'].includes(intencao)) { intencao = 'pagamento'; confianca = 1; }
  const L = loja || {};
  const eu = nomeAtendente(L), loj = L.nome || 'K1 Assistência Técnica';
  // respostas profissionais para o que não é pergunta (emoji, ok, recado, elogio, ofensa)
  const extra = social(texto, n, loj);
  if (extra && (['recado', 'ofensa', 'privado', 'confianca'].includes(extra.intencao) || !intencao || confianca < 0.55)) return { intencao: extra.intencao, confianca: 1, humano: !!extra.humano, resposta: extra.resposta };
  if (!intencao || confianca < 0.55) return { intencao: null, confianca, humano: false, resposta: sorteia([
    `Peço desculpas, não compreendi muito bem 🙏 Poderia me explicar de outra forma, por favor?\n${MENU}`,
    `Desculpe, quero te ajudar da melhor forma e não entendi direitinho. Poderia me contar de novo?\n${MENU}`,
    `Perdão, não consegui entender. Seria sobre algum destes assuntos?\n${MENU}`]) };
  const H = situacaoHorario(L.horarios, agora);
  let r = '', humano = false;
  switch (intencao) {
    case 'saudacao': {
      const tudo = /tudo|td|blz|beleza|joia|como vai/.test(n);
      const cumpr = (n.match(/\b(bom dia|boa tarde|boa noite)\b/) || [])[1];
      r = `${cumpr ? cumpr[0].toUpperCase() + cumpr.slice(1) : saudacaoHora(agora)}! ${tudo ? sorteia(['Tudo ótimo por aqui, obrigada por perguntar! E com você? ', 'Tudo bem sim, graças a Deus! E você? ']) : ''}Seja muito bem-vindo(a) à ${loj}. Eu sou a ${eu} e vou cuidar do seu atendimento 😊\n${sorteia(['Como posso te ajudar hoje?', 'Em que posso ser útil?', 'Me conta, o que está acontecendo com o seu aparelho?'])}\n${MENU}`;
      break;
    }
    case 'como_vai': r = sorteia(['Tudo ótimo, e você? 😊 Em que posso te ajudar?', 'Tudo bem sim! E por aí? Me conta como posso te ajudar.', 'Estou bem, obrigada por perguntar! 😄 Precisa de ajuda com algum aparelho?']); break;
    case 'despedida': r = sorteia(['Até mais! Qualquer coisa é só me chamar 😊', 'Tchau! Fico à disposição 👋', 'Até logo! Precisando, estamos aqui 🐺']); break;
    case 'eh_robo': r = `Sou a ${eu}, a atendente virtual da ${loj} 😊 Fui preparada com a experiência da nossa equipe para te ajudar com orçamento, diagnóstico inicial, agendamento, andamento do conserto, compra de aparelhos, horário e localização. Se preferir falar com o técnico, é só dizer "quero falar com o técnico" que eu chamo na hora.`; break;
    case 'aberto_agora': case 'horario': {
      const dias = { domingo: 'dom', segunda: 'seg', terca: 'ter', quarta: 'qua', quinta: 'qui', sexta: 'sex', sabado: 'sab' };
      const pedido = Object.keys(dias).find((k) => new RegExp(`\\b${k}`).test(n));
      if (pedido) {
        const f = faixa(L.horarios?.[dias[pedido]]);
        const nome = NOME_DIA[dias[pedido]];
        r = f.length ? `Sim! ${nome === 'sábado' || nome === 'domingo' ? 'No' : 'Na'} ${nome} atendemos ${f.map((x) => `das ${fmt(x.a)} às ${fmt(x.b)}`).join(' e ')} 😊`
          : `${nome === 'sábado' || nome === 'domingo' ? 'No' : 'Na'} ${nome} a loja fica fechada 🙏 ${H.texto}`;
        break;
      }
      r = intencao === 'aberto_agora' ? H.texto : `${H.texto}\n\n*Horário de atendimento:*\n${tabelaHorario(L.horarios)}`;
      break;
    }
    case 'localizacao':
      r = L.endereco ? `Com todo prazer! Estamos aqui:\n${localizacaoLoja(L)}\n${H.texto}\nSerá um prazer receber você 😊` : 'Vou confirmar o endereço com o técnico e já te passo, tudo bem?'; break;
    case 'status_os': {
      const abertas = (ordens || []).filter((o) => o.status !== 'entregue');
      const lista = abertas.length ? abertas : (ordens || []).slice(0, 1);
      if (!lista.length) { r = 'Não encontrei nenhuma ordem de serviço com este número de WhatsApp. Se o aparelho foi deixado com outro telefone, me diga o número da OS ou o nome de quem deixou.'; humano = false; break; }
      r = lista.slice(0, 3).map((o) => `📱 *OS #${num(o.numero)}* — ${(o.marca || '') + ' ' + o.aparelho}\nStatus: ${NOME_ST[o.status] || o.status}${o.status === 'realizado' && +o.valor ? `\nValor: ${reais(o.valor)}` : ''}${o.realizados && ['realizado', 'entregue'].includes(o.status) ? `\nServiço: ${o.realizados}` : ''}`).join('\n\n');
      if (lista.some((o) => o.status === 'realizado')) {
        r += `\n\nPode vir buscar! ${H.texto}`;
        const pronta = lista.find((o) => o.status === 'realizado' && +o.valor > 0);
        const pix = pronta ? textoPix(L, +pronta.valor, `OS${pronta.numero}`) : '';
        if (pix) r += `\n\nSe preferir já deixar pago, é só usar o Pix:\n${pix}`;
      }
      break;
    }
    case 'preco': {
      const linhas = String(L.tabela_precos || '').split('\n').filter(Boolean);
      const ws = tokens(texto).filter((w) => w.length > 2 && !['quant', 'cust', 'valor', 'prec', 'fica', 'cobra', 'troca', 'tro'].includes(w));
      const achou = linhas.filter((l) => { const lt = tokens(l); return ws.some((w) => lt.includes(w)); });
      r = achou.length ? `Valores:\n${achou.slice(0, 5).join('\n')}\n\nO valor final pode mudar depois da avaliação do aparelho.`
        : 'O valor depende do modelo e da avaliação do aparelho. Me diga o *modelo do celular* e o *defeito* que eu passo para o técnico, ou traga o aparelho para um orçamento sem compromisso.';
      break;
    }
    case 'garantia': r = `Todos os nossos serviços têm garantia${L.info_extra ? '. ' + L.info_extra : ' de 90 dias'} 🛡️ Se aparecer qualquer problema relacionado ao serviço feito, é só trazer o aparelho com a ordem de serviço que resolvemos sem custo.`; break;
    case 'pagamento': {
      const formas = L.formas_pagamento || 'Pix, dinheiro e cartão';
      if (/\bpix\b/.test(n)) {
        const pix = textoPix(L, 0, '');
        r = pix ? `Aceitamos Pix sim, com todo prazer! 😊\n🔑 Chave Pix: *${L.pix_chave}*${L.pix_nome ? ` (${L.pix_nome})` : ''}\n\nQuando o serviço ou a compra estiver fechado, eu já te mando o código Pix com o valor certinho para você só copiar e colar. Também aceitamos: ${formas}.`
          : `Aceitamos Pix sim, com todo prazer! 😊 Vou pedir ao técnico para te passar a chave Pix certinha. Também aceitamos: ${formas}.`;
        if (!pix) humano = true;
      } else r = `Aceitamos: *${formas}* 😊 Fique à vontade para escolher a forma que for melhor para você.`;
      break;
    }
    case 'agradecimento': r = sorteia(['Imagina! Qualquer coisa é só chamar 😊', 'Por nada! Estamos à disposição 🐺', 'Eu que agradeço! Precisando, é só me chamar.']); break;
    case 'humano': r = sorteia(['Claro! Já avisei o técnico, ele te responde por aqui assim que puder 👍', 'Pode deixar, já chamei o técnico pra falar com você 😉']); humano = true; break;
    default: r = MENU;
  }
  return { intencao, confianca, resposta: r, humano };
}
