import { useState, type MouseEvent } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AvisoSaidaPedido } from '../components/AvisoSaidaPedido.tsx';
import { Logo } from '../components/Logo.tsx';
import { TabSwitch } from '../components/TabSwitch.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';

type SaidaPendente = { tipo: 'link'; para: string } | { tipo: 'sair' } | null;

export function ClienteLayout() {
  const { sair } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [saidaPendente, setSaidaPendente] = useState<SaidaPendente>(null);

  function confirmarSaidaDoPedido(evento: MouseEvent<HTMLDivElement>) {
    if (!pathname.startsWith('/pedido/novo') || saidaPendente) return;
    const alvo = evento.target;
    if (!(alvo instanceof Element)) return;

    const link = alvo.closest<HTMLAnchorElement>('a[href]');
    const botaoSair = alvo.closest<HTMLButtonElement>('.app-header__sair');
    if (link) {
      const destino = new URL(link.href, window.location.href);
      if (destino.pathname.startsWith('/pedido/novo')) return;
      evento.preventDefault();
      evento.stopPropagation();
      setSaidaPendente({
        tipo: 'link',
        para: `${destino.pathname}${destino.search}${destino.hash}`,
      });
      return;
    }

    if (botaoSair) {
      evento.preventDefault();
      evento.stopPropagation();
      setSaidaPendente({ tipo: 'sair' });
    }
  }

  function continuarPedido() {
    setSaidaPendente(null);
  }

  function sairDoPedido() {
    const destino = saidaPendente;
    setSaidaPendente(null);
    if (!destino) return;
    if (destino.tipo === 'sair') {
      void sair();
      return;
    }
    void navigate(destino.para);
  }

  return (
    <div className="app-frame" onClickCapture={confirmarSaidaDoPedido}>
      <header className="app-header app-header--cliente">
        <Logo to="/" />
        <div className="app-header__acoes">
          <TabSwitch />
          <button type="button" className="app-header__sair" onClick={() => void sair()}>
            Sair
          </button>
        </div>
      </header>
      <Outlet />
      {saidaPendente && (
        <AvisoSaidaPedido onContinuar={continuarPedido} onSair={sairDoPedido} />
      )}
    </div>
  );
}
