# Ateliê Ayza — guia do frontend

Este repositório contém a interface web do Ateliê Ayza. O sistema usa **React, TypeScript e Vite** e funciona junto com a API NestJS e o PostgreSQL mantidos no repositório `atelie-ayza-backend`.

Este guia explica o que o sistema faz, como iniciar os dois projetos no computador e como testar a interface no celular.

Para detalhes sobre serviços, padrões e decisões de design, consulte [Arquitetura do frontend](ARQUITETURA.md).

## Visão geral do sistema

| Área           | O que oferece                                                                       |
| -------------- | ----------------------------------------------------------------------------------- |
| Página inicial | Apresentação do ateliê, catálogo e acesso ao login.                                 |
| Cliente        | Montagem de um pedido em etapas, escolha de entrega e acompanhamento dos pedidos.   |
| Gestão         | Dashboard, acompanhamento de pedidos, estoque de tecidos/adereços/modelos e agenda. |

O frontend cuida das telas e da navegação. A API autentica as contas, aplica as regras do sistema e lê/grava os dados no banco.

### Etapas de um pedido

`Modelo → Tecido → Tamanho → Adereços → Resumo → Entrega`

As etapas e seus rótulos ficam organizados em `src/data/etapas.ts`. As rotas e os layouts estão em `src/App.tsx` e `src/layouts/`.

## Como os projetos se comunicam

Durante o desenvolvimento local, os serviços usam estas portas:

| Serviço                       | Endereço                         | Projeto                          |
| ----------------------------- | -------------------------------- | -------------------------------- |
| Frontend (Vite)               | `http://localhost:5173`          | `atelie-ayza-frontend`           |
| API (NestJS)                  | `http://localhost:3000`          | `atelie-ayza-backend`            |
| Documentação da API (Swagger) | `http://localhost:3000/api/docs` | `atelie-ayza-backend`            |
| PostgreSQL                    | `localhost:5432`                 | normalmente iniciado pelo Docker |

No modo local, o navegador acessa o frontend. O Vite encaminha as chamadas `/api`, `/auth` e `/uploads` para a API na porta `3000`; a API acessa o PostgreSQL na porta `5432`.

## Preparação inicial

### Requisitos

- Node.js **20.19+** (ou **22.12+**) e npm.
- Docker Desktop em execução para iniciar o PostgreSQL pelo Compose.
- Acesso a um cliente OAuth do Google para testar o login.
- Os repositórios do frontend e backend no mesmo computador.

### Configurar o backend (uma vez por computador)

Abra um terminal na pasta `atelie-ayza-backend`. No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Abra o arquivo `.env` do **backend** e confira/configure:

- `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` e `DB_DATABASE` devem corresponder ao PostgreSQL. Os valores iniciais do Compose usam `localhost:5432` e o banco `atelie_ayza`.
- `ADMIN_EMAIL` deve ser o endereço Google real que terá acesso de gestão.
- `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` devem pertencer ao mesmo cliente OAuth do tipo **Aplicativo da Web**.
- `GOOGLE_CALLBACK_URL` deve ser `http://localhost:3000/auth/google/callback`.
- `FRONTEND_URL` deve ser `http://localhost:5173`.

No Google Cloud Console, adicione exatamente `http://localhost:3000/auth/google/callback` aos **URIs de redirecionamento autorizados**. Se o app OAuth estiver em modo de teste, inclua as contas que farão login na lista de usuários de teste.

As credenciais e chaves secretas pertencem somente ao backend. Não as coloque no frontend, em variáveis `VITE_*`, nem em commits.

### Configurar o frontend

O frontend inicia por padrão na porta `5173` e usa o proxy local; por isso, para o fluxo normal, não é obrigatório criar um `.env`. Se precisar definir as opções manualmente, o `.env` **deste repositório** deve conter somente configurações públicas do Vite:

```dotenv
VITE_DEV_PORT=5173
VITE_API_URL=
```

Deixe `VITE_API_URL` vazio no desenvolvimento local para usar o proxy do Vite. Qualquer variável `VITE_*` pode ficar visível no navegador — nunca coloque senhas ou segredos nela.

No frontend, não copie configurações do backend para o `.env`: crie-o manualmente com apenas as duas variáveis acima, se precisar dele. Credenciais do Google e chaves secretas devem ficar somente no `.env` de `atelie-ayza-backend`.

## Iniciar o sistema localmente

Use terminais separados para manter o banco, a API e o frontend em execução. Os comandos abaixo são para PowerShell; `npm` funciona também em outros terminais.

### 1. Iniciar o banco de dados

No primeiro terminal, dentro de `atelie-ayza-backend`:

```powershell
npm install
npm run db:start
```

O comando `db:start` inicia o PostgreSQL definido em `docker-compose.yml`. O Docker Desktop precisa estar aberto. Se já houver outro PostgreSQL usando a porta `5432`, não inicie outro na mesma porta.

### 2. Iniciar a API

No segundo terminal, também dentro de `atelie-ayza-backend`:

```powershell
npm run start:dev
```

