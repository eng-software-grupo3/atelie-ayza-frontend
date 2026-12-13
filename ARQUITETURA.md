# Arquitetura do frontend do Ateliê Ayza

O Ateliê Ayza usa uma aplicação de página única (SPA) construída com React, TypeScript, Vite e React Router. O frontend apresenta o ateliê, permite montar e acompanhar pedidos e oferece uma área de gestão. A API NestJS do repositório `atelie-ayza-backend` autentica as contas, aplica as regras de negócio e persiste os dados no PostgreSQL. O navegador se comunica com a API por HTTP. O login usa Google OAuth por intermédio da API.

```mermaid
flowchart LR
    FE["Navegador · React"] <-->|HTTP| API["API · NestJS"]
    API <--> DB[("PostgreSQL")]
    FE <-->|Redirecionamentos OAuth| Google["Google"]
    Google -->|Callback OAuth| API
```

O [README](README.md) descreve a execução local e o [guia de login](GUIA_LOGIN_LOCAL.md) detalha a configuração do Google. As rotas HTTP da API podem ser consultadas no Swagger local em `http://localhost:3000/api/docs`, com o backend em execução.

## Organização e navegação

[main.tsx](src/main.tsx) monta o React em `StrictMode` e envolve [App.tsx](src/App.tsx) com `BrowserRouter` e `AuthProvider`. As rotas filhas usam `Outlet` para compartilhar a estrutura visual dos layouts e, durante a criação de um pedido, o estado do fluxo.

| Área | Rotas e estrutura |
| --- | --- |
| Pública | `/` exibe a apresentação do ateliê, `/login` inicia a entrada e `/auth/callback` conclui o login na SPA. A rota curinga exibe a página de endereço inexistente. |
| Cliente | `/meus-pedidos` e `/pedido/novo/*` usam [ClienteLayout](src/layouts/ClienteLayout.tsx). [PedidoNovoLayout](src/layouts/PedidoNovoLayout.tsx) organiza as etapas do pedido. |
| Gestão | `/gestao` abre o dashboard. `/gestao/pedidos`, `/gestao/pedidos/:id`, `/gestao/agenda` e `/gestao/estoque/*` usam [GestaoLayout](src/layouts/GestaoLayout.tsx). O estoque tem rotas filhas para tecidos, adereços e modelos. |
| Desenvolvimento | `/mobile` carrega sob demanda a página de teste em celular. A rota e o painel de diagnóstico são condicionados a `import.meta.env.DEV`. |

As [páginas](src/pages) coordenam as interações e o carregamento dos dados com hooks do React. Os [componentes](src/components) reúnem elementos reutilizados, como barra de etapas, cartões, prévias, totais e indicadores de status. [data](src/data) reúne os tipos do rascunho, as etapas e funções de cálculo e formatação. [services](src/services) contém o transporte HTTP e funções tipadas de integração.

## Serviços e integrações

| Módulo | Responsabilidade e contrato |
| --- | --- |
| [api.ts](src/services/api.ts) | `apiFetch` centraliza o uso de `fetch`, a URL base, o cabeçalho Bearer e a renovação da sessão. `apiJson<T>` interpreta respostas JSON, lida com `204 No Content` e converte falhas HTTP em `ErroApi`, com status, mensagem e detalhes estruturados quando a API os fornece. |
| [auth.ts](src/services/auth.ts) | Monta a URL de `/auth/google`, persiste a sessão e guarda o destino de retorno do OAuth. Define os tipos de sessão e usuário e o destino padrão de cada perfil. `AuthProvider` consulta `GET /auth/me` e solicita `POST /auth/logout`. O transporte usa `POST /auth/refresh`. |
| [catalogo.ts](src/services/catalogo.ts) | Carrega `/api/modelos`, `/api/tecidos` e `/api/aderecos`. Resolve URLs de imagens, inclusive SVG fornecido como texto, e compõe a prévia de tecido sobre o molde. |
| [entrega.ts](src/services/entrega.ts) | Consulta `/api/frete/cotacao` com CEP e quantidade de conjuntos e `/api/agenda/datas-disponiveis` com mês e prazo de frete. A API fornece endereço, modalidades, preços, prazos e disponibilidade conforme a consulta. |
| [pedidos.ts](src/services/pedidos.ts) | Cria, lista e consulta pedidos em `/api/pedidos`, envia fotos de referência em multipart e baixa as fotos em requisições autenticadas. Em `/api/gestao/pedidos`, expõe listagem paginada, detalhe e ações de aceitar, recusar, avançar, concluir e cancelar. |

[Dashboard](src/pages/gestao/Dashboard.tsx), [Agenda](src/pages/gestao/Agenda.tsx) e [Estoque](src/pages/gestao/Estoque.tsx) chamam o mesmo cliente HTTP diretamente. O dashboard consulta `/api/gestao/dashboard`. A agenda consulta calendário e pedidos por dia e altera o bloqueio de datas em `/api/gestao/agenda`. O estoque administra modelos, tecidos e adereços em `/api/gestao/{modelos,tecidos,aderecos}`.

