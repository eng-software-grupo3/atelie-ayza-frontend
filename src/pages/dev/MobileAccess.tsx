import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../contexts/AuthContext.tsx';
import { homeDoUsuario, lerSessao } from '../../services/auth.ts';
import './MobileAccess.css';

type RedeInfo = {
  urls: string[];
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
  const [sessao] = useState(() => lerSessao());
  const [codigo, setCodigo] = useState<CodigoGerado | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;

    fetch('/__dev/network', { cache: 'no-store' })
      .then((resposta) => {
        if (!resposta.ok) throw new Error('Rede indisponível.');
        return resposta.json() as Promise<RedeInfo>;
      })
      .then((dados) => {
        if (cancelado) return;
        setEndereco(dados.urls[0] ?? '');
      })
      .catch(() => {
        if (!cancelado) setErroRede('Não foi possível descobrir o endereço da rede local.');
      });

    return () => {
      cancelado = true;
    };
  }, []);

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
      setErro('Não foi possível preparar a sessão para o celular.');
      setCodigo(null);
    } finally {
      setGerando(false);
    }
  }, [sessao]);

  const segundosRestantes = codigo ? Math.max(0, Math.ceil((codigo.expiraEm - agora) / 1000)) : 0;
  const urlSessao =
    codigo && endereco && usuario && segundosRestantes > 0
      ? `${endereco}${homeDoUsuario(usuario)}#codigo=${codigo.codigo}`
      : '';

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
          <p className="mobile-acesso__url">
            <a href={endereco} target="_blank" rel="noreferrer">
              {endereco}
            </a>
          </p>
        )}
        {!endereco && !erroRede && <p className="texto-suave">Procurando o endereço…</p>}
      </section>

      <section className="cartao mobile-acesso__secao" aria-labelledby="mobile-sessao">
        <h2 id="mobile-sessao" className="cartao__titulo">
          2. Entre com o QR code
        </h2>
        <p>
          Gere o código e aponte a câmera do celular para a tela. Você vai entrar direto na sua área.
        </p>

        {usuario && (
          <div className="alerta alerta--sucesso">
            Você está conectado{usuario.email ? ` como ${usuario.email}` : ''} neste computador.
          </div>
        )}

        {carregando && sessao ? (
          <p className="texto-suave">Carregando sua sessão…</p>
        ) : !sessao ? (
          <div className="alerta alerta--erro">
            Faça login neste computador primeiro. <Link to="/login">Ir para o login</Link>.
          </div>
        ) : (
          <div className="mobile-acesso__acoes">
            <button
              type="button"
              className="botao"
              onClick={() => void gerarCodigo()}
              disabled={gerando || !endereco || !usuario}
            >
              {gerando ? 'Preparando…' : codigo ? 'Gerar novo QR code' : 'Gerar QR code'}
            </button>
          </div>
        )}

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
