import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiJson } from '../../services/api.ts';
import { urlDaImagemCatalogo } from '../../services/catalogo.ts';

type StatusDashboard =
  'em_analise' | 'esperando_1_pag' | 'em_producao' | 'esperando_2_pag' | 'enviado' | 'concluido';

type ItemEstoqueBaixo = {
  id: string;
  tipo: 'tecido' | 'adereco';
  nome: string;
  foto_url: string | null;
  quantidade_disponivel: number;
  unidade_medida: 'metros' | 'unidades';
};

type ProximaEntrega = {
  id: string;
  numero_pedido: number;
  nome_cliente: string;
  modalidade_frete: string;
  data_despacho: string;
  data_entrega: string;
};

type ResumoDashboard = {
  pedidosPorStatus: Record<StatusDashboard, number>;
  estoqueBaixo: ItemEstoqueBaixo[];
  proximasEntregas: ProximaEntrega[];
};

const STATUS = [
  { valor: 'em_analise', rotulo: 'EM ANÁLISE' },
  { valor: 'esperando_1_pag', rotulo: 'ESP. 1º PAG.' },
  { valor: 'em_producao', rotulo: 'PRODUÇÃO' },
  { valor: 'esperando_2_pag', rotulo: 'ESP. 2º PAG.' },
  { valor: 'enviado', rotulo: 'ENVIADOS' },
  { valor: 'concluido', rotulo: 'CONCLUÍDOS' },
] as const satisfies ReadonlyArray<{ valor: StatusDashboard; rotulo: string }>;

function formatarData(data: string): string {
  const [ano, mes, dia] = data.slice(0, 10).split('-').map(Number);
  if (!ano || !mes || !dia) return '—';
  return new Intl.DateTimeFormat('pt-BR').format(new Date(ano, mes - 1, dia));
}

function formatarQuantidade(item: ItemEstoqueBaixo): string {
  const quantidade = new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: item.unidade_medida === 'metros' ? 2 : 0,
  }).format(item.quantidade_disponivel);
  const unidade = item.unidade_medida === 'metros' ? 'metros' : 'unidades';
  return `Restam: ${quantidade} ${unidade}`;
}

function modalidadeFrete(modalidade: string): string {
  return modalidade === 'sedex' ? 'Sedex Expresso' : 'Entrega Padrão';
}

export function Dashboard() {
  const [resumo, setResumo] = useState<ResumoDashboard | null>(null);
  const [erro, setErro] = useState<{ chave: number; mensagem: string } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const erroAtual = erro?.chave === tentativa ? erro.mensagem : '';

  useEffect(() => {
    let ativo = true;
    void apiJson<ResumoDashboard>('/api/gestao/dashboard')
      .then((resposta) => {
        if (ativo) setResumo(resposta);
      })
      .catch((e: unknown) => {
        if (ativo) {
          setErro({
            chave: tentativa,
            mensagem: e instanceof Error ? e.message : 'Não foi possível carregar o dashboard.',
          });
        }
      });
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  return (
    <main className="app-main gestao-dashboard" aria-busy={!resumo && !erroAtual}>
      {erroAtual ? (
        <div className="alerta alerta--erro gestao-dashboard__estado" role="alert">
          <p>{erroAtual}</p>
          <button
            type="button"
            className="botao botao--secundario botao--pequeno"
            onClick={() => setTentativa((atual) => atual + 1)}
          >
            Tentar novamente
          </button>
        </div>
      ) : !resumo ? (
        <p className="gestao-dashboard__estado" role="status">
          Carregando dashboard…
        </p>
      ) : (
        <>
          <section className="gestao-dashboard__status" aria-labelledby="dashboard-status-titulo">
            <h1 id="dashboard-status-titulo">STATUS GERAL</h1>
            <div className="gestao-dashboard__status-grade">
              {STATUS.map(({ valor, rotulo }) => (
                <Link
                  className="gestao-dashboard__status-card"
                  key={valor}
                  data-status={valor.replaceAll('_', '-')}
                  to={`/gestao/pedidos?status=${valor}`}
                  aria-label={`${rotulo}, ${resumo.pedidosPorStatus[valor]} pedidos`}
                >
                  <span>{rotulo}</span>
                  <strong>{resumo.pedidosPorStatus[valor]}</strong>
                </Link>
              ))}
            </div>
          </section>

          <section className="gestao-dashboard__bloco" aria-labelledby="dashboard-estoque-titulo">
            <h2 className="gestao-dashboard__bloco-titulo" id="dashboard-estoque-titulo">
              FIM DE ESTOQUE
            </h2>
            <div className="gestao-dashboard__card cartao">
              {resumo.estoqueBaixo.length ? (
                <ul className="gestao-dashboard__estoque-lista">
                  {resumo.estoqueBaixo.map((item) => (
                    <li className="gestao-dashboard__estoque-item" key={`${item.tipo}-${item.id}`}>
                      {item.foto_url ? (
                        <img src={urlDaImagemCatalogo(item.foto_url)} alt="" loading="lazy" />
                      ) : (
                        <span className="gestao-dashboard__estoque-sem-foto" aria-hidden="true" />
                      )}
                      <span className="gestao-dashboard__estoque-dados">
                        <strong>{item.nome}</strong>
                        <small>{formatarQuantidade(item)}</small>
                      </span>
                      <Link
                        className="gestao-dashboard__repor"
                        to={`/gestao/estoque/${item.tipo === 'tecido' ? 'tecidos' : 'aderecos'}`}
                        aria-label={`Repor estoque: ${item.nome}`}
                      >
                        Repor
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="gestao-dashboard__vazio">Nenhum item com estoque baixo.</p>
              )}
              <Link className="gestao-dashboard__ver-mais" to="/gestao/estoque/tecidos">
                Ver Estoque &gt;
              </Link>
            </div>
          </section>

          <section
            className="gestao-dashboard__bloco gestao-dashboard__despachos"
            aria-labelledby="dashboard-despachos-titulo"
          >
            <h2 className="gestao-dashboard__bloco-titulo" id="dashboard-despachos-titulo">
              DESPACHOS FUTUROS
            </h2>
            <div className="gestao-dashboard__card cartao">
              {resumo.proximasEntregas.length ? (
                <ul
                  className="gestao-dashboard__despachos-lista"
                  aria-label="Pedidos para despacho nesta semana"
                >
                  {resumo.proximasEntregas.map((pedido) => (
                    <li key={pedido.id}>
                      <Link
                        className="gestao-dashboard__despacho"
                        to={`/gestao/pedidos/${encodeURIComponent(pedido.id)}`}
                      >
                        <span className="gestao-dashboard__despacho-cabecalho">
                          <strong>Despacho: {formatarData(pedido.data_despacho)}</strong>
                          <span>Entrega: {formatarData(pedido.data_entrega)} &gt;</span>
                        </span>
                        <small>
                          Pedido #{pedido.numero_pedido} • {pedido.nome_cliente} •{' '}
                          {modalidadeFrete(pedido.modalidade_frete)}
                        </small>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="gestao-dashboard__vazio">
                  Nenhum despacho previsto para esta semana.
                </p>
              )}
              <Link className="gestao-dashboard__ver-mais" to="/gestao/agenda">
                Ver Agenda &gt;
              </Link>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
