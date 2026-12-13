import { useEffect, useState } from 'react';
import { FotoReferenciaPedido } from './FotoReferenciaPedido.tsx';
import { formatarMoeda } from '../data/pedido.ts';
import {
  ehStatusComProblema,
  formatarDataEntrega,
  formatarDataPedido,
} from '../data/statusPedido.ts';
import { type ModeloCatalogo, type TecidoCatalogo } from '../services/catalogo.ts';
import { buscarPedido, type PedidoDetalhe, type PedidoResumo } from '../services/pedidos.ts';
import { PedidoPreview } from './PedidoPreview.tsx';
import { StatusPedido } from './StatusPedido.tsx';

type Props = {
  pedido: PedidoResumo;
  modelos: ModeloCatalogo[];
  tecidos: TecidoCatalogo[];
  onVerDetalhes: () => void;
};

/** Data de despacho = entrega prevista menos o prazo do frete. */
function calcularDespacho(entrega: string, prazoDias: number | undefined): string | null {
  if (!entrega || !prazoDias) return null;
  const base = /^\d{4}-\d{2}-\d{2}$/.test(entrega) ? `${entrega}T12:00:00` : entrega;
  const data = new Date(base);
  if (Number.isNaN(data.getTime())) return null;
  data.setDate(data.getDate() - prazoDias);
  return data.toISOString();
}

export function PedidoCard({ pedido, modelos, tecidos, onVerDetalhes }: Props) {
  const [detalhe, setDetalhe] = useState<PedidoDetalhe | null>(null);

  useEffect(() => {
    let ativo = true;
    buscarPedido(pedido.id)
      .then((resposta) => {
        if (ativo) setDetalhe(resposta);
      })
      // O cartão continua útil sem a prévia; o modal mostra o erro se precisar.
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, [pedido.id]);

  const conjunto = detalhe?.conjuntos[0];
  const modeloCima = conjunto
    ? (modelos.find((m) => m.id === conjunto.cima.id_modelo) ?? null)
    : null;
  const modeloBaixo = conjunto
    ? (modelos.find((m) => m.id === conjunto.baixo.id_modelo) ?? null)
    : null;
  const tecido = conjunto ? (tecidos.find((t) => t.id === conjunto.id_tecido) ?? null) : null;
  const despacho = calcularDespacho(pedido.data_entrega_prevista, detalhe?.prazo_frete_dias);
  const totalConjuntos = detalhe?.conjuntos.length ?? 0;
  const motivo = pedido.motivo_recusa_cancelamento?.trim();
  const valorPedido =
    pedido.preco_final ??
    (detalhe
      ? detalhe.conjuntos.reduce((total, item) => total + Number(item.preco), 0) +
        Number(detalhe.preco_frete)
      : null);

  return (
    <article
      className="pedido-card pedido-card--clicavel"
      onClick={(evento) => {
        if ((evento.target as HTMLElement).closest('button, a, input, select, textarea')) return;
        onVerDetalhes();
      }}
    >
      <header className="pedido-card__topo">
        <h2 className="pedido-card__numero">Pedido {pedido.num_pedido}</h2>
        <StatusPedido status={pedido.status} />
      </header>

      <div className="pedido-card__resumo">
        <div className="pedido-card__previa">
          {modeloCima || modeloBaixo ? (
            <PedidoPreview modeloCima={modeloCima} modeloBaixo={modeloBaixo} tecido={tecido} />
          ) : (
            <span className="pedido-card__previa-vazia" aria-hidden="true" />
          )}
          {totalConjuntos > 1 && <span className="pedido-card__mais">+{totalConjuntos - 1}</span>}
        </div>

        <dl className="pedido-card__dados">
          {despacho && (
            <div>
              <dt>Despacho em:</dt>
              <dd>{formatarDataEntrega(despacho)}</dd>
            </div>
          )}
          <div>
            <dt>Entrega em:</dt>
            <dd>{formatarDataEntrega(pedido.data_entrega_prevista)}</dd>
          </div>
          <div className="pedido-card__valor">
            <dt className="sr-only">Valor</dt>
            <dd>{valorPedido === null ? '—' : formatarMoeda(valorPedido)}</dd>
          </div>
        </dl>
      </div>

      {conjunto?.foto_cliente && (
        <FotoReferenciaPedido
          idPedido={pedido.id}
          idConjunto={conjunto.id}
          className="pedido-card__foto"
          textoClassName="pedido-card__foto-texto"
          lightboxClassName="modal-pedido__overlay pedido-card__lightbox"
          fecharClassName="pedido-card__lightbox-fechar"
        />
      )}

      {ehStatusComProblema(pedido.status) && motivo && (
        <p className="alerta alerta--erro pedido-card__motivo">
          <strong>Motivo:</strong> {motivo}
        </p>
      )}

      <footer className="pedido-card__rodape">
        <span>Criado em: {formatarDataPedido(pedido.data_pedido)}</span>
        <button type="button" className="pedido-card__acao" onClick={onVerDetalhes}>
          Ver detalhes <span aria-hidden="true">&gt;</span>
        </button>
      </footer>
    </article>
  );
}