`apiJson<T>` dá tipagem estática ao consumidor da resposta. O tipo é aplicado ao JSON por asserção, então a estrutura depende do contrato da API. As telas tratam carregamento, envio e falhas no contexto da operação. Por exemplo, o detalhe de gestão usa os itens de estoque devolvidos em `ErroApi` para identificar o que faltou ao aceitar um pedido.

## Sessão e acesso por perfil

1. A tela de login faz uma navegação completa para `/auth/google` na origem configurada para a API. O Google retorna para `/auth/google/callback` no backend, que redireciona para `/auth/callback` na SPA.
2. [AuthCallback](src/pages/auth/AuthCallback.tsx) lê os tokens do fragmento da URL, remove o fragmento do histórico e chama `AuthProvider` para salvar a sessão e consultar o perfil em `/auth/me`.
3. [ProtectedRoute](src/components/ProtectedRoute.tsx) aguarda a restauração da sessão, envia visitantes sem sessão ao login e restringe a gestão a `isAdmin`. O retorno após o login só é usado quando corresponde ao perfil. Os destinos padrão são `/gestao` para administração e `/meus-pedidos` para cliente. A autorização das operações cabe à API.
4. A sessão é armazenada em `localStorage` e o destino anterior ao login em `sessionStorage`. Ao receber HTTP 401, o cliente HTTP compartilha uma única renovação entre as requisições simultâneas e repete cada requisição uma vez se obtiver um token novo. Se a renovação falhar, limpa a sessão e sinaliza a expiração ao [AuthProvider](src/contexts/AuthContext.tsx). A saída também limpa a sessão no navegador.

## Fluxo de criação de pedidos

1. [etapas.ts](src/data/etapas.ts) define a sequência **Modelo → Tecido → Tamanho → Adereços → Resumo → Entrega**. Cada etapa tem uma rota própria. `PedidoNovoLayout` mantém os conjuntos, o conjunto ativo, os catálogos e os dados de entrega em memória e os expõe às etapas por `useOutletContext`. O estado acompanha a navegação entre etapas e se perde quando o fluxo é desmontado ou a página é recarregada.
2. [pedido.ts](src/data/pedido.ts) separa arquivos e prévias locais dos campos que compõem o corpo do pedido. O módulo calcula a estimativa em centavos com base nos modelos, metragem, tecido e adereços e formata os valores em reais. A estimativa permite atualizar o subtotal durante a montagem. Os valores gravados vêm da API.
3. [Entrega](src/pages/pedido/Entrega.tsx) usa o CEP e a quantidade de conjuntos para cotar o frete e carrega as datas disponíveis conforme o prazo da modalidade escolhida. As fotos de referência selecionadas são enviadas como `FormData` antes da criação do pedido. O JSON final inclui os identificadores das fotos enviados pela API.
4. [MeusPedidos](src/pages/cliente/MeusPedidos.tsx) apresenta os pedidos do cliente. [statusPedido.ts](src/data/statusPedido.ts) compartilha a normalização de status, os rótulos e a formatação de datas. [FotoReferenciaPedido](src/components/FotoReferenciaPedido.tsx) baixa a foto como `Blob` e usa uma URL de objeto temporária para exibição.

## Decisões de interface e execução

| Decisão implementada | Efeito na aplicação |
| --- | --- |
| Estado da sessão no React Context e estado de montagem no layout do pedido | As duas áreas consultam a mesma sessão. O rascunho fica disponível para as etapas que precisam dele e segue o ciclo de vida do fluxo. |
| Prévia composta no navegador | A composição usa o SVG como máscara da foto do tecido em Canvas e reaplica o contorno do molde. O hook [useContainedImageArea](src/hooks/useContainedImageArea.ts) mede a área ocupada pela imagem para manter o posicionamento dos adereços quando ela muda de tamanho. |
| CSS compartilhado com arquivos por área | [global.css](src/styles/global.css) carrega a base e os estilos da página inicial, cliente e gestão. [base.css](src/styles/base.css) concentra variáveis de cor, espaçamento e tipografia, além de estilos comuns de foco. Media queries e áreas seguras adaptam o layout a tamanhos de tela e dispositivos diferentes. |
| Manifesto e ícones próprios | [index.html](index.html) referencia o [manifesto](public/manifest.webmanifest), que define ícones e modo independente para ambientes compatíveis com a adição à tela inicial. |
| Ferramentas de celular no servidor de desenvolvimento | A página `/mobile` e os endpoints `/__dev/*` apoiam testes na rede local. O plugin do Vite atende esses endpoints em `vite dev`. |

Em desenvolvimento, [vite.config.ts](vite.config.ts) usa `VITE_DEV_PORT` (padrão `5173`) e encaminha `/api`, `/uploads` e as rotas de autenticação do backend para `localhost:3000`. O caminho `/auth/callback` pertence à SPA. `VITE_API_URL` permite apontar as requisições para uma origem de API explícita. Quando a variável está vazia, as requisições usam a origem do frontend.

`npm run build` verifica os tipos e gera os arquivos estáticos em `dist/`. Na hospedagem, as rotas da SPA precisam servir `index.html` quando abertas diretamente. Se a API usar a mesma origem, a hospedagem também precisa encaminhar seus caminhos e os uploads ao backend. Se usar origem distinta, o frontend depende da configuração de `VITE_API_URL` no build e das permissões de origem da API para as chamadas do navegador.
