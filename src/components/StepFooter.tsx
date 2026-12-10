import { Link } from 'react-router-dom';
import { formatarCentavos } from '../data/pedido.ts';
import type { Etapa } from '../data/etapas.ts';

type Props = {
  etapa: Etapa;
  anterior: Etapa | null;
  onAvancar: () => void;
  desabilitado?: boolean;
  subtotalCentavos?: number;
};

export function StepFooter({
  etapa,
  anterior,
  onAvancar,
  desabilitado = false,
  subtotalCentavos = 0,
}: Props) {
  return (
    <div className="step-footer">
      {anterior ? (
        <Link className="step-footer__voltar" to={`/pedido/novo/${anterior.slug}`}>
          <span className="seta seta--esquerda" aria-hidden="true" />
          Voltar
        </Link>
      ) : (
        <span />
      )}

      <div className="step-footer__acoes">
        <span className="step-footer__subtotal">
          <small>Subtotal a pagar</small>
          <strong>{formatarCentavos(subtotalCentavos)}</strong>
        </span>
        <button type="button" className="botao" onClick={onAvancar} disabled={desabilitado}>
          {etapa.rotuloAcao}
          <span className="seta" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
