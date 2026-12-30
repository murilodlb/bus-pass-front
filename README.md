# Bus Pass - Frontend

O **Bus Pass** é um sistema de gerenciamento de viagens e passe livre para estudantes e usuários da prefeitura. Este repositório contém o frontend da aplicação, construído com foco em performance, responsividade e uma excelente experiência de usuário (UX).

> Link do backend: `https://github.com/MarceloJoao/bus-pass`

## Tecnologias Utilizadas

* **Framework:** [Next.js](https://nextjs.org/) (App Router)
* **Biblioteca UI:** [React](https://react.dev/)
* **Linguagem:** [TypeScript](https://www.typescriptlang.org/)
* **Estilização:** [Tailwind CSS v4](https://tailwindcss.com/)
* **Requisições HTTP:** [Axios](https://axios-http.com/)

## Funcionalidades Atuais

### Navegação e Layout
* **Sidebar Responsiva:** Menu lateral retrátil com comportamento adaptativo para mobile e desktop. Inclui fechamento automático ao clicar fora (Click Outside) ou ao selecionar um link.
* **Navegação Universal:** Componente de `BackButton` integrado ao layout principal para facilitar a navegação profunda.
* **Tema Customizado:** Paleta de cores exclusiva (Brand Yellow, Dark Slate, Indigo Actions) configurada globalmente via Tailwind.

### Gestão de Viagens (Admin & Usuário)
* **Listagem de Viagens (Grid):** Exibição de viagens em cards responsivos (`TripsGrid`), com altura e largura padronizadas.
* **Filtro em Tempo Real:** Barra de pesquisa (`SearchInput`) que filtra a lista instantaneamente pelo nome da origem ou destino.
* **Criação e Edição:** Formulário dinâmico (`TripForm`) com validação de estado, suporte a `datetime-local` e select de tipos (Prefeitura/Empresa).
* **Exclusão Segura:** Modal de confirmação customizado (com efeito de desfoque e design limpo) para evitar exclusões acidentais, integrado ao método `DELETE` da API.

### Gestão de Documentos (Em Desenvolvimento)
* Tipagem base e Enums (`DocumentStatus`) já estruturados.
* Serviços HTTP mapeados para integração com o backend (Aprovação, Reprovação, Criação e Listagem).

## Estrutura de Pastas Principal

```text
bus-pass-front/
├── .github/
│   └── workflows/
│       └── ci.yml                # Pipeline de CI (typecheck, lint, testes e build)
├── app/                          # Rotas do Next.js (App Router)
│   ├── about/                    # Página institucional e FAQ (/about)
│   ├── admin/                    # Painel da secretaria (/admin)
│   │   └── trips/                # Gestão administrativa de viagens (lista, nova, detalhe, edição)
│   ├── documents/                # Gestão de documentos do estudante (lista, envio e reenvio)
│   ├── home/                     # Painel do estudante e carteirinha digital (/home)
│   ├── login/                    # Tela de entrada (/login)
│   ├── trips/                    # Consulta de viagens e detalhes (/trips, /trips/[id])
│   ├── user/                     # Perfil do estudante e cadastro (/user, /user/sign-up)
│   ├── verify/[token]/           # Validação pública do QR Code da carteirinha (/verify/[token])
│   ├── globals.css               # Tokens de tema (claro/escuro), Inter e Tailwind v4
│   ├── icon.svg                  # Ícone da aplicação (ônibus amarelo)
│   ├── layout.tsx                # Layout raiz com ThemeProvider, fonte Inter e AppShell
│   └── page.tsx                  # Landing page pública (/)
├── components/                   # Componentes reutilizáveis de UI e formulários
│   ├── AdminDashboardView.tsx
│   ├── AppShell.tsx
│   ├── AuthCardShell.tsx
│   ├── BackButton.tsx
│   ├── BrandLogo.tsx
│   ├── ConfirmActionModal.tsx
│   ├── DigitalPassModal.tsx
│   ├── DocumentForm.tsx
│   ├── FaqAccordion.tsx
│   ├── LoadingSpinner.tsx
│   ├── PasswordInput.tsx
│   ├── SearchInput.tsx
│   ├── Sidebar.tsx
│   ├── ThemeProvider.tsx
│   ├── ThemeToggle.tsx
│   ├── TripDetails.tsx
│   ├── TripForm.tsx
│   ├── TripsGrid.tsx
│   └── UserProfileView.tsx
├── lib/                          # Regras de negócio puras, validadores e formatadores
│   ├── about.ts
│   ├── admin.ts
│   ├── api-errors.ts
│   ├── credentials.ts
│   ├── documents.ts
│   ├── home.ts
│   ├── landing.ts
│   ├── navigation.ts
│   ├── session.ts
│   ├── theme.ts
│   └── user.ts
├── public/
│   └── images/
│       └── landing.jpeg          # Imagem de fundo da landing page
├── services/                     # Integração HTTP com a API Spring Boot (Axios)
│   ├── api.ts                    # Instância configurada do Axios (com suporte a FormData)
│   ├── credentials.ts            # Carteirinha digital e validação por token
│   ├── documents.ts              # Upload, listagem, aprovação e rejeição de documentos
│   ├── trips.ts                  # CRUD de viagens
│   └── users.ts                  # Usuários, perfil estudantil e atualização de telefone
├── tests/                        # Suíte de testes unitários (node:test)
│   ├── helpers/render.mjs
│   └── *.test.mjs
└── types/                        # Interfaces e tipos TypeScript
    ├── about.ts
    ├── admin.ts
    ├── credential.ts
    ├── document.ts
    ├── form.ts
    ├── home.ts
    ├── landing.ts
    ├── trip.ts
    └── user.ts
```

## Como Executar o Projeto Localmente

1. **Clone o repositório:**
```bash
git clone git@github.com:MuriloBarros304/bus-pass-front.git
cd bus-pass-front

```


2. **Instale as dependências:**
```bash
npm install
# ou
yarn install

```


3. **Configure as variáveis de ambiente:**
* Crie um arquivo `.env.local` na raiz do projeto.
* Adicione a URL do seu backend Spring Boot (ex: `NEXT_PUBLIC_API_URL=http://localhost:8080`). *(Ajuste conforme sua configuração no `api.ts`)*.


4. **Inicie o servidor de desenvolvimento:**
```bash
npm run dev
# ou
yarn dev

```


5. **Acesse a aplicação:**
Abra [http://localhost:3000](https://www.google.com/search?q=http://localhost:3000) no seu navegador.

## Backend
 Se quiser executar o frontend juntamente com o backend, que também está em desenvolvimento, clone o repositório da API Spring Boot
```bash
git clone git@github.com:MarceloJoao/bus-pass.git
```
