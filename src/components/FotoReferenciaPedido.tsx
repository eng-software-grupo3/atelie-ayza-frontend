import { useEffect, useState } from 'react';
import { baixarFotoReferenciaPedido } from '../services/pedidos.ts';

type Props = {
  idPedido: string;
  idConjunto: string;
  className: string;
  lightboxClassName: string;
  fecharClassName?: string;
  textoClassName?: string;
};

export function FotoReferenciaPedido({
  idPedido,
  idConjunto,
  className,
  lightboxClassName,
  fecharClassName,
  textoClassName,
}: Props) {
  const chave = `${idPedido}:${idConjunto}`;
  const [fotoCarregada, setFotoCarregada] = useState<{ chave: string; url: string } | null>(null);
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    let ativo = true;
    let url: string | null = null;

    void baixarFotoReferenciaPedido(idPedido, idConjunto)
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (ativo) setFotoCarregada({ chave, url });
        else URL.revokeObjectURL(url);
      })
      .catch(() => {
        if (ativo) setFotoCarregada(null);
      });

    return () => {
      ativo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [chave, idConjunto, idPedido]);

  useEffect(() => {
    if (!aberta) return;
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setAberta(false);
    }
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberta]);

  const url = fotoCarregada?.chave === chave ? fotoCarregada.url : null;
  if (!url) return null;

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setAberta(true)}
        aria-label="Ampliar foto de referência enviada no pedido"
      >
        <img src={url} alt="" loading="lazy" />
        <span className={textoClassName}>
          <strong>Foto do Corpo (Medidas)</strong>
          <small>Clique na foto para ampliar</small>
        </span>
      </button>

      {aberta && (
        <div
          className={lightboxClassName}
          role="dialog"
          aria-modal="true"
          aria-label="Foto de referência ampliada"
          onClick={(evento) => evento.stopPropagation()}
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setAberta(false);
          }}
        >
          <img src={url} alt="Foto de referência enviada no pedido" />
          <button
            type="button"
            className={fecharClassName}
            onClick={() => setAberta(false)}
            aria-label="Fechar foto ampliada"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
