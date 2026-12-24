// K1 — VENDEDOR DE APARELHOS da IA própria (sem IA de fora).
// Atende como um vendedor experiente e honesto: entende o que o cliente precisa, mostra o aparelho certo,
// fala do valor (garantia, estado, bateria), contorna objeção sem pressão e fecha separando o aparelho.
// Nunca inventa estoque, desconto ou urgência: só fala do que está cadastrado no app.
import { normalizar, sorteia, localizacaoLoja, saudacaoHora } from './core.js';
import { textoPix } from './pix.js';
// defeito = é conserto, não compra
const DEFEITO = /\b(quebr|trinc|rachad|nao liga|nao carrega|molhou|caiu|tela|display|bateria|descarrega|travando|lento|conserto|consertar|arrumar|reparo|manutencao|defeito|estragou|parou|troca (de |da |do |o |a )?(bateria|tela|vidro|conector|camera|alto falante|botao)|conector|esquent|oxid)/;
// acessórios (capinha, película...): não estão no estoque de aparelhos, então o técnico responde
const ACESSORIO = /\b(capinha|capa|capas|pelicula|peliculas|fone|fones|cabo|cabos|carregador|carregadores|suporte|acessorio|acessorios|smartwatch|relogio)\b/;
const extrairDefeitoSimples = (t) => DEFEITO.test(normalizar(t));

const reais = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nomeAp = (a) => [a.marca && !normalizar(a.modelo).includes(normalizar(a.marca)) ? a.marca : null, a.modelo, a.memoria, a.cor].filter(Boolean).join(' ');

const QUER_COMPRAR = /\b(a venda|vende|vendem|vendendo|comprar|compro|comprando|seminovo|seminova|usado|usada|lacrado|novinho|celular novo|aparelho novo|trocar de celular|quais celulares|que celulares|quais aparelhos|que aparelhos|celulares (voces |vcs )?tem|aparelhos (voces |vcs )?tem|tem celular|tem aparelho|tem iphone|tem samsung|tem galaxy|tem motorola|tem moto|tem xiaomi|tem redmi|tem poco|quero um (celular|iphone|aparelho|samsung|galaxy|moto|xiaomi|redmi))\b/;
const FECHAR = /^(quero|quero sim|quero esse|quero ele|vou querer|vou levar|levo|fechado|fechou|fecha|bora|separa|pode separar|separa pra mim|separa ai|sim|pode ser|gostei|esse mesmo|esse ai|fechar|vou ficar com ele|reserva|pode reservar)\b/;
const CARO = /\b(caro|cara|desconto|abaixa|abaixar|baixa|menor preco|melhor preco|faz por|faz menos|ultimo preco|chorar|negociar|da pra melhorar|consegue melhorar|ta salgado|puxado)\b/;
const PENSAR = /\b(vou pensar|vou ver|depois eu|mais tarde|outra hora|ainda nao sei|deixa eu ver|vou pesquisar|to so olhando|so olhando|so pesquisando)\b/;
const NAO = /^(nao|nao quero|deixa|deixa pra la|nao obrigado|agora nao|desisto)\b/;
const PAGAR = /\b(parcela|parcelado|parcelar|cartao|credito|debito|pix|dinheiro|pagamento|pagar|forma de pagamento|aceita)\b/;
const FOTO = /\b(foto|fotos|imagem|video|ver ele|ver o aparelho|mostra)\b/;
const GARANTIA = /\b(garantia|defeito depois|se der problema|nota fiscal)\b/;
const USO = { jogo: /\b(jogo|jogar|games?|free fire|pubg|cod)\b/, foto: /\b(foto|camera|filmar|video|instagram|tiktok)\b/, simples: /\b(simples|basico|so whatsapp|so pra whatsapp|minha mae|meu pai|minha avo|meu avo|idoso|crianca|filho|filha|barato|baratinho|economico)\b/, trabalho: /\b(trabalho|trabalhar|empresa|banco|ifood|uber|entregas?)\b/ };

// lê um valor de orçamento ("até 1500", "uns 2 mil", "R$ 1.200")
export function lerOrcamento(n) {
  let m = n.match(/(\d+(?:[.,]\d+)?)\s*mil\b/);
  if (m) return Number(m[1].replace(',', '.')) * 1000;
  m = n.match(/\b(?:ate|uns|umas|tenho|uns|no maximo|maximo|investir|gastar|r)?\s*\$?\s*(\d{1,3}(?:\.\d{3})+|\d{3,5})(?:,\d{2})?\b/);
  if (m) { const v = Number(m[1].replace(/\./g, '')); if (v >= 150 && v <= 30000) return v; }
  return null;
}

