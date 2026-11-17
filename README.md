# Passo Raro — E-commerce de Calçados e Sneakers Colecionáveis

Projeto da disciplina de Engenharia de Software (UNIFEI). Frontend completo (React + TypeScript + Vite + Tailwind)
que coordena todos os fluxos do sistema, com um **backend simulado** no navegador.

> A especificação completa (requisitos, regras de negócio, casos de uso, modelo de domínio, rotas, contrato de API,
> decisões sobre inconsistências do material e plano de testes) está em **[ESPECIFICACAO.md](./ESPECIFICACAO.md)**.

## Executar

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 19 testes das regras críticas
npm run build
```

## Contas de demonstração

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@passoraro.com | Admin@123 |
| Funcionário | funcionario@passoraro.com | Func@1234 |
| Cliente verificado | cliente@passoraro.com | Cliente@123 |
| Cliente verificado 2 | cliente2@passoraro.com | Cliente@123 |
| Cliente não verificado | novo@passoraro.com | Cliente@123 |

Cartões de teste no gateway simulado: `4111 1111 1111 1111` (aprova) · `4000 0000 0000 0002` (recusa).

## O que está implementado

| Requisito | Onde |
|---|---|
| RF01 Cadastro de calçados (novo/colecionável, fotos, escala de desgaste, cronômetro de 3 min) | `/admin/produtos/novo` |
| RF02 Login/cadastro, 5 tentativas/min, senha com hash+salt, maioridade | `/login`, `/cadastro` |
| RF03/RF04 Catálogo livre com filtros (marca, linha, data, tamanho, condição, preço) e ordenação | `/`, `/produto/:id` |
| RN01 Reserva exclusiva de 15 min com bloqueio atômico entre abas e mensagem de conflito | carrinho/checkout |
| RN02/RN03 Fotos de palmilha/solado/lateral + consentimento obrigatório | cadastro / checkout |
| RF09 Verificação por SMS (simulado) e documento | `/verificacao` |
| Pagamento terceirizado simulado | `/gateway/pagamento/:id` |
| RF10–RF13 Estoque, histórico do par, pedidos, usuários, painel | `/admin/*` |

## Testar a concorrência (dois clientes)

A sessão é por **aba** e os dados da loja são compartilhados entre abas. Abra duas abas, entre como `cliente` numa e
`cliente2` na outra, e tente colocar o mesmo colecionável no carrinho nas duas. No painel admin há a opção
**"Reserva curta (1 minuto)"** para testar a expiração rapidamente.

## Arquitetura

```
pages/ → context/ + hooks/ → services/ (backend simulado) → db (localStorage) + imageStore (IndexedDB)
```

Para ligar a um backend real, reimplemente `src/services/*` chamando os endpoints de `ESPECIFICACAO.md §17`;
as telas não precisam mudar.
