import type { ConjuntoPedidoCompleto, ModalidadeFrete } from '../data/pedido.ts';
import { apiFetch, apiJson } from './api.ts';

export type CriarPedidoBody = {
  telefone: string;
  endereco: {
    cep: string;
    numero: string;
    complemento: string;
    rua?: string;
    bairro?: string;
  };
  modalidade_frete: ModalidadeFrete;
  data_entrega_prevista: string;
  conjuntos: Array<ConjuntoPedidoCompleto & { foto_cliente?: string | null }>;
};

export async function enviarFotoReferenciaPedido(arquivo: File): Promise<string> {
  const formulario = new FormData();
  formulario.append('foto', arquivo);
  const resposta = await apiJson<{ foto_cliente: string }>('/api/pedidos/fotos', {
    method: 'POST',
    body: formulario,
  });
  return resposta.foto_cliente;
}

export async function baixarFotoReferenciaPedido(idPedido: string, idConjunto: string): Promise<Blob> {
  const caminho = `/api/pedidos/${encodeURIComponent(idPedido)}/conjuntos/${encodeURIComponent(idConjunto)}/foto`;
  const resposta = await apiFetch(caminho);
  if (!resposta.ok) {
    throw new Error(`Não foi possível carregar a foto de referência (HTTP ${resposta.status}).`);
  }
  return resposta.blob();
}

export type PedidoCriado = {
  id: string;
  num_pedido: number;
  status: string;
  data_entrega_prevista: string;
  modalidade_frete: ModalidadeFrete;
  preco_frete: number;
  prazo_frete_dias: number;
  preco_final: number;
  conjuntos: Array<{ id: string; preco: number }>;
};