// acha aparelhos do estoque que combinam com o texto ("iphone 11", "galaxy a54", "redmi")
export function acharAparelhos(texto, aparelhos) {
  const n = normalizar(texto);
  const pal = n.split(' ').filter((w) => (w.length >= 2 || /^\d$/.test(w)) && !['tem', 'voces', 'vcs', 'quero', 'um', 'uma', 'o', 'a', 'de', 'do', 'da', 'pra', 'para', 'quanto', 'ta', 'esta', 'custa', 'valor', 'preco', 'celular', 'aparelho', 'venda', 'vende', 'comprar'].includes(w));
  if (!pal.length) return [];
  const pont = aparelhos.map((a) => {
    const alvo = normalizar(`${a.marca || ''} ${a.modelo} ${a.memoria || ''} ${a.cor || ''}`);
    const ps = alvo.split(' ');
    let s = 0, numErrado = false;
    for (const w of pal) {
      if (ps.includes(w)) s += /\d/.test(w) ? 3 : 2;
      else if (/^\d+$/.test(w) && !/gb|tb/.test(w) && ps.some((x) => /^\d+$/.test(x))) numErrado = true;
    }
    return { a, s: numErrado ? 0 : s };
  }).filter((x) => x.s >= 2).sort((x, y) => y.s - x.s);
  if (!pont.length) return [];
  const melhor = pont[0].s;
  return pont.filter((x) => x.s === melhor).map((x) => x.a);
}

function ficha(a, curta = false) {
  const linhas = [`📱 *${nomeAp(a)}* — ${a.estado}`, `💰 *${reais(a.preco)}*`];
  const extra = [a.bateria != null ? `🔋 bateria ${a.bateria}%` : null, a.garantia ? `🛡️ garantia de ${a.garantia}` : null].filter(Boolean).join(' · ');
  if (extra) linhas.push(extra);
  if (!curta && a.observacao) linhas.push(`✨ ${a.observacao}`);
  if (a.quantidade === 1) linhas.push('Tenho *1 unidade* dele aqui na loja.');
  return linhas.join('\n');
}
function vitrine(lista, max = 4) {
  return lista.slice(0, max).map((a, i) => `${i + 1}️⃣ ${nomeAp(a)} (${a.estado}) — *${reais(a.preco)}*`).join('\n');
}
function recomendar(uso, lista) {
  const ord = [...lista].sort((x, y) => x.preco - y.preco);
  if (uso === 'simples') return ord.slice(0, 2);
  if (uso === 'jogo' || uso === 'foto') return ord.slice(-2).reverse();
  return ord.slice(Math.max(0, Math.floor(ord.length / 2) - 1), Math.floor(ord.length / 2) + 1);
}

/**
 * Retorna null se a mensagem não é de compra (aí o roteiro de conserto segue normal).
 * Senão: { resposta, atendimento, humano, interesse }
 */
