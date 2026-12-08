import { NavLink, useLocation } from 'react-router-dom';

export function TabSwitch() {
  const { pathname } = useLocation();
  // Todas as etapas do pedido (modelo, tecido, tamanho, adereços, resumo e entrega)
  // fazem parte de "Montar", então a aba permanece ativa em qualquer uma delas.
  const montandoPedido = pathname.startsWith('/pedido/novo');

  return (
    <nav
      className="nav-pill nav-pill--cliente"
      aria-label="Alternar entre montar pedido e meus pedidos"
    >
      <NavLink
        to="/pedido/novo/modelo"
        className={() =>
          montandoPedido ? 'nav-pill__item nav-pill__item--ativo' : 'nav-pill__item'
        }
        aria-current={montandoPedido ? 'page' : undefined}
      >
        Montar
      </NavLink>
      <NavLink
        to="/meus-pedidos"
        end
        className={({ isActive }) =>
          isActive ? 'nav-pill__item nav-pill__item--ativo' : 'nav-pill__item'
        }
      >
        Meus pedidos
      </NavLink>
    </nav>
  );
}
