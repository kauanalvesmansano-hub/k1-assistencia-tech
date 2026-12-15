// Constantes e funções das Ordens de Serviço
import { C } from './theme';

export const STATUS = [
  { id: 'aguardando', nome: 'Aguardando', cor: C.amber },
  { id: 'aguardando_peca', nome: 'Aguardando peça', cor: '#ff8a3d' },
  { id: 'manutencao', nome: 'Em manutenção', cor: '#4db8ff' },
  { id: 'realizado', nome: 'Realizado', cor: C.green },
  { id: 'entregue', nome: 'Entregue', cor: C.mut },
];
export const st = (id) => STATUS.find((s) => s.id === id) || STATUS[0];
export const SERVICOS = ['Troca de Tela', 'Troca de Vidro', 'Troca de Bateria', 'Troca de Câmera', 'Conector de Carga', 'Atualização de Software', 'Reparo em Placa', 'Desbloqueio', 'Limpeza Profissional'];
export const PAGAMENTOS = ['Dinheiro', 'Pix', 'Cartão', 'Outro'];
export const num = (n) => String(n || 0).padStart(4, '0');
export const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const valorNum = (t) => { const n = parseFloat(String(t || '0').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
export const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
export const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