export function vender({ texto, atendimento, aparelhos, loja, cls }) {
  const n = normalizar(texto);
  const estoque = (aparelhos || []).filter((a) => a.ativo !== false && a.quantidade > 0);
  const emVenda = atendimento && String(atendimento.etapa || '').startsWith('venda');
  const achados = acharAparelhos(texto, estoque);
  const temDefeito = !!extrairDefeitoSimples(texto);

  // cliente quer VENDER o aparelho dele para a loja: quem avalia é o técnico
  if (!emVenda && !temDefeito && /\b(vender (o |um |meu |minha |o meu )?(celular|aparelho|iphone|samsung|galaxy|moto|xiaomi|redmi)|quero vender|queria vender|gostaria de vender|voces compram|vcs compram|compram (celular|aparelho|usado)|compra (celular|aparelho) usado|pegam (celular|aparelho) usado|aceita (meu |o meu )?(celular|aparelho) (na troca|como parte)|dar (meu |o meu )?(celular|aparelho) (na troca|de entrada))\b/.test(n)) {
    return { resposta: `${saudacaoHora()}! Aqui é a ${(loja && String(loja.atendente_nome || '').trim()) || 'Júlia'} 😊 Que bom que pensou na gente! A avaliação para compra ou troca de aparelho usado é feita pelo técnico, porque depende do modelo, do estado e da bateria. Já chamei ele: se puder, mande aqui o *modelo*, a *memória* e umas *fotos* do aparelho (frente, traseira e ligado), que ele te passa uma proposta 🙏`, atendimento: null, humano: true };
  }
  // acessório (capinha, película, fone...): não está no estoque de aparelhos, o técnico responde
  if (!emVenda && ACESSORIO.test(n) && !/\b(quebr|nao funciona|parou|estragou|defeito|nao carrega|trinc)/.test(n) && /\b(tem|vende|vendem|vcs|voces|quanto|preco|valor|compr|coloca|colocam|instala)/.test(n)) {
    return { resposta: `${saudacaoHora()}! Aqui é a ${(loja && String(loja.atendente_nome || '').trim()) || 'Júlia'} 😊 Sobre acessórios, vou confirmar agora com o técnico o que temos disponível e o valor, para te passar a informação certinha. Ele te responde aqui em instantes! 🙏`, atendimento: null, humano: true };
  }
  if (!emVenda) {
    const querComprar = (QUER_COMPRAR.test(n) || (cls?.intencao === 'comprar_aparelho' && cls.confianca >= 0.6)) && !temDefeito;
    const precoDeAparelho = !temDefeito && achados.length && (cls?.intencao === 'preco' || /\b(quanto|valor|preco)\b/.test(n));
    if (!querComprar && !precoDeAparelho) return null;
  }

  if (!emVenda && ACESSORIO.test(n) && !temDefeito && /\b(tem|vende|vendem|vcs|voces|quanto|preco|valor|compr)/.test(n)) {
    return { resposta: `${saudacaoHora()}! Aqui é a ${(loja && String(loja.atendente_nome || '').trim()) || 'Júlia'} 😊 Sobre acessórios, vou confirmar agora com o técnico o que temos disponível e o valor, para te passar a informação certinha. Ele te responde aqui em instantes! 🙏`, atendimento: null, humano: true };
  }
  const a = emVenda ? { ...atendimento, dados: { ...(atendimento.dados || {}) }, fora: [...(atendimento.fora || [])] }
    : { etapa: 'venda_inicio', status: 'em_andamento', dados: {}, fora: [] };
  const d = a.dados;
  const eu = (loja && String(loja.atendente_nome || '').trim()) || 'Júlia';
  const lojaNome = (loja && loja.nome) || 'K1 Assistência Técnica';
  const nome = d.nome ? `, ${d.nome}` : '';
  const escolhido = () => estoque.find((x) => x.id === d.aparelho_id);
  const pagamento = (loja && loja.formas_pagamento) || 'Pix, dinheiro e cartão';
  const r = (resposta, extra = {}) => ({ resposta, atendimento: a, humano: false, ...extra });

  if (!estoque.length) {
    a.status = 'humano';
    return r(`No momento estou sem aparelhos cadastrados para venda aqui no sistema 😕 Já chamei o técnico para te ajudar pessoalmente — ele te responde por aqui!`, { humano: true });
  }

  // etapa do nome: o cliente já decidiu, falta saber em nome de quem separar
  if (a.etapa === 'venda_nome') {
    const nm = texto.trim().replace(/^(meu nome e|meu nome é|me chamo|sou o|sou a|e o|é o|e a|é a)\s+/i, '').split(/[\s,.!]+/).slice(0, 2).join(' ');
    if (!nm || nm.length < 2 || /\d/.test(nm)) return r('Em nome de quem eu separo o aparelho? 😊');
    d.nome = nm.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
    return fechar(a, escolhido(), d, loja, eu, r);
  }

  if (NAO.test(n) && emVenda) {
    a.status = 'cancelado';
    return r(`Tudo bem${nome}, sem problema nenhum! 🙏 Fico à disposição. Quando quiser, é só me chamar aqui que eu te mostro as opções de novo.`);
  }
  if (PAGAR.test(n)) {
    const ap = escolhido();
    const pix = /\bpix\b/.test(n) && loja && loja.pix_chave;
    return r(`${pix ? 'Aceitamos Pix sim, com todo prazer! 😊 ' : ''}Aqui você pode pagar com: *${pagamento}*.${ap ? `\n\nO ${nomeAp(ap)} sai por *${reais(ap.preco)}*.` : ''}${pix ? '\nAssim que você fechar, eu já te mando o código Pix com o valor certinho.' : ''}\nQuer que eu já separe pra você?`);
  }
  if (GARANTIA.test(n) && escolhido()) return r(`O ${nomeAp(escolhido())} tem ${escolhido().garantia ? `*garantia de ${escolhido().garantia}*` : 'garantia da loja'} 🛡️ e é ${escolhido().estado.toLowerCase()}. Qualquer coisa, você tem a gente aqui pra te atender. Posso separar ele pra você?`);
  if (FOTO.test(n) && !achados.length) {
    a.status = 'humano';
    return r(`Claro! Já pedi pro técnico te mandar as fotos${escolhido() ? ` do ${nomeAp(escolhido())}` : ''} aqui mesmo 📸 Enquanto isso, se quiser, eu já deixo ele separado pra você.`, { humano: true });
  }

  // objeção de preço: valor primeiro, sem prometer desconto que não existe
  if (CARO.test(n)) {
    const ap = escolhido() || achados[0];
    const vez = (d.objecoes || 0) + 1; d.objecoes = vez;
    if (vez >= 2) {
      a.status = 'humano';
      return r(`Entendo${nome}, e quero que você saia daqui satisfeito 🤝 Vou chamar o técnico agora pra ver a melhor condição que ele consegue pra você — ele te responde aqui em instantes.`, { humano: true });
    }
    const mais = estoque.filter((x) => !ap || (x.id !== ap.id && x.preco < ap.preco)).sort((x, y) => y.preco - x.preco)[0];
    return r(`Entendo você${nome}, todo mundo quer fazer um bom negócio 😉\n${ap ? `O ${nomeAp(ap)} é ${ap.estado.toLowerCase()}${ap.bateria != null ? `, bateria em ${ap.bateria}%` : ''}${ap.garantia ? ` e tem *garantia de ${ap.garantia}*` : ''} — você leva com a segurança de uma assistência técnica, não de um anúncio na internet.\n` : ''}Pagamento: ${pagamento}.${mais ? `\n\nSe quiser algo mais em conta, tenho também o *${nomeAp(mais)}* por *${reais(mais.preco)}*.` : ''}\n\nQuer que eu separe pra você?`);
  }

  // decidiu comprar
  if (FECHAR.test(n) && (escolhido() || achados.length === 1)) {
    if (!escolhido()) d.aparelho_id = achados[0].id;
    if (!d.nome) { a.etapa = 'venda_nome'; return r(`Ótima escolha! 👏 O ${nomeAp(escolhido())} é um aparelho que vale cada centavo.\nEm nome de quem eu separo?`); }
    return fechar(a, escolhido(), d, loja, eu, r);
  }
  // escolheu pelo número da vitrine ("o 2", "quero o 1")
  const numEsc = n.match(/^(?:o |quero o |esse |a opcao |opcao )?([1-4])$/);
  if (numEsc && d.vitrine && d.vitrine[+numEsc[1] - 1]) {
    d.aparelho_id = d.vitrine[+numEsc[1] - 1];
    a.etapa = 'venda_oferta';
    const ap = escolhido();
    if (ap) return r(`${ficha(ap)}\n\nÉ uma excelente escolha. Posso separar ele pra você? 😊`);
  }

  if (PENSAR.test(n)) {
    const ap = escolhido();
    return r(`Claro${nome}, fique à vontade pra pensar com calma 😊${ap && ap.quantidade === 1 ? `\nSó te aviso, com sinceridade: do ${nomeAp(ap)} eu tenho só essa unidade.` : ''}\nSe quiser, eu separo ele sem compromisso até amanhã — se mudar de ideia, é só me avisar. Quer?`);
  }

  // perguntou de um modelo específico
  if (achados.length) {
    a.etapa = 'venda_oferta';
    if (achados.length === 1) {
      d.aparelho_id = achados[0].id;
      return r(`${emVenda ? '' : `${saudacaoHora()}! Aqui é a ${eu}, da ${lojaNome} 😊 Tenho sim!\n\n`}${ficha(achados[0])}\n\nÉ um aparelho muito procurado. Quer que eu separe pra você retirar hoje ou amanhã?`);
    }
    d.vitrine = achados.slice(0, 4).map((x) => x.id);
    return r(`${emVenda ? '' : `${saudacaoHora()}! Aqui é a ${eu}, da ${lojaNome} 😊 `}Tenho estas opções:\n${vitrine(achados)}\n\nQual delas te interessa? É só mandar o número.`);
  }

  // pediu um modelo que não está no estoque: sinceridade primeiro, depois alternativas (mesma marca na frente)
  const pedido = n.match(/\b(iphone|galaxy|samsung|motorola|moto|redmi|xiaomi|poco|realme|lg|asus)\s*([a-z]?\d{1,3}[a-z]?(?:\s*(?:pro max|pro|plus|ultra|lite|fe|s))?)?/);
  if (pedido && pedido[2]) {
    const marca = pedido[1];
    const mesmo = estoque.filter((x) => normalizar(`${x.marca || ''} ${x.modelo}`).includes(marca === 'moto' ? 'mot' : marca === 'galaxy' ? 'galaxy' : marca));
    const outros = estoque.filter((x) => !mesmo.includes(x)).sort((x, y) => x.preco - y.preco);
    const lista = [...mesmo.sort((x, y) => y.preco - x.preco), ...outros].slice(0, 4);
    d.vitrine = lista.map((x) => x.id); a.etapa = 'venda_oferta';
    const pedidoTxt = `${pedido[1]} ${pedido[2]}`.replace(/\b\w/g, (c) => c.toUpperCase()).replace('Iphone', 'iPhone');
    return r(`${emVenda ? '' : `${saudacaoHora()}! Aqui é a ${eu}, da ${lojaNome} 😊 `}O *${pedidoTxt}* eu não tenho no momento, vou ser sincera com você 🙏\nMas olha o que tenho agora${mesmo.length ? ' (começando pelos da mesma marca)' : ''}:\n${vitrine(lista)}\n\nAlgum te interessa? Manda o número. Se preferir, eu anoto e o técnico te avisa quando chegar o ${pedidoTxt}.`);
  }

  // orçamento informado
  const orc = lerOrcamento(n);
  if (orc) {
    const cabe = estoque.filter((x) => x.preco <= orc * 1.05).sort((x, y) => y.preco - x.preco);
    d.orcamento = orc;
    if (!cabe.length) {
      const mais = [...estoque].sort((x, y) => x.preco - y.preco)[0];
      return r(`Com até ${reais(orc)} eu não tenho nenhum aparelho agora, vou ser sincera com você 🙏 O mais em conta que tenho é o *${nomeAp(mais)}* por *${reais(mais.preco)}*. Quer saber mais dele?`);
    }
    d.vitrine = cabe.slice(0, 4).map((x) => x.id); a.etapa = 'venda_oferta';
    return r(`Perfeito! Dentro de ${reais(orc)} eu tenho:\n${vitrine(cabe)}\n\nQual te chamou mais atenção? Manda o número que eu te passo os detalhes.`);
  }

  // como vai usar o aparelho
  const uso = Object.keys(USO).find((k) => USO[k].test(n));
  if (uso && emVenda) {
    const sug = recomendar(uso, estoque);
    d.vitrine = sug.map((x) => x.id); a.etapa = 'venda_oferta';
    const porque = { jogo: 'pra jogos, o ideal é mais memória e desempenho', foto: 'pra fotos e vídeos, vale investir numa câmera melhor', simples: 'pra um uso tranquilo, esses atendem super bem e cabem no bolso', trabalho: 'pra trabalho, o importante é bateria boa e ser confiável' }[uso];
    return r(`Entendi! ${porque[0].toUpperCase() + porque.slice(1)}. Pra você eu indico:\n${vitrine(sug, 2)}\n\nQual deles quer ver melhor? Manda o número.`);
  }

  // primeiro contato sem modelo: vitrine + perguntas de vendedor
  const ord = [...estoque].sort((x, y) => x.preco - y.preco);
  d.vitrine = ord.slice(0, 4).map((x) => x.id); a.etapa = 'venda_inicio';
  return r(`${emVenda ? '' : `${saudacaoHora()}! Aqui é a ${eu}, da ${lojaNome} 😊 `}Temos aparelhos à venda sim! Alguns que estão aqui agora:\n${vitrine(ord)}\n\nPra eu te indicar o melhor: você vai usar mais pra quê (fotos, jogos, trabalho, só WhatsApp)? E até quanto pensa em investir?`);
}

