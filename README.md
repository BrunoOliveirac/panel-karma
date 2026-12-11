# Karma Panel

Painel administrativo web desenvolvido como projeto de estudo. Este repositório contém apenas a **interface** (frontend); os dados vêm de uma API externa ([functions-karma](https://github.com/BrunoOliveirac/functions-kizuna)).

[Português (pt-BR)](#português-pt-br) · [English](#english)

---

## Português (pt-BR)

### Sumário

- [O que é este projeto?](#o-que-é-este-projeto)
- [Tipos de usuário e acessos](#tipos-de-usuário-e-acessos)
- [O que já funciona](#o-que-já-funciona)
- [Autenticação e sessão](#autenticação-e-sessão)
- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Pré-requisitos](#pré-requisitos)
- [Como rodar localmente](#como-rodar-localmente)
- [Scripts disponíveis](#scripts-disponíveis)
- [Testes automatizados](#testes-automatizados)
- [Estrutura resumida](#estrutura-resumida)
- [Observações para recrutadores](#observações-para-recrutadores)

### O que é este projeto?

O **Karma Panel** é uma aplicação web que simula um painel de gestão — o tipo de sistema que empresas usam para cadastrar e consultar informações internas.

Este repositório foi criado para **praticar e demonstrar** habilidades de desenvolvimento frontend: organização de código, formulários, listagens com filtros e paginação, autenticação, controle de acesso por perfil, internacionalização e testes automatizados.

> **Importante:** trata-se de um projeto de estudo, não de um produto final. Quase todos os fluxos previstos (chamados na home, chat em tempo real, CRM, membros, suportes, perfil e notificações) já funcionam de ponta a ponta; apenas o **Dashboard (Admin)** segue como placeholder.

### Tipos de usuário e acessos

Existem quatro perfis. Depois do login, cada um cai em uma tela inicial diferente e só vê as rotas permitidas para o seu tipo:

| Perfil | Tela inicial | Papel no sistema |
| ------ | ------------ | ---------------- |
| **Admin** | `/dashboard` | Administra a equipe de suporte |
| **Usuário** | `/home` | Dono da conta: acompanha chamados, usa o chat e gerencia o CRM e os membros da equipe |
| **Membro** | `/home` | Colaborador vinculado a um usuário; acompanha chamados, usa o chat e acessa o CRM, sem gerenciar membros |
| **Suporte** | `/home` | Atende chamados na fila compartilhada e conversa via chat com usuários e membros |

#### Matriz de acesso

| Recurso | Admin | Usuário | Membro | Suporte |
| ------- | :---: | :-----: | :----: | :-----: |
| **Perfil** | Sim | Sim | Sim | Sim |
| **Notificações** | — | Sim | Sim | Sim |
| **Home (Chamados)** | — | Sim | Sim | Sim |
| **Chat** | — | Sim | Sim | Sim |
| **Suportes** | Sim | — | — | — |
| **Membros** | — | Sim | — | — |
| **Clientes** | — | Sim | Sim | — |
| **Projetos** | — | Sim | Sim | — |
| **Setores** | — | Sim | Sim | — |
| **Dashboard** | Placeholder | — | — | — |

Login e cadastro são públicos. O cadastro sempre cria uma conta do tipo **Usuário**.

### O que já funciona

#### Todos os usuários autenticados

Recursos disponíveis para **Admin**, **Usuário**, **Membro** e **Suporte**:

| Fluxo | O que dá para fazer |
| ----- | ------------------- |
| **Perfil** | Ver e editar nome, e-mail e senha; enviar, recortar ou remover avatar |

A aplicação também tem **login**, **cadastro** (com checklist de força da senha), **vários idiomas** (português Brasil/Portugal, inglês, espanhol e romeno) e **tema claro/escuro**.

#### Usuário, Membro e Suporte

Recursos compartilhados entre **Usuário**, **Membro** e **Suporte**:

| Fluxo | O que dá para fazer |
| ----- | ------------------- |
| **Home (Chamados)** | Cards com contadores por status (abertos, em andamento, resolvidos, cancelados e total), listagem paginada com busca (texto ou código `#`), filtro por status e intervalo de datas, atualizações em tempo real via **SSE** (`/api/tickets/stream`) e exportação para **XLSX** (todos, página atual ou selecionados). **Usuário** e **Membro** abrem novos chamados pelo botão de suporte na barra lateral, acompanham seus chamados, abrem o chat vinculado e podem resolver ou cancelar. **Suporte** vê a fila compartilhada de chamados abertos, aceita chamados (iniciando o chat automaticamente), abre o chat e resolve ou cancela atendimentos |
| **Chat** | Conversas em tempo real via **WebSocket** com badge de conversas não lidas na barra lateral, busca e abas (**Ativos** e **Histórico** de chamados encerrados). Suporta texto multilinha, envio de imagens (com compressão) e áudios, resposta a mensagens (reply), carregamento incremental do histórico e leitura sincronizada. Inclui **chat de chamado** vinculado ao ticket (com encerramento do atendimento) e **chat direto** permanente entre **Usuário** e **Membro** vinculados |
| **Notificações** | Centro de notificações com busca, abas (todas / não lidas / lidas), contadores, carregar mais, marcar como lida (uma ou todas) e excluir. O sino no topo mostra as últimas notificações, atualiza em tempo real (**SSE**) e dispara **notificações do sistema (Desktop Notifications)** ao receber mensagens no chat ou notificações via SSE |

#### Admin

| Fluxo | O que dá para fazer |
| ----- | ------------------- |
| **Suportes** | Listar, buscar, paginar, cadastrar, editar, validar e-mail, ativar/desativar, trocar senha e excluir usuários de suporte |

#### Usuário

| Fluxo | O que dá para fazer |
| ----- | ------------------- |
| **Clientes** | Listar em cards (todas / favoritas), buscar, paginar, cadastrar e editar (nome, e-mail, telefone, orçamento, setor, observações, **avatar e capa com upload/recorte**), favoritar, excluir e **exportar para XLSX** (todos, página atual ou selecionados) |
| **Projetos** | Listar, buscar, filtrar por cliente, paginar, cadastrar, editar, ativar/desativar, excluir e **exportar para XLSX** (todos, página atual ou selecionados) |
| **Setores** | Listar, buscar, paginar, cadastrar, editar, ativar/desativar, excluir e **exportar para XLSX** (todos, página atual ou selecionados) |
| **Membros** | Listar membros vinculados, buscar, paginar, criar membro, vincular um usuário existente por e-mail, gerenciar projetos do membro, desvincular e **exportar para XLSX** (todos, página atual ou selecionados) |

#### Membro

Mesmos fluxos de **Clientes**, **Projetos** e **Setores** (incluindo exportação XLSX), além de **Home (Chamados)**, **Chat**, **Perfil** e **Notificações**. **Não** acessa a gestão de membros.

#### Suporte

Acessa **Home (Chamados)**, **Chat**, **Perfil** e **Notificações**.

#### Telas ainda em construção

Apenas **Dashboard (admin)** existe na navegação como placeholder e ainda não tem fluxo completo.

### Autenticação e sessão

- O token fica em cookie **httpOnly** e vale até a **meia-noite** do dia do login.
- Após **3 horas de inatividade**, a sessão é encerrada automaticamente.
- O logout revoga o token na API.
- Tentativas inválidas de login, conta bloqueada (muitas falhas) e **rate limit (`429`)** são tratados na interface; o proxy interno encaminha o IP do cliente (`X-Forwarded-For`) para a API.

### Tecnologias utilizadas

Em termos simples, o projeto foi construído com:

- **[Next.js](https://nextjs.org/)** e **[React](https://react.dev/)** — base da interface web
- **[TypeScript](https://www.typescriptlang.org/)** — JavaScript com tipagem, para reduzir erros
- **[Tailwind CSS](https://tailwindcss.com/)** — estilização visual
- **[React Query](https://tanstack.com/query)** — busca e atualização de dados da API
- **[Zustand](https://zustand.docs.pmnd.rs/)** — gerenciamento de estado global (usuário logado, chat, título)
- **[SheetJS (`xlsx`)](https://sheetjs.com/)** — exportação de listagens para planilhas XLSX
- **[Jest](https://jestjs.io/)** — testes unitários de componentes
- **[Playwright](https://playwright.dev/)** — testes end-to-end (simulam o uso real no navegador)

### Pré-requisitos

Antes de rodar o projeto, você precisa ter instalado:

1. **[Node.js](https://nodejs.org/)** (versão LTS recomendada — 20 ou superior)
2. **[npm](https://www.npmjs.com/)** (já vem com o Node.js)
3. Uma **API backend** rodando e acessível — por padrão em `http://localhost:8080`

> A API **não faz parte deste repositório**. Sem ela, as telas abrem, mas login e as operações não funcionarão.

### Como rodar localmente

**1. Clone o repositório**

```bash
git clone https://github.com/BrunoOliveirac/panel-karma.git
cd panel-karma
```

**2. Instale as dependências**

```bash
npm install
```

**3. (Opcional) Configure a URL da API**

Se a API não estiver em `http://localhost:8080`, crie um arquivo `.env.local` na raiz do projeto:

```env
NEXT_PUBLIC_API_URL=http://endereco-da-sua-api:porta
```

**4. Inicie o servidor de desenvolvimento**

```bash
npm run dev
```

**5. Abra no navegador**

Acesse [http://localhost:3000](http://localhost:3000).

### Scripts disponíveis

| Comando | Descrição |
| ------- | --------- |
| `npm run dev` | Inicia o projeto em modo de desenvolvimento |
| `npm run dev:staging` | Inicia em modo de desenvolvimento carregando `.env.staging` |
| `npm run build` | Gera a versão otimizada para produção |
| `npm run build:staging` | Gera o build usando `.env.staging` |
| `npm run start` | Roda a versão de produção (requer `build` antes) |
| `npm run start:staging` | Roda o build de produção carregando `.env.staging` |
| `npm run lint` | Verifica problemas de código |
| `npm test` | Executa os testes unitários (Jest) |
| `npm run test:e2e` | Executa os testes end-to-end (Playwright) em modo headless |
| `npm run watch:e2e` | Abre a interface do Playwright para rodar testes e2e |

### Testes automatizados

- **Testes unitários:** validam componentes, hooks, helpers e serviços isolados.
- **Testes e2e:** abrem o navegador de verdade e simulam cliques, preenchimento de campos e navegação. Há suites por domínio (auth, clientes, setores, projetos, suportes, membros, perfil, notificações — incluindo desktop notifications —, chamados e acesso por perfil, incluindo chat).

Para os testes e2e, o servidor precisa estar rodando (`npm run dev`) em outro terminal:

```bash
npx playwright test
```

Na primeira execução, instale os navegadores do Playwright:

```bash
npx playwright install
```

### Estrutura resumida

```
panel-karma/
├── src/
│   ├── app/          # Páginas e rotas (App Router)
│   ├── components/   # Layout, UI e componentes globais
│   └── lib/          # Serviços, validações, hooks e utilitários
├── e2e/              # Testes end-to-end (Playwright)
├── messages/         # Traduções (i18n)
└── public/           # Imagens e ícones estáticos
```

As chamadas à API passam por rotas internas (`/api/backend`, `/api/notifications/stream` e `/api/tickets/stream`), que encaminham o token de sessão e o IP do cliente. O chat em tempo real conecta diretamente ao endpoint WebSocket da API (`/ws`) autenticado via ticket de uso único (`/ws/ticket`).

### Observações para recrutadores

- O foco deste repositório é **frontend**: interface, experiência do usuário, validação de formulários, controle de acesso por perfil e testes.
- O escopo é **intencionalmente limitado** — fluxos completos em um projeto de estudo já permitem avaliar organização de código, padrões adotados e qualidade dos testes.
- Os testes automatizados (unitários e e2e) demonstram preocupação com **confiabilidade** e **manutenção** do código.

---

## English

### Contents

- [What is this project?](#what-is-this-project)
- [User types and access](#user-types-and-access)
- [What works today](#what-works-today)
- [Authentication and session](#authentication-and-session)
- [Tech stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [How to run locally](#how-to-run-locally)
- [Available scripts](#available-scripts)
- [Automated tests](#automated-tests)
- [Folder overview](#folder-overview)
- [Notes for recruiters](#notes-for-recruiters)

### What is this project?

**Karma Panel** is a web application that simulates a management dashboard — the kind of system companies use to register and browse internal data.

This repository was built to **practice and showcase** frontend development skills: code organization, forms, searchable paginated lists, authentication, role-based access, internationalization, and automated testing.

> **Note:** this is a study project, not a finished product. Most planned flows (tickets on home, real-time chat, CRM, members, support staff, profile, and notifications) already work end to end; only the **Admin Dashboard** remains a placeholder.

### User types and access

There are four roles. After login, each one lands on a different home screen and can only open the routes allowed for that type:

| Role | Home screen | Role in the system |
| ---- | ----------- | ------------------ |
| **Admin** | `/dashboard` | Manages the support staff |
| **User** | `/home` | Account owner: tracks tickets, uses chat, and manages the CRM and team members |
| **Member** | `/home` | Collaborator linked to a user; tracks tickets, uses chat, and uses the CRM, without managing members |
| **Support** | `/home` | Handles tickets from the shared open queue and chats with users and members |

#### Access matrix

| Feature | Admin | User | Member | Support |
| ------- | :---: | :--: | :----: | :-----: |
| **Profile** | Yes | Yes | Yes | Yes |
| **Notifications** | — | Yes | Yes | Yes |
| **Home (Tickets)** | — | Yes | Yes | Yes |
| **Chat** | — | Yes | Yes | Yes |
| **Support staff** | Yes | — | — | — |
| **Members** | — | Yes | — | — |
| **Clients** | — | Yes | Yes | — |
| **Projects** | — | Yes | Yes | — |
| **Sectors** | — | Yes | Yes | — |
| **Dashboard** | Placeholder | — | — | — |

Login and registration are public. Registration always creates a **User** account.

### What works today

#### All authenticated users

Available to **Admin**, **User**, **Member**, and **Support**:

| Flow | What you can do |
| ---- | --------------- |
| **Profile** | View and update name, email, and password; upload, crop, or remove an avatar |

The app also includes **login**, **registration** (with a live password-strength checklist), **multiple languages** (Brazilian/European Portuguese, English, Spanish, and Romanian), and **light/dark theme**.

#### User, Member, and Support

Shared across **User**, **Member**, and **Support**:

| Flow | What you can do |
| ---- | --------------- |
| **Home (Tickets)** | Live status count cards (open, in progress, resolved, cancelled, and all), paginated list with search (text or `#` code), status and date-range filters, real-time updates via **SSE** (`/api/tickets/stream`), and **XLSX export** (all, current page, or selected). **User** and **Member** open new tickets from the sidebar support button, track their tickets, open the linked chat, and resolve or cancel. **Support** views the shared open queue, accepts tickets (auto-creating the chat), opens the chat, and resolves or cancels tickets |
| **Chat** | Real-time conversations over **WebSocket** with an unread conversations badge in the sidebar, search, and tabs (**Active** and **History** of closed tickets). Supports multiline text, compressed image and audio attachments, message replies, incremental history loading, and synced read state. Includes **ticket chat** (with end-support action) and permanent **direct chat** between linked **User** and **Member** accounts |
| **Notifications** | Notification center with search, tabs (all / unread / read), counts, load more, mark as read (one or all), and delete. The top-bar bell shows the latest items, refreshes in real time (**SSE**), and triggers **OS/browser Desktop Notifications** when receiving chat messages or SSE notifications |

#### Admin

| Flow | What you can do |
| ---- | --------------- |
| **Support staff** | List, search, paginate, create, edit, validate email, activate/deactivate, change password, and delete support users |

#### User

| Flow | What you can do |
| ---- | --------------- |
| **Clients** | Card grid (all / favorites), search, paginate, create and edit (name, email, phone, budget, sector, notes, **avatar and cover upload/crop**), favorite, delete, and **export to XLSX** (all, current page, or selected) |
| **Projects** | List, search, filter by client, paginate, create, edit, activate/deactivate, delete, and **export to XLSX** (all, current page, or selected) |
| **Sectors** | List, search, paginate, create, edit, activate/deactivate, delete, and **export to XLSX** (all, current page, or selected) |
| **Members** | List linked members, search, paginate, create a member, link an existing user by email, manage the member's projects, unlink, and **export to XLSX** (all, current page, or selected) |

#### Member

Same **Clients**, **Projects**, and **Sectors** flows (including XLSX export), plus **Home (Tickets)**, **Chat**, **Profile**, and **Notifications**. Members **cannot** manage other members.

#### Support

Has access to **Home (Tickets)**, **Chat**, **Profile**, and **Notifications**.

#### Screens still in progress

Only **Dashboard (admin)** remains a placeholder in navigation and does not have a complete flow yet.

### Authentication and session

- The token is stored in an **httpOnly** cookie and lasts until **midnight** on the login day.
- After **3 hours of inactivity**, the session ends automatically.
- Logout revokes the token on the API.
- Invalid credentials, locked accounts (too many failed attempts), and **rate limiting (`429`)** are handled in the UI; the internal proxy forwards the client IP (`X-Forwarded-For`) to the API.

### Tech stack

In plain terms, the project uses:

- **[Next.js](https://nextjs.org/)** and **[React](https://react.dev/)** — web UI foundation
- **[TypeScript](https://www.typescriptlang.org/)** — typed JavaScript for fewer runtime errors
- **[Tailwind CSS](https://tailwindcss.com/)** — visual styling
- **[React Query](https://tanstack.com/query)** — fetching and updating API data
- **[Zustand](https://zustand.docs.pmnd.rs/)** — global state management (logged user, chat, page title)
- **[SheetJS (`xlsx`)](https://sheetjs.com/)** — XLSX spreadsheet exports
- **[Jest](https://jestjs.io/)** — unit tests for components
- **[Playwright](https://playwright.dev/)** — end-to-end tests (real browser automation)

### Prerequisites

Before running the project, you need:

1. **[Node.js](https://nodejs.org/)** (LTS recommended — version 20 or newer)
2. **[npm](https://www.npmjs.com/)** (bundled with Node.js)
3. A **backend API** up and running — by default at `http://localhost:8080`

> The API is **not included in this repository**. Without it, pages load but login and operations will not work.

### How to run locally

**1. Clone the repository**

```bash
git clone https://github.com/BrunoOliveirac/panel-karma.git
cd panel-karma
```

**2. Install dependencies**

```bash
npm install
```

**3. (Optional) Set the API URL**

If the API is not at `http://localhost:8080`, create a `.env.local` file at the project root:

```env
NEXT_PUBLIC_API_URL=http://your-api-host:port
```

**4. Start the development server**

```bash
npm run dev
```

**5. Open in your browser**

Visit [http://localhost:3000](http://localhost:3000).

### Available scripts

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Starts the app in development mode |
| `npm run dev:staging` | Starts development mode loading `.env.staging` |
| `npm run build` | Builds the optimized production bundle |
| `npm run build:staging` | Builds using `.env.staging` |
| `npm run start` | Runs the production build (run `build` first) |
| `npm run start:staging` | Runs the production build loading `.env.staging` |
| `npm run lint` | Checks code quality |
| `npm test` | Runs unit tests (Jest) |
| `npm run test:e2e` | Runs end-to-end tests (Playwright) headlessly |
| `npm run watch:e2e` | Opens the Playwright UI for e2e tests |

### Automated tests

- **Unit tests:** validate isolated components, hooks, helpers, and services.
- **E2e tests:** open a real browser and simulate clicks, form input, and navigation. Suites are grouped by domain (auth, clients, sectors, projects, supports, members, profile, notifications — including desktop notifications —, tickets, and role-based access including chat).

For e2e tests, the dev server must be running (`npm run dev`) in another terminal:

```bash
npx playwright test
```

On first run, install Playwright browsers:

```bash
npx playwright install
```

### Folder overview

```
panel-karma/
├── src/
│   ├── app/          # Pages and routes (App Router)
│   ├── components/   # Layout, UI, and global components
│   └── lib/          # Services, validators, hooks, and utilities
├── e2e/              # End-to-end tests (Playwright)
├── messages/         # Translations (i18n)
└── public/           # Static images and icons
```

API calls go through internal routes (`/api/backend`, `/api/notifications/stream`, and `/api/tickets/stream`), which forward the session token and client IP. Real-time chat connects directly to the API's WebSocket endpoint (`/ws`) authenticated via a single-use ticket (`/ws/ticket`).

### Notes for recruiters

- This repository focuses on **frontend**: UI, user experience, form validation, role-based access, and testing.
- The scope is **intentionally limited** — complete flows in a study project are enough to assess code organization, patterns, and test quality.
- Automated tests (unit and e2e) show attention to **reliability** and **maintainability**.

---

## Licença

Projeto de estudo — consulte o autor para uso e referência.