export function criarPedido(body: CriarPedidoBody): Promise<PedidoCriado> {
  return apiJson<PedidoCriado>('/api/pedidos', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export type PedidoGestaoResumo = {
  id: string;
  num_pedido: number;
  status: string;
  data_pedido: string;
  data_entrega_prevista: string;
  preco_estimado: number;
  preco_final: number | null;
  cliente: {
    id: string;
    nome: string;
    email: string | null;
    foto_url: string | null;
  };
};

/** Campos comuns à lista e ao detalhe devolvidos por `/api/pedidos`. */
export type PedidoResumo = {
  id: string;
  num_pedido: number;
  status: string;
  data_pedido: string;
  data_entrega_prevista: string;
  preco_final: number;
  preco_frete: number;
  modalidade_frete: string;
  valor_parcela_1: number;
  valor_parcela_2: number;
  motivo_recusa_cancelamento: string | null;
};

export type AderecoPedido = {
  id_adereco: string;
  nome: string;
  coordenada_x: number;
  coordenada_y: number;
};

export type PecaPedido = {
  id: string;
  id_modelo: string;
  modelo: string;
  parte: string;
  tamanho: string;
  aderecos: AderecoPedido[];
};

export type ConjuntoPedido = {
  id: string;
  id_tecido: string;
  tecido: string;
  preco: number;
  observacao: string;
  foto_cliente: string | null;
  cima: PecaPedido;
  baixo: PecaPedido;
};

export type HistoricoStatusPedido = {
  status: string;
  data_mudanca: string;
  motivo: string | null;
};

export type PedidoDetalhe = PedidoResumo & {
  endereco: {
    rua: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    estado: string;
    cep: string;
  };
  prazo_frete_dias: number;
  conjuntos: ConjuntoPedido[];
  historico: HistoricoStatusPedido[];
};

export type PaginaPedidosGestao = {
  dados: PedidoGestaoResumo[];
  pagina: number;
  limite: number;
  total: number;
  total_paginas: number;
};

export type PedidoGestaoDetalhe = PedidoGestaoResumo & {
  telefone: string;
  endereco: {
    rua: string;
    numero: string;
    complemento: string | null;
    bairro: string;
    cidade: string;
    estado: string;
    cep: string;
  };
  frete: {
    modalidade: string;
    preco: number;
    prazo_dias: number;
  };
  motivo_recusa_cancelamento: string | null;
  conjuntos: Array<{
    id: string;
    tecido: {
      id: string;
      nome: string;
      foto: string | null;
      largura_cm: number | null;
    };
    preco: number;
    observacao: string | null;
    foto_cliente: string | null;
    cima: PecaPedidoGestao;
    baixo: PecaPedidoGestao;
  }>;
  historico: Array<{
    status: string;
    data_mudanca: string;
    motivo: string | null;
  }>;
};

export type PecaPedidoGestao = {
  id: string;
  tamanho: string;
  modelo: {
    id: string;
    nome: string;
    parte: 'CIMA' | 'BAIXO';
    svg_url: string;
  };
  aderecos: Array<{
    id_adereco: string;
    nome: string;
    foto: string | null;
    coordenada_x: number;
    coordenada_y: number;
  }>;
};

export function listarPedidosGestao(
  status: string,
  pagina: number,
  limite = 10,
): Promise<PaginaPedidosGestao> {
  const parametros = new URLSearchParams({
    status,
    pagina: String(pagina),
    limite: String(limite),
    ordem: 'desc',
  });
  return apiJson<PaginaPedidosGestao>(`/api/gestao/pedidos?${parametros}`);
}

export function buscarPedidoGestao(id: string): Promise<PedidoGestaoDetalhe> {
  return apiJson<PedidoGestaoDetalhe>(`/api/gestao/pedidos/${encodeURIComponent(id)}`);
}

export type PedidoAcaoGestao = {
  id: string;
  status: string;
  preco_final: number | null;
  valor_parcela_1: number | null;
  valor_parcela_2: number | null;
  motivo_recusa_cancelamento: string | null;
};

export type PedidoCanceladoGestao = PedidoAcaoGestao & {
  mensagemWhatsApp: string;
};

export function aceitarPedidoGestao(id: string): Promise<PedidoAcaoGestao> {
  return apiJson<PedidoAcaoGestao>(`/api/gestao/pedidos/${encodeURIComponent(id)}/aceitar`, {
    method: 'PATCH',
  });
}

export function recusarPedidoGestao(id: string, motivo: string): Promise<PedidoAcaoGestao> {
  return apiJson<PedidoAcaoGestao>(`/api/gestao/pedidos/${encodeURIComponent(id)}/recusar`, {
    method: 'PATCH',
    body: JSON.stringify({ motivo }),
  });
}

export function avancarPedidoGestao(id: string): Promise<void> {
  return apiJson<void>(`/api/gestao/pedidos/${encodeURIComponent(id)}/avancar`, {
    method: 'POST',
  });
}

export function concluirPedidoGestao(id: string): Promise<PedidoAcaoGestao> {
  return apiJson<PedidoAcaoGestao>(`/api/gestao/pedidos/${encodeURIComponent(id)}/concluir`, {
    method: 'POST',
  });
}

export function cancelarPedidoGestao(id: string, motivo: string): Promise<PedidoCanceladoGestao> {
  return apiJson<PedidoCanceladoGestao>(`/api/gestao/pedidos/${encodeURIComponent(id)}/cancelar`, {
    method: 'POST',
    body: JSON.stringify({ motivo, confirmado: true }),
  });
}

/** A lista já vem ordenada no back; ordenar aqui também cobre mudanças no contrato. */
export async function listarPedidos(): Promise<PedidoResumo[]> {
  const pedidos = await apiJson<PedidoResumo[]>('/api/pedidos');
  return [...pedidos].sort((a, b) => Date.parse(b.data_pedido) - Date.parse(a.data_pedido));
}

export function buscarPedido(id: string): Promise<PedidoDetalhe> {
  return apiJson<PedidoDetalhe>(`/api/pedidos/${encodeURIComponent(id)}`);
}