Espere a mensagem de que a aplicação iniciou e confira <http://localhost:3000/api/docs>. Com `DB_SYNCHRONIZE=true`, usado no ambiente local, a API cria/atualiza as tabelas a partir das entidades.

#### Dados iniciais (primeira configuração)

Se o banco estiver vazio, abra outro terminal na pasta do backend e rode:

```powershell
npm run seed
```

O seed preenche o catálogo de demonstração e cria a conta de gestão usando `ADMIN_EMAIL`. Pode ser executado novamente quando necessário.

### 3. Iniciar o frontend

No terceiro terminal, dentro de `atelie-ayza-frontend`:

```powershell
npm install
npm run dev
```

Abra <http://localhost:5173>. Para testar o login, acesse <http://localhost:5173/login> e escolha **Entrar com Google**.

> **Importante:** mantenha os três processos ativos durante o uso: PostgreSQL, API e Vite. Se o backend não conectar ao banco, o Swagger não abrirá e as telas que usam dados da API poderão apresentar erro.

## Login e controle de acesso

1. O frontend abre `/auth/google` pela própria origem. No desenvolvimento, o Vite encaminha essa rota à API local.
2. A API direciona a pessoa ao Google. O Google retorna ao callback da **API**: `/auth/google/callback`.
3. A API redireciona para `{FRONTEND_URL}/auth/callback` com o resultado do login.
4. O frontend guarda a sessão, consulta `/auth/me` e direciona a conta de gestão para `/gestao` e a conta de cliente para `/meus-pedidos`.
5. As rotas protegidas verificam o perfil. O token de acesso é renovado pela API quando necessário; **Sair** encerra a sessão.

O Google precisa conhecer o endereço de callback da API, não o endereço `/auth/callback` do frontend.

## Usar no celular (modo de desenvolvimento)

A página `/mobile` e o QR servem para testar em um celular conectado **à mesma rede Wi‑Fi** do computador. Não é necessário publicar o sistema, mas o celular precisa alcançar o endereço local do PC.

1. Conecte o computador à Wi‑Fi que será usada no teste **antes** de iniciar o Vite.
2. Inicie o frontend com `npm run dev`. O terminal informa os endereços da rede local.
3. No computador, faça login e abra <http://localhost:5173/mobile>.
4. Na página, use o endereço principal exibido para confirmar que o site abre no celular. Depois, gere o QR no computador e leia-o com a câmera do celular.

O QR transfere a sessão do computador e abre diretamente a área correspondente ao perfil conectado. O código expira em **2 minutos** e só pode ser usado **uma vez**; gere outro para cada novo aparelho ou se o anterior vencer.

O login Google não costuma completar ao acessar por um IP local: o callback cadastrado no Google aponta para `localhost:3000`, que no celular significa o próprio celular. Por isso, neste fluxo, faça login primeiro no computador e depois use o QR.

### Se o celular não abrir o endereço

- Confirme que os dois aparelhos estão na mesma Wi‑Fi; redes de convidados podem impedir a comunicação entre eles.
- Use o endereço principal que aparece na página `/mobile`, sem trocar o IP por outros endereços do computador.
- Se o computador mudou de rede ou de IP, reinicie o Vite e gere outro QR.
- Em uma rede confiável, confira se o Firewall do Windows permite o Node.js/Vite na rede privada. Não é preciso desligar o firewall.

O QR e os endpoints de transferência existem apenas no servidor de desenvolvimento (`vite dev`); não fazem parte do build de produção e não substituem um processo de publicação.

## Organização do frontend

```text
src/
├── components/   # navegação, cartões e componentes compartilhados
├── contexts/     # estado de autenticação
├── data/         # etapas e regras de apresentação
├── layouts/      # estrutura das áreas de cliente, gestão e pedido
├── pages/        # telas agrupadas por área
├── services/     # chamadas à API, catálogo, pedidos e autenticação
└── styles/       # tokens e estilos globais
```

## Comandos úteis

### Frontend (`atelie-ayza-frontend`)

| Comando             | Para que serve                                |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Inicia o Vite para desenvolvimento.           |
| `npm run build`     | Verifica os tipos e gera o build de produção. |
| `npm run preview`   | Serve localmente o build gerado.              |
| `npm run lint`      | Executa o Oxlint.                             |
| `npm run css:check` | Procura seletores CSS sem uso.                |

### Backend (`atelie-ayza-backend`)

| Comando             | Para que serve                            |
| ------------------- | ----------------------------------------- |
| `npm run db:start`  | Inicia o PostgreSQL pelo Docker Compose.  |
| `npm run db:stop`   | Para o container do banco.                |
| `npm run start:dev` | Inicia a API em modo de desenvolvimento.  |
| `npm run seed`      | Popula os dados iniciais de demonstração. |
| `npm run test`      | Executa os testes do backend.             |

## Segurança

- Não versione arquivos `.env` nem compartilhe segredos do Google, JWT ou criptografia.
- As credenciais do Google e as chaves do backend ficam somente no `.env` do backend.
- Não use o QR de desenvolvimento em uma rede pública ou para compartilhar sessões com pessoas desconhecidas.
- O fluxo descrito aqui é para desenvolvimento local; não representa uma publicação do sistema.
