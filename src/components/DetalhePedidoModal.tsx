
import { useEffect, useRef, useState } from 'react';
import { coresDosAderecos, formatarMoeda } from '../data/pedido.ts';
import { formatarDataEntrega, formatarDataPedido, pedidoFoiAceito } from '../data/statusPedido.ts';
import { ErroApi } from '../services/api.ts';
import {
  carregarAderecos,
  type AderecoCatalogo,
  type ModeloCatalogo,
  type TecidoCatalogo,
} from '../services/catalogo.ts';
import { buscarPedido, type PedidoDetalhe } from '../services/pedidos.ts';
import { FotoReferenciaPedido } from './FotoReferenciaPedido.tsx';
import { StatusPedido } from './StatusPedido.tsx';
import { PedidoPreview } from './PedidoPreview.tsx';

type Props = {
  id: string;
  numPedido: number;
  modelos: ModeloCatalogo[];
  tecidos: TecidoCatalogo[];
  onFechar: () => void;
};

export function DetalhePedidoModal({ id, numPedido, modelos, tecidos, onFechar }: Props) {
  const [pedido, setPedido] = useState<PedidoDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aderecosCatalogo, setAderecosCatalogo] = useState<AderecoCatalogo[]>([]);
  const botaoFechar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let ativo = true;

    void (async () => {
      try {
        const detalhe = await buscarPedido(id);
        if (ativo) setPedido(detalhe);
      } catch (e) {
        if (!ativo) return;
        if (e instanceof ErroApi && (e.status === 403 || e.status === 404)) {
          setErro('Este pedido não está disponível para você.');
        } else {
          setErro(
            e instanceof Error ? e.message : 'Não foi possível carregar o detalhe do pedido.',
          );
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    })();

    return () => {
      ativo = false;
    };
  }, [id]);

  useEffect(() => {
    let ativo = true;
    void carregarAderecos()
      .then((lista) => {
        if (ativo) setAderecosCatalogo(lista);
      })
      .catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    const anterior = document.activeElement;
    botaoFechar.current?.focus();

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') onFechar();
    }

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', aoTeclar);

    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = overflowAnterior;
      if (anterior instanceof HTMLElement) anterior.focus();
    };
  }, [onFechar]);

  return (
    <div className="modal-pedido__overlay">
      <button
        type="button"
        className="modal-pedido__fundo"
        aria-label="Fechar detalhes do pedido"
        onClick={onFechar}
      />
      <section
        className="modal-pedido"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detalhe-pedido-titulo"
      >
        <header className="modal-pedido__topo">
          <div className="modal-pedido__cabecalho">
            <h2 id="detalhe-pedido-titulo">
              Pedido {numPedido || '—'}{' '}
              <span>• Realizado em {formatarDataPedido(pedido?.data_pedido ?? '')}</span>
            </h2>
          </div>
          <button
            type="button"
            className="modal-pedido__fechar"
            ref={botaoFechar}
            onClick={onFechar}
            aria-label="Fechar detalhes do pedido"
          >
            ×
          </button>
        </header>

        <div className="modal-pedido__corpo">
          {carregando && (
            <p className="meus-pedidos__estado" role="status">
              Carregando detalhes do pedido…
            </p>
          )}

          {erro && (
            <div className="alerta alerta--erro" role="alert">
              {erro}
            </div>
          )}

          {pedido && (
            <>
              <div className="modal-pedido__estado">
                <StatusPedido status={pedido.status} />
              </div>

              {ehTemMotivo(pedido) && (
                <p className="alerta alerta--erro detalhe-pedido__motivo">
                  <strong>Motivo:</strong> {pedido.motivo_recusa_cancelamento}
                </p>
              )}

              <section
                className="modal-pedido__secao modal-pedido__secao--resumo"
                aria-labelledby="detalhe-resumo"
              >
                <h3 id="detalhe-resumo" className="modal-pedido__secao-titulo">
                  Resumo
                </h3>
                <div className="detalhe-linha">
                  <span className="detalhe-linha__rotulo">Data do pedido</span>
                  <span className="detalhe-linha__valor">
                    {formatarDataPedido(pedido.data_pedido)}
                  </span>
                </div>
                <div className="detalhe-linha">
                  <span className="detalhe-linha__rotulo">Entrega prevista</span>
                  <span className="detalhe-linha__valor">
                    {formatarDataEntrega(pedido.data_entrega_prevista)}
                  </span>
                </div>
                <div className="detalhe-linha">
                  <span className="detalhe-linha__rotulo">Frete</span>
                  <span className="detalhe-linha__valor">
                    {rotuloModalidade(pedido.modalidade_frete)} ·{' '}
                    {formatarMoeda(pedido.preco_frete)}
                  </span>
                </div>
                <div className="detalhe-linha">
                  <span className="detalhe-linha__rotulo">Prazo</span>
                  <span className="detalhe-linha__valor">
                    {pedido.prazo_frete_dias ? `${pedido.prazo_frete_dias} dia(s)` : '—'}
                  </span>
                </div>
              </section>

              {pedidoFoiAceito(pedido.status) && (
                <section className="modal-pedido__secao" aria-labelledby="detalhe-valores">
                  <h3 id="detalhe-valores" className="modal-pedido__secao-titulo">
                    Valores
                  </h3>
                  <div className="detalhe-linha detalhe-linha--total">
                    <span className="detalhe-linha__rotulo">Valor final</span>
                    <span className="detalhe-linha__valor">
                      {pedido.preco_final === null ? '—' : formatarMoeda(pedido.preco_final)}
                    </span>
                  </div>
                  <div className="detalhe-linha">
                    <span className="detalhe-linha__rotulo">1ª parcela</span>
                    <span className="detalhe-linha__valor">
                      {pedido.valor_parcela_1 === null
                        ? '—'
                        : formatarMoeda(pedido.valor_parcela_1)}
                    </span>
                  </div>
                  <div className="detalhe-linha">
                    <span className="detalhe-linha__rotulo">2ª parcela</span>
                    <span className="detalhe-linha__valor">
                      {pedido.valor_parcela_2 === null
                        ? '—'
                        : formatarMoeda(pedido.valor_parcela_2)}
                    </span>
                  </div>
                </section>
              )}

              <section className="modal-pedido__secao" aria-labelledby="detalhe-endereco">
                <h3 id="detalhe-endereco" className="modal-pedido__secao-titulo">
                  Endereço de entrega
                </h3>
                <p className="detalhe-pedido__endereco">
                  {[pedido.endereco.rua, pedido.endereco.numero, pedido.endereco.complemento]
                    .filter(Boolean)
                    .join(', ')}
                  <br />
                  {[pedido.endereco.bairro, pedido.endereco.cidade, pedido.endereco.estado]
                    .filter(Boolean)
                    .join(' · ')}
                  <br />
                  CEP {pedido.endereco.cep || '—'}
                </p>
              </section>

              <section className="modal-pedido__secao" aria-labelledby="detalhe-conjuntos">
                <h3 id="detalhe-conjuntos" className="modal-pedido__secao-titulo">
                  Conjuntos ({pedido.conjuntos.length})
                </h3>
                {pedido.conjuntos.length === 0 ? (
                  <p className="texto-suave">Nenhum conjunto cadastrado neste pedido.</p>
                ) : (
                  <ol className="detalhe-pedido__conjuntos">
                    {pedido.conjuntos.map((conjunto, indice) => {
                      const foto = conjunto.foto_cliente?.trim();
                      const modeloCima =
                        modelos.find(
                          (modelo) =>
                            modelo.id === conjunto.cima.id_modelo && modelo.parte === 'CIMA',
                        ) ?? null;
                      const modeloBaixo =
                        modelos.find(
                          (modelo) =>
                            modelo.id === conjunto.baixo.id_modelo && modelo.parte === 'BAIXO',
                        ) ?? null;
                      const tecido = tecidos.find((item) => item.id === conjunto.id_tecido) ?? null;
                      const pontos = [
                        ...conjunto.cima.aderecos.map((ponto, pontoIndice) => ({
                          ...ponto,
                          peca: 'CIMA' as const,
                          chave: `cima-${pontoIndice}`,
                        })),
                        ...conjunto.baixo.aderecos.map((ponto, pontoIndice) => ({
                          ...ponto,
                          peca: 'BAIXO' as const,
                          chave: `baixo-${pontoIndice}`,
                        })),
                      ]
                        .map((ponto) => {
                          const adereco = aderecosCatalogo.find(
                            (item) => item.id === ponto.id_adereco,
                          );
                          const indiceCor = aderecosCatalogo.findIndex(
                            (item) => item.id === ponto.id_adereco,
                          );
                          return adereco
                            ? {
                                id: ponto.chave,
                                adereco,
                                cor: coresDosAderecos[
                                  (indiceCor < 0 ? 0 : indiceCor) % coresDosAderecos.length
                                ],
                                peca: ponto.peca,
                                x: ponto.coordenada_x,
                                y: ponto.coordenada_y,
                              }
                            : null;
                        })
                        .filter((ponto) => ponto !== null);
                      const aderecosDoConjunto = [
                        ...conjunto.cima.aderecos,
                        ...conjunto.baixo.aderecos,
                      ].reduce<{ id: string; nome: string; quantidade: number }[]>(
                        (lista, aplicado) => {
                          const existente = lista.find((item) => item.id === aplicado.id_adereco);
                          if (existente) existente.quantidade += 1;
                          else {
                            const adereco = aderecosCatalogo.find(
                              (item) => item.id === aplicado.id_adereco,
                            );
                            lista.push({
                              id: aplicado.id_adereco,
                              nome: adereco?.nome ?? 'Adereço indisponível',
                              quantidade: 1,
                            });
                          }
                          return lista;
                        },
                        [],
                      );
                      const totalPontos =
                        conjunto.cima.aderecos.length + conjunto.baixo.aderecos.length;
                      return (
                        <li className="cartao detalhe-pedido__conjunto" key={conjunto.id}>
                          <div className="detalhe-pedido__conjunto-topo">
                            <h4>
                              Conjunto {indice + 1}:{' '}
                              {conjunto.cima.modelo || 'Modelo não informado'} +{' '}
                              {conjunto.baixo.modelo || 'Modelo não informado'}
                            </h4>
                            <strong>{formatarMoeda(conjunto.preco)}</strong>
                          </div>
                          <div className="detalhe-pedido__modelo">
                            <PedidoPreview
                              modeloCima={modeloCima}
                              modeloBaixo={modeloBaixo}
                              tecido={tecido}
                              pontos={pontos}
                              compacto
                            />
                          </div>
                          {foto ? (
                            <FotoReferenciaPedido
                              idPedido={pedido.id}
                              idConjunto={conjunto.id}
                              className="gestao-conjunto__foto"
                              lightboxClassName="gestao-conjunto__foto-lightbox"
                            />
                          ) : (
                            <div className="detalhe-pedido__foto-vazia">
                              <span>Foto de referência</span>
                              <p>
                                {foto
                                  ? `Arquivo: ${foto}`
                                  : 'Nenhuma foto de referência registrada.'}
                              </p>
                            </div>
                          )}
                          <div className="detalhe-pedido__informacoes-conjunto">
                            <div className="detalhe-especificacoes__linha">
                              <p>
                                <strong>Malha:</strong>
                                <span>{conjunto.tecido || '—'}</span>
                              </p>
                              <p>
                                <strong>Tamanhos:</strong>
                                <span>
                                  Topo {conjunto.cima.tamanho || '—'} | Calcinha{' '}
                                  {conjunto.baixo.tamanho || '—'}
                                </span>
                              </p>
                            </div>
                            <p>
                              <strong>Observações de tamanho:</strong>
                              <span>
                                {conjunto.observacao?.trim() || 'Nenhuma observação registrada.'}
                              </span>
                            </p>
                          </div>
                          <div className="detalhe-pedido__aderecos-aplicados">
                            <p>
                              <strong>Adereços aplicados ({totalPontos} pontos):</strong>
                            </p>
                            {aderecosDoConjunto.length ? (
                              <ul>
                                {aderecosDoConjunto.map((adereco) => (
                                  <li key={adereco.id}>
                                    <span
                                      className="detalhe-adereco-cor"
                                      style={{
                                        backgroundColor:
                                          coresDosAderecos[
                                            Math.max(
                                              0,
                                              aderecosCatalogo.findIndex(
                                                (item) => item.id === adereco.id,
                                              ),
                                            ) % coresDosAderecos.length
                                          ],
                                      }}
                                      aria-hidden="true"
                                    />
                                    {adereco.nome} ({adereco.quantidade})
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p>Nenhum adereço aplicado.</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              <footer className="modal-pedido__subtotal" aria-label="Subtotal dos conjuntos">
                <span>Subtotal</span>
                <strong>
                  {formatarMoeda(
                    pedido.conjuntos.reduce(
                      (subtotal, conjunto) => subtotal + Number(conjunto.preco),
                      0,
                    ),
                  )}
                </strong>
              </footer>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function ehTemMotivo(pedido: PedidoDetalhe): boolean {
  return Boolean(pedido.motivo_recusa_cancelamento?.trim());
}

function rotuloModalidade(modalidade: string): string {
  if (modalidade === 'sedex') return 'SEDEX';
  if (modalidade === 'padrao') return 'Padrão';
  return modalidade || '—';
}
