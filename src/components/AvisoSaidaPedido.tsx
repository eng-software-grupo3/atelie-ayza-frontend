import { useEffect, useRef } from 'react';

type Props = {
  onContinuar: () => void;
  onSair: () => void;
};

export function AvisoSaidaPedido({ onContinuar, onSair }: Props) {
  const botaoContinuar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const anterior = document.activeElement;
    botaoContinuar.current?.focus();

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') onContinuar();
    }

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', aoTeclar);

    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = overflowAnterior;
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, [onContinuar]);

  return (
    <div
      className="confirmacao-saida__overlay"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onContinuar();
      }}
    >
      <section
        aria-describedby="confirmacao-saida-texto"
        aria-labelledby="confirmacao-saida-titulo"
        aria-modal="true"
        className="confirmacao-saida"
        role="dialog"
      >
        <h2 id="confirmacao-saida-titulo">Sair do pedido em montagem?</h2>
        <p id="confirmacao-saida-texto">
          Se sair agora, os dados deste pedido serão perdidos e você precisará começar de novo.
        </p>
        <div className="confirmacao-saida__acoes">
          <button
            className="botao botao--secundario"
            ref={botaoContinuar}
            type="button"
            onClick={onContinuar}
          >
            Continuar pedido
          </button>
          <button className="botao botao--perigo" type="button" onClick={onSair}>
            Sair e descartar
          </button>
        </div>
      </section>
    </div>
  );
}