function fechar(a, ap, d, loja, eu, r) {
  if (!ap) { a.etapa = 'venda_inicio'; return r('Qual aparelho você quer que eu separe? Me fala o modelo 😊'); }
  const ate = new Date(); ate.setDate(ate.getDate() + 1); ate.setUTCHours(21, 0, 0, 0); // amanhã às 18h (Brasília)
  a.status = 'venda'; a.etapa = 'venda_separado';
  const end = loja && loja.endereco ? `\n\n${localizacaoLoja(loja)}` : '';
  const pix = textoPix(loja, ap.preco, `VENDA${String(ap.id || '').replace(/-/g, '').slice(0, 8)}`);
  return r(`Fechado, ${d.nome}! 🎉 Separei o *${nomeAp(ap)}* pra você até *amanhã às 18h*.\n💰 ${reais(ap.preco)} — pagamento: ${(loja && loja.formas_pagamento) || 'Pix, dinheiro e cartão'}.${end}\n\nO técnico já foi avisado e vai deixar tudo pronto. Qualquer dúvida, é só chamar aqui. Obrigada pela confiança! 🙏${pix ? `\n\nSe quiser já garantir pelo Pix:\n${pix}` : ''}`,
    { interesse: { nome: d.nome, aparelho_id: ap.id, aparelho_texto: `${nomeAp(ap)} — ${reais(ap.preco)}`, separado_ate: ate.toISOString() } });
}
