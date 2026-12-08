import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { homeDoUsuario, lerSessao } from '../../services/auth.ts';
import './MobileAccess.css';

type RedeInfo = {
  urls?: unknown;
};

type CodigoGerado = {
  codigo: string;
  expiraEm: number;
};

/**
 * Página de apoio ao desenvolvimento (`/mobile`, só em `vite`): mostra os
 * endereços da rede local e transfere a sessão do PC para o celular por um
 * código de uso único, para conferir as telas autenticadas no aparelho.
 */
export function MobileAccess() {
  const { usuario, carregando } = useAuth();
  const [erroRede, setErroRede] = useState('');
  const [endereco, setEndereco] = useState('');
  const [enderecos, setEnderecos] = useState<string[]>([]);
  const [atualizandoRede, setAtualizandoRede] = useState(false);
  const [sessao] = useState(() => lerSessao());
  const [codigo, setCodigo] = useState<CodigoGerado | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const enderecoAtual = useRef('');
  const requisicaoRede = useRef(0);

  const atualizarRede = useCallback(async (): Promise<string[]> => {
    const idRequisicao = ++requisicaoRede.current;
    setAtualizandoRede(true);

    try {
      const resposta = await fetch('/__dev/network', { cache: 'no-store' });
      if (!resposta.ok)
        throw new Error('O servidor de desenvolvimento recusou a consulta da rede.');

      const dados = (await resposta.json()) as RedeInfo;
      const candidatos = Array.isArray(dados.urls) ? dados.urls : [];
      const urls = [
        ...new Set(
          candidatos.flatMap((candidato): string[] => {
            if (typeof candidato !== 'string') return [];

            try {
              const url = new URL(candidato);
              if (url.protocol !== 'http:' || url.username || url.password) return [];
              return [`${url.protocol}//${url.host}`];
            } catch {
              return [];
            }
          }),
        ),
      ];

      if (idRequisicao === requisicaoRede.current) {
        setEnderecos(urls);
        setErroRede('');

        let enderecoPreferido = enderecoAtual.current;
        if (!urls.includes(enderecoPreferido)) {
          enderecoPreferido = urls[0] ?? '';
        }

        enderecoAtual.current = enderecoPreferido;
        setEndereco(enderecoPreferido);

        if (urls.length === 0) {
          setErroRede(
            'Nenhum endereço IPv4 privado foi encontrado. Conecte o computador à mesma Wi-Fi do celular.',
          );
        }
      }

      return urls;
    } catch {
      if (idRequisicao === requisicaoRede.current) {
        setErroRede(
          'Não foi possível atualizar o endereço. Confira se o Vite continua aberto e tente novamente.',
        );
      }
      return [];
    } finally {
      if (idRequisicao === requisicaoRede.current) setAtualizandoRede(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    let temporizador: number | undefined;

    async function verificarRede() {
      if (!document.hidden) await atualizarRede();
      if (!cancelado) temporizador = window.setTimeout(verificarRede, 15000);
    }

    function aoVoltarParaPagina() {
      if (!document.hidden) void atualizarRede();
    }

    void verificarRede();
    window.addEventListener('focus', aoVoltarParaPagina);
    document.addEventListener('visibilitychange', aoVoltarParaPagina);

    return () => {
      cancelado = true;
      if (temporizador !== undefined) window.clearTimeout(temporizador);
      window.removeEventListener('focus', aoVoltarParaPagina);
      document.removeEventListener('visibilitychange', aoVoltarParaPagina);
    };
  }, [atualizarRede]);

  useEffect(() => {
    if (!codigo) return;

    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [codigo]);

  const gerarCodigo = useCallback(async () => {
    if (!sessao) {
      setErro('Faça login neste computador antes de gerar o QR de sessão.');
      return;
    }

    setGerando(true);
    setErro('');

    try {
      const urlsAtuais = await atualizarRede();
      const enderecoAtualizado = enderecoAtual.current;
      if (!enderecoAtualizado || !urlsAtuais.includes(enderecoAtualizado)) {
        throw new Error('Nenhum endereço da rede está disponível.');
      }

      const resposta = await fetch('/__dev/sessao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sessao),
      });

      if (!resposta.ok) throw new Error('Sessão recusada.');
      const dados = (await resposta.json()) as CodigoGerado;

      setCodigo(dados);
      setAgora(Date.now());
    } catch {
      setErro(
        'Não foi possível atualizar a rede ou preparar a sessão. Confira se o celular e o computador estão na mesma Wi-Fi e tente de novo.',
      );
      setCodigo(null);
    } finally {
      setGerando(false);
    }
  }, [atualizarRede, sessao]);

  let segundosRestantes = 0;
  if (codigo) {
    segundosRestantes = Math.max(0, Math.ceil((codigo.expiraEm - agora) / 1000));
  }

  let urlSessao = '';
  if (codigo && endereco && usuario && segundosRestantes > 0) {
    urlSessao = `${endereco}${homeDoUsuario(usuario)}#codigo=${codigo.codigo}`;
  }

  let rotuloBotao = 'Gerar QR code';
  if (gerando) {
    rotuloBotao = 'Atualizando rede e preparando…';
  } else if (codigo) {
    rotuloBotao = 'Gerar novo QR code';
  }

  let conteudoSessao;
  if (carregando && sessao) {
    conteudoSessao = <p className="texto-suave">Carregando sua sessão…</p>;
  } else if (!sessao) {
    conteudoSessao = (
      <div className="alerta alerta--erro">
        Faça login neste computador primeiro. <Link to="/login">Ir para o login</Link>.
      </div>
    );
  } else {
    conteudoSessao = (
      <div className="mobile-acesso__acoes">
        <button
          type="button"
          className="botao"
          onClick={() => void gerarCodigo()}
          disabled={gerando || !endereco || !usuario}
        >
          {rotuloBotao}
        </button>
        <button
          type="button"
          className="botao botao--secundario"
          onClick={() => void atualizarRede()}
          disabled={atualizandoRede || gerando}
        >
          Atualizar endereço
        </button>
      </div>
    );
  }

  return (
    <main className="mobile-acesso">
      <header className="mobile-acesso__cabecalho">
        <h1>Abra no celular</h1>
        <p className="texto-suave">
          Leva só um instante. Conecte os aparelhos à mesma Wi-Fi e siga os passos abaixo.
        </p>
      </header>

      <section className="cartao mobile-acesso__secao" aria-labelledby="mobile-rede">
        <h2 id="mobile-rede" className="cartao__titulo">
          1. Abra o sistema no celular
        </h2>
        <p>Use este endereço no celular. Ele precisa estar na mesma rede Wi-Fi que o computador:</p>

        {erroRede && (
          <div className="alerta alerta--erro" role="alert">
            {erroRede}
          </div>
        )}

        {endereco && (
          <p className="mobile-acesso__url" aria-live="polite">
            <a href={endereco} target="_blank" rel="noreferrer">
              {endereco}
            </a>
          </p>
        )}
        {!endereco && !erroRede && <p className="texto-suave">Procurando o endereço…</p>}
        {enderecos.length > 1 && (
          <fieldset className="mobile-acesso__enderecos">
            <legend>Se o link principal não abrir, tente outro endereço:</legend>
            {enderecos.map((url) => (
              <label key={url} className="mobile-acesso__endereco-opcao">
                <input
                  type="radio"
                  name="endereco-mobile"
                  value={url}
                  checked={endereco === url}
                  onChange={() => {
                    enderecoAtual.current = url;
                    setEndereco(url);
                  }}
                />
                <span>{url}</span>
              </label>
            ))}
          </fieldset>
        )}
        {atualizandoRede && <p className="texto-suave">Atualizando endereços da rede…</p>}
      </section>

      <section className="cartao mobile-acesso__secao" aria-labelledby="mobile-sessao">
        <h2 id="mobile-sessao" className="cartao__titulo">
          2. Entre com o QR code
        </h2>
        <p>
          Gere o código e aponte a câmera do celular para a tela. Você vai entrar direto na sua
          área.
        </p>

        {usuario && (
          <div className="alerta alerta--sucesso">
            Você está conectado{usuario.email ? ` como ${usuario.email}` : ''} neste computador.
          </div>
        )}

        {conteudoSessao}

        {erro && (
          <div className="alerta alerta--erro" role="alert">
            {erro}
          </div>
        )}

        {codigo && urlSessao && (
          <>
            <div className="mobile-acesso__qr">
              <QRCodeSVG
                value={urlSessao}
                size={240}
                level="M"
                bgColor="#ffffff"
                fgColor="#6d4c42"
              />
            </div>
            <p className="texto-suave">
              Aponte a câmera para o código. Ele vale por 2 minutos e só pode ser usado uma vez.
            </p>
          </>
        )}

        {codigo && !urlSessao && (
          <div className="alerta alerta--erro" role="alert">
            Este código venceu. Gere um novo para continuar.
          </div>
        )}
      </section>
    </main>
  );
}
