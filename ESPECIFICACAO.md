# Passo Raro — Especificação Completa do Sistema

> E-commerce de calçados novos e revenda de sneakers colecionáveis (peças únicas).
> Documento consolidado a partir dos Laboratórios 01–04 (Antônio Augusto de Freitas e Silva — R.A. 2024014533).
> Objetivo: permitir que qualquer equipe construa o projeto **do zero** sem consultar o material original.

---

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Fontes e rastreabilidade do material](#2-fontes-e-rastreabilidade-do-material)
3. [Atores e perfis de acesso](#3-atores-e-perfis-de-acesso)
4. [Glossário](#4-glossário)
5. [Requisitos funcionais](#5-requisitos-funcionais)
6. [Requisitos não funcionais](#6-requisitos-não-funcionais)
7. [Requisito externo](#7-requisito-externo)
8. [Regras de negócio](#8-regras-de-negócio)
9. [Restrições — o que o sistema NÃO deve fazer](#9-restrições--o-que-o-sistema-não-deve-fazer)
10. [Inconsistências do material e decisões tomadas](#10-inconsistências-do-material-e-decisões-tomadas)
11. [Casos de uso detalhados](#11-casos-de-uso-detalhados)
12. [Modelo de domínio](#12-modelo-de-domínio)
13. [Máquinas de estado](#13-máquinas-de-estado)
14. [Arquitetura](#14-arquitetura)
15. [Estrutura de pastas](#15-estrutura-de-pastas)
16. [Rotas e telas](#16-rotas-e-telas)
17. [Contrato de API (backend futuro)](#17-contrato-de-api-backend-futuro)
18. [Validações](#18-validações)
19. [Mensagens padronizadas do sistema](#19-mensagens-padronizadas-do-sistema)
20. [Segurança](#20-segurança)
21. [Processo, equipe e backlog](#21-processo-equipe-e-backlog)
22. [Critérios de aceite e plano de testes](#22-critérios-de-aceite-e-plano-de-testes)
23. [Matriz de rastreabilidade completa](#23-matriz-de-rastreabilidade-completa)
24. [Como executar](#24-como-executar)

---

## 1. Visão geral

| Item | Descrição |
|---|---|
| **Produto** | Loja online focada **exclusivamente em calçados**. |
| **Linhas de venda** | (a) **Sapatos novos** — principal volume, estoque por tamanho; (b) **Sneakers usados/colecionáveis** — peças raras, de alto valor agregado, normalmente **unidade única**. |
| **Problema central** | Catalogar o **histórico individual de cada par** e gerenciar a venda de itens únicos evitando **venda duplicada** do mesmo par. |
| **Diferenciais** | Escala padronizada de desgaste, fotos obrigatórias de palmilha/solado/lateral, consentimento formal do estado físico, reserva exclusiva de 15 minutos, validação de identidade (CPF × nascimento, SMS, documento), bloqueio de menores de 18 anos. |
| **Escopo desta entrega** | **Frontend completo** (SPA) que coordena todos os fluxos. O backend é **simulado** por uma camada de serviços com persistência no navegador, desenhada para ser trocada por uma API REST real sem alterar telas (ver §14 e §17). |

---

## 2. Fontes e rastreabilidade do material

| Lab | Conteúdo | Uso neste documento |
|---|---|---|
| **Lab01** | Entrevista desenvolvedor × usuário (elicitação). | Visão, atributos do produto, navegação livre, filtros/ordenação, login para carrinho, bloqueio de itens únicos, restrições. |
| **Lab02** | RF01, RF02, RNFs, requisito externo, RN01–RN03, matriz de rastreabilidade, 3 cenários robustos. | §5–§8, §11. |
| **Lab03** | Diagrama de casos de uso (Cliente, Administrador) e **Modelo de Contexto** (Cliente, Administrador, Funcionário, Sistema de Pagamento, Serviço de Validação de Identidade). | §3, §11, §14 (integrações). |
| **Lab04** | Processo ágil (Sprints de 4 semanas), equipe, entregas e tabela de tarefas. | §21. |

### 2.1 Diagrama de casos de uso (Lab03)

```
Cliente ──> Visualizar Fotos do Tênis
Cliente ──> Adicionar ao Carrinho
Cliente ──> Autenticar no Sistema
Cliente ──> Cadastrar Conta
Cliente ──> Navegar e Filtrar Produtos
Finalizar Compra ──<<include>>──> Autenticar no Sistema
Confirmar Estado de Desgaste ──<<extend>>──> Finalizar Compra
Administrador ──> Autenticar no Sistema
Administrador ──> Cadastrar Calçados
Administrador ──> Gerenciar Estoque e Produtos
```

### 2.2 Modelo de contexto (Lab03)

| Entidade externa | Entrada no sistema | Saída do sistema |
|---|---|---|
| Cliente | Observa e seleciona produtos | Informações do catálogo |
| Administrador | Cadastra e administra produtos, pedidos e usuários | Dados de produtos, pedidos e relatórios |
| Funcionário | Separa, atualiza e acompanha pedidos | Pedidos e informações operacionais |
| Sistema de Pagamento | Retorna autorização ou recusa | Dados da transação para pagamento |
| Serviço de Validação de Identidade | Retorna identidade validada ou não validada | Dados para validação |

---

## 3. Atores e perfis de acesso

| Perfil | Código | Pode | Não pode |
|---|---|---|---|
| **Visitante** | — | Navegar, filtrar, ordenar, ver detalhes e fotos. | Adicionar ao carrinho, reservar, comprar (é redirecionado ao login). |
| **Cliente** | `cliente` | Tudo do visitante + carrinho, checkout, pedidos, verificação de identidade. | Acessar qualquer tela administrativa ou de cadastro/edição de produtos (**em nenhuma hipótese**). |
| **Funcionário** | `funcionario` | Painel operacional: listar pedidos, separar, atualizar status (em separação → enviado → entregue). Visualizar produtos. | Cadastrar/editar produtos, gerenciar usuários. |
| **Administrador** | `admin` | Tudo: cadastrar/editar/inativar produtos, gerenciar estoque, ver histórico de cada par, pedidos, usuários e relatórios. | Comprar como cliente (contas administrativas não compram). |
| **Sistema de Pagamento** | externo | Autorizar/recusar transação e devolver nº do pedido. | — |
| **Serviço de Validação de Identidade** | externo | Validar CPF × data de nascimento, SMS e documento oficial. | — |

A interface exibida é determinada pelo perfil obtido no login (RNF RF01.i).

---

## 4. Glossário

| Termo | Significado |
|---|---|
| **Par / Peça** | Registro individual de um calçado. Para colecionáveis, 1 registro = 1 par físico. |
| **Linha de lançamento** | Família/coleção do modelo (ex.: "Air Jordan 1", "Yeezy Boost 350"). |
| **Tamanho da forma** | Como o modelo calça em relação à numeração: `pequena`, `normal`, `grande`. |
| **Estado de conservação / estado físico** | Descrição textual das condições do par + grau na escala de desgaste. |
| **Escala de desgaste** | Escala padronizada do mercado de sneakers (ver RN02). |
| **DS** | *Deadstock* — nunca usado, com caixa/etiquetas originais. |
| **VNDS** | *Very Near Deadstock* — usado 1–2 vezes, sem marcas visíveis. |
| **Reserva** | Exclusividade temporária (15 min) de um item único para um cliente (RN01). |
| **Consentimento** | Caixa de seleção obrigatória declarando ciência do estado de conservação (RN03). |

---

## 5. Requisitos funcionais

Os RF01 e RF02 são do Lab02. Os demais foram **derivados** do Lab01/Lab03 (a entrevista e o diagrama descrevem funcionalidades que não receberam numeração formal).

| ID | Nome | Descrição | Origem | Sprint |
|---|---|---|---|---|
| **RF01** | Cadastro detalhado de calçados | Funcionário/administrador acessa tela de cadastro que se adapta a **novo** ou **usado/colecionável**. Obrigatórios: tamanho da forma, tamanho(s), ano de lançamento, linha, data de lançamento, marca, estado de conservação, quantidade, preço e fotos (mín. 3; ver §10). | Lab02 | 1 |
| **RF02** | Autenticação de usuário | Login obrigatório (e-mail + senha) para adicionar ao carrinho ou comprar. Cadastro exige CPF, telefone, nome, e-mail, senha (+ data de nascimento, ver §10). | Lab02 | 1 |
| **RF03** | Navegação e filtro do catálogo | Navegação **sem login**. Filtros: marca, linha de lançamento, data de lançamento, tamanho (+ condição). Ordenação: preço (crescente/decrescente) e mais vendidos. | Lab01, Lab03 | 1 |
| **RF04** | Visualizar fotos do tênis | Galeria de alta resolução com zoom, legendas por ângulo (palmilha, solado, lateral…). | Lab03 | 1 |
| **RF05** | Carrinho de compras | Adicionar/remover itens, escolher tamanho (novos), quantidade (novos), ver totais. Carrinho vinculado **somente** ao usuário logado. | Lab01, Lab03 | 1 |
| **RF06** | Reserva de item único | Ao colocar item único no carrinho/checkout, criar reserva exclusiva de 15 min (RN01). | Lab02 | 2 |
| **RF07** | Finalizar compra | Checkout: reserva → confirmação de desgaste (itens usados) → endereço → resumo → pagamento externo → confirmação com nº do pedido. | Lab02 UC-c | 2 |
| **RF08** | Confirmar estado de desgaste | Exibir fotos + grau + descrição e exigir consentimento (RN03). `<<extend>>` de Finalizar Compra. | Lab02, Lab03 | 2 |
| **RF09** | Validação de identidade | CPF × data de nascimento, verificação de telefone por SMS e envio de documento oficial para validação automática. | Lab02 RNF | 2 |
| **RF10** | Gerenciar estoque e produtos | Listar, editar, inativar/reativar, ajustar quantidade, ver **histórico individual de cada par**. | Lab01, Lab03 | 1 |
| **RF11** | Gestão operacional de pedidos | Funcionário separa, atualiza e acompanha pedidos. | Lab03 contexto | 2 |
| **RF12** | Relatórios administrativos | Painel com indicadores: vendas, receita, itens reservados, estoque baixo, pedidos por status. | Lab03 contexto | 2 |
| **RF13** | Gestão de usuários | Administrador lista usuários, perfis e status de verificação. | Lab03 contexto | 2 |
| **RF14** | Meus pedidos | Cliente acompanha seus pedidos e status. | Derivado | 2 |
| **RF15** | Comprar agora com redirecionamento | Visitante que clica em "Comprar" vai ao login e, após autenticar, o produto é inserido no carrinho automaticamente e a compra prossegue. | Lab02 UC-b alt. | 1 |

---

## 6. Requisitos não funcionais

| ID | Categoria | Requisito | Métrica / Critério | Origem |
|---|---|---|---|---|
| **RNF01** | Segurança e controle de acesso | Interface específica por perfil; admin tem tela de controle de produtos. | Rotas `/admin/*` exigem papel `admin`/`funcionario`; cliente recebe 403. | Lab02 RF01.i |
| **RNF02** | Desempenho no upload | Fotos em alta resolução, conectadas e **comprimidas em ≤ 1 min**. | Compressão no cliente (canvas → JPEG/WebP, lado maior ≤ 2000 px, q≈0.85). Tempo medido e exibido; > 60 s aborta. | Lab02 RF01.ii |
| **RNF03** | Integridade e validação de fotos | Estrutura de validação de fotos com critérios por condição (novo/usado). | Resolução mínima 800×800, formatos JPEG/PNG/WebP, ≤ 15 MB, ângulos obrigatórios para usados. | Lab02 RF01.iii |
| **RNF04** | Usabilidade do cadastro | Cadastro de cada sapato em **≤ 3 min**. | Autocomplete de marca/linha, "duplicar produto", lembrar últimos valores; cronômetro visível no formulário. | Lab02 RF01.iv |
| **RNF05** | Armazenamento seguro | Cadastro do usuário armazenado de forma criptografada; nada de dados do usuário na URL; carrinho vinculado ao login. | Senha com hash SHA-256 + salt (backend real: bcrypt/argon2). Sessão por token opaco. | Lab02 RF02.i |
| **RNF06** | Proteção contra excesso de requisições | Máx. **5 tentativas de login por minuto**. | Janela deslizante de 60 s por e-mail; 6ª tentativa bloqueada com contagem regressiva. | Lab02 RF02.ii |
| **RNF07** | Desempenho da autenticação | Validação + abertura de sessão **< 1 s** em condições normais. | Tempo medido em cada login (log de métrica). | Lab02 RF02.iii |
| **RNF08** | Confirmação de identidade | CPF × nascimento, SMS e documento oficial automático. | Ver RF09. | Lab02 RF02.iv |
| **RNF09** | Responsividade | Interface usável de 360 px a desktop. | Layout mobile-first. | Lab04 (papel do designer) |
| **RNF10** | Concorrência | Duas reservas simultâneas do mesmo par único nunca podem ser concedidas. | Operação atômica (Web Locks API no front; transação/`SELECT … FOR UPDATE` no backend). | Lab02 RN01, Lab04 bug |
| **RNF11** | Acessibilidade | Labels em todos os campos, foco visível, contraste AA, navegação por teclado. | — | Boas práticas |

---

## 7. Requisito externo

**RE01 — Maioridade:** o sistema deve **restringir o cadastro e a compra** de usuários menores de 18 anos, cumprindo exigências para transações financeiras pela internet. Validado no cadastro (data de nascimento) **e** novamente no checkout.

---

## 8. Regras de negócio

### RN01 — Bloqueio de estoque (reserva de 15 minutos)
- Calçados **usados/colecionáveis** são **itens únicos** no inventário (quantidade = 1).
- Quando o cliente coloca o item no carrinho **ou** inicia o checkout, ganha **exclusividade**: o item fica **indisponível no catálogo** por **15 minutos** ou até a compra ser finalizada.
- Expirado o prazo sem pagamento, a reserva é liberada, o item volta ao catálogo e o cliente é avisado de que deve **reiniciar o processo do início**.
- A reserva **não é renovável** pelo mesmo cliente enquanto ativa (evita "segurar" o item indefinidamente). Após expirar, o cliente pode tentar reservar novamente se o item estiver livre.
- Tentativa de reservar item já reservado por outro cliente → **mensagem de conflito** (§19, `MSG-CONFLITO`).
- Após pagamento aprovado: item passa a **vendido** e some do catálogo permanentemente.

### RN02 — Classificação obrigatória de desgaste
Ao cadastrar um colecionável, é obrigatório:
1. Selecionar o grau na escala padronizada:

| Grau | Nome | Critério |
|---|---|---|
| `DS` | Deadstock | Nunca usado, caixa e etiquetas originais. |
| `VNDS` | Very Near Deadstock | Usado 1–2 vezes, sem marcas visíveis. |
| `9` | 9/10 | Desgaste mínimo; leves sinais no solado. |
| `8` | 8/10 | Vincos leves no cabedal; solado com desgaste leve. |
| `7` | 7/10 | Vincos visíveis; desgaste moderado no solado e palmilha. |
| `6` | 6/10 ou menos | Desgaste acentuado; marcas, descoloração ou reparos. |

2. Enviar fotos **obrigatórias** marcadas como **palmilha**, **solado** e **lateral**.
3. Descrever o estado físico (texto livre, mín. 20 caracteres).

### RN03 — Consentimento do estado de conservação
O cliente deve **marcar uma caixa de seleção** declarando ciência do estado de conservação (fotos + grau + descrição) antes de prosseguir ao pagamento de qualquer item colecionável. Objetivo: impedir golpes/estornos injustos. O consentimento é **registrado no pedido** (data/hora, item, grau exibido).

### RN04 — Estoque de itens novos (derivada)
Itens novos possuem estoque **por tamanho**. Não é possível adicionar ao carrinho quantidade maior que o estoque. O estoque é revalidado e decrementado na confirmação do pagamento; se faltar, a compra é recusada.

### RN05 — Verificação de identidade para comprar (derivada de RNF08/RE01)
Somente clientes com status `verificado` (CPF × nascimento OK, telefone confirmado por SMS e documento aprovado) e com **18 anos ou mais** podem concluir a compra. Navegar e montar carrinho é permitido antes da verificação.

### RN06 — Histórico do par (derivada do Lab01)
Todo evento relevante de um produto gera uma entrada imutável no histórico: cadastro, edição (campos alterados), ajuste de estoque, reserva, liberação/expiração de reserva, venda (nº do pedido), inativação/reativação.

### RN07 — Data de lançamento (Lab02 UC-a exceção)
A data de lançamento **não pode ser posterior à data atual**. O ano de lançamento deve coincidir com o ano da data.

---

## 9. Restrições — o que o sistema NÃO deve fazer

(Lab01, "Há alguma coisa que o sistema não deve realizar de maneira nenhuma?")

1. **Não** permitir que usuários não autenticados reservem ou comprem produtos.
2. **Não** permitir compra de itens já vendidos ou fora de estoque.
3. **Não** permitir que o cliente avance ao pagamento sem ver e confirmar o resumo do estado físico e do nível de desgaste (itens usados).
4. **Não** expor dados do usuário na URL.
5. **Não** permitir, em nenhuma hipótese, que cliente acesse cadastro/edição de produtos.
6. **Não** permitir cadastro/compra de menores de 18 anos.

---

## 10. Inconsistências do material e decisões tomadas

| # | Inconsistência | Decisão |
|---|---|---|
| D1 | RF01 exige **mín. 3 fotos**; RNF RF01.ii fala em **mín. 5 fotos**. | **Novos: mín. 3 fotos. Colecionáveis: mín. 5 fotos**, das quais palmilha, solado e lateral são obrigatórias (atende RF01, RNF e RN02). |
| D2 | A matriz de rastreabilidade do Lab02 associa a fala sobre navegação/filtros ao RF02 (Autenticação). | Criado **RF03 – Navegação e filtro**; a fala é rastreada para RF03 (§23). |
| D3 | RN03 diz que o consentimento ocorre "no cadastro"; o UC-c o coloca no **checkout**. | Consentimento no **checkout** (momento da compra), conforme UC-c e Lab01. |
| D4 | RNF de identidade exige **data de nascimento**, mas ela não consta na lista de dados de cadastro do RF02. | Data de nascimento passa a ser **campo obrigatório** do cadastro. |
| D5 | RN01 bloqueia "ao passar ao carrinho ou na etapa de compra"; UC-c bloqueia em "Finalizar Pedido". | Reserva criada **ao adicionar ao carrinho**; se não existir/expirou, é (re)criada ao clicar em **Finalizar Pedido**. |
| D6 | Funcionário aparece no modelo de contexto e no RF01, mas não no diagrama de casos de uso. | Criado perfil `funcionario` com escopo operacional (pedidos). Cadastro de produtos fica com `admin` (decisão de segurança; configurável). |
| D7 | "Ordenar por mais vendidos" requer contagem de vendas. | Campo `vendidos` no produto, incrementado a cada pedido pago. |
| D8 | "Tamanhos disponíveis" (Lab01) × "tamanho" (Lab02). | Novos: lista de tamanhos com quantidade por tamanho. Colecionáveis: um único tamanho, quantidade 1. |
| D9 | Item reservado: "indisponível no catálogo". | Por padrão, reservados por outros e vendidos ficam **ocultos**; filtro "Mostrar indisponíveis" os exibe com selo e sem botão de compra. |

---

## 11. Casos de uso detalhados

### UC01 — Cadastrar calçado (RF01) — *Lab02 cenário a*
- **Ator:** Administrador. **Pré-condição:** autenticado com privilégio de administrador.
- **Fluxo principal:**
  1. Acessa a área exclusiva e clica em **"Cadastrar Produto"**.
  2. Seleciona o **tipo** (Novo / Usado-Colecionável). O formulário se adapta.
  3. Preenche os campos obrigatórios.
  4. Anexa as fotos obrigatórias em alta resolução (compressão automática ≤ 1 min).
  5. Informa preço e quantidade (novo: por tamanho; colecionável: fixo 1).
  6. Clica em **"Finalizar Cadastro"**.
  7. Sistema valida e exibe confirmação; entrada "Cadastrado" no histórico.
- **Alternativa (passo 2):** formulário muda conforme o tipo (colecionável exibe escala de desgaste, ângulos obrigatórios, descrição do estado físico).
- **Exceções:** `Dados ausentes` → bloqueia e destaca campos; `Imagem insuficiente` → bloqueia publicação; `Data de lançamento inválida` (futura) → recusa.

### UC02 — Autenticar no sistema (RF02) — *Lab02 cenário b*
- **Ator:** Cliente (também Admin/Funcionário). **Pré-condição:** conta registrada.
- **Fluxo principal:** 1) Preenche e-mail e senha; 2) clica em **"Entrar"**; 3) sistema valida contra base criptografada; 4) gera sessão e **redireciona para onde estava**.
- **Alternativa — Redirecionamento por tentativa de compra:** ao clicar em "Comprar", é obrigado a logar; após login o produto é inserido automaticamente no carrinho e a compra prossegue.
- **Exceções:** `Credenciais incorretas` → sessão não estabelecida (mensagem genérica, sem revelar se o e-mail existe); `Bloqueio por excesso de tentativas` → 5 tentativas/min; aguardar.

### UC03 — Cadastrar conta (RF02, RF09, RE01)
1. Informa nome, CPF, data de nascimento, telefone, e-mail, senha e confirmação.
2. Sistema valida CPF (dígitos verificadores, unicidade), idade ≥ 18, e-mail único, força da senha.
3. Conta criada com status `pendente_sms`; sessão aberta.
4. Envio de código SMS (6 dígitos, validade 5 min, máx. 3 reenvios). Cliente digita o código → `pendente_documento`.
5. Cliente envia foto do documento oficial (RG/CNH). Serviço de validação compara CPF × nascimento e documento → `verificado` ou `rejeitado`.
- **Exceções:** menor de 18 → cadastro recusado (`MSG-MENOR`); CPF inválido/duplicado; código SMS incorreto (máx. 5 tentativas) ou expirado.

### UC04 — Navegar e filtrar produtos (RF03, RF04)
Visitante abre catálogo, aplica filtros (marca, linha, data/ano de lançamento, tamanho, condição, faixa de preço), ordena (preço ↑/↓, mais vendidos, mais recentes), abre detalhe e galeria. Filtros refletidos na query string (somente filtros — nunca dados do usuário).

### UC05 — Adicionar ao carrinho (RF05, RF06)
1. Escolhe tamanho (novo) e clica em **"Adicionar ao carrinho"**. 2. Se não autenticado → UC02 com intenção salva. 3. Novo: valida estoque do tamanho. Colecionável: tenta **reserva atômica** (RN01). 4. Exibe contador da reserva.
- **Exceções:** `MSG-CONFLITO`; item vendido/sem estoque → `MSG-INDISPONIVEL`; admin/funcionário não compram.

### UC06 — Finalizar compra de calçado com quantidade 1 (RF07, RF08) — *Lab02 cenário c*
- **Atores:** Cliente, Mecanismo de Pagamento. **Pré-condição:** autenticado, verificado, com calçado único no carrinho.
1. Acessa carrinho e clica em **"Finalizar Pedido"**.
2. Sistema garante a **reserva** (15 min ou até a conclusão).
3. Apresenta **fotos e grau de desgaste** do produto.
4. Cliente **marca o consentimento**.
5. Informa **endereço de entrega**.
6. Clica em **"Ir para pagamento"**.
7. Sistema redireciona para **ambiente de pagamento terceirizado**.
8. Pagamento aprovado → retorna com **número do pedido**.
9. Sistema marca o produto como **vendido/indisponível** e registra no histórico.
- **Alternativa (passo 3):** produto novo → não exige consentimento.
- **Exceções:** `Falta de consentimento` → `MSG-CONSENTIMENTO`; `Expiração da reserva` → `MSG-EXPIRADO`, recomeçar; `Conflito de concorrência` → `MSG-CONFLITO`; pagamento recusado → volta ao resumo, reserva mantida até expirar.

### UC07 — Gerenciar estoque e produtos (RF10)
Admin lista produtos (busca, filtros por tipo/status), edita, ajusta estoque por tamanho, inativa/reativa, duplica, visualiza histórico do par. Colecionável vendido não pode ser reativado nem ter estoque alterado.

### UC08 — Operar pedidos (RF11)
Funcionário/Admin lista pedidos por status e avança: `pago → em_separacao → enviado → entregue`. Cada mudança registra data e responsável.

---

## 12. Modelo de domínio

```ts
type Role = 'cliente' | 'funcionario' | 'admin';
type VerificationStatus = 'pendente_sms' | 'pendente_documento' | 'em_analise' | 'verificado' | 'rejeitado';

interface User {
  id: string;
  nome: string;
  email: string;            // único, minúsculo
  cpf: string;              // 11 dígitos, único
  dataNascimento: string;   // ISO yyyy-mm-dd
  telefone: string;         // 10–11 dígitos
  role: Role;
  passwordHash: string;     // nunca a senha em texto
  salt: string;
  verificacao: { status: VerificationStatus; telefoneVerificadoEm?: string; documentoValidadoEm?: string; motivoRejeicao?: string };
  criadoEm: string;
}

type ProductKind = 'novo' | 'colecionavel';
type WearGrade = 'DS' | 'VNDS' | '9' | '8' | '7' | '6';
type ShapeFit = 'pequena' | 'normal' | 'grande';
type ProductStatus = 'ativo' | 'inativo' | 'vendido';
type PhotoAngle = 'lateral' | 'lateral_interna' | 'frontal' | 'traseira' | 'superior' | 'solado' | 'palmilha' | 'caixa' | 'detalhe';

interface ProductPhoto { id: string; angle: PhotoAngle; src: string; width: number; height: number; bytes?: number }
interface SizeStock { tamanho: number; quantidade: number }   // tamanho BR (33–48)

interface Product {
  id: string; sku: string;
  nome: string; descricao: string;
  marca: string; linha: string;
  dataLancamento: string;   // ISO; ≤ hoje
  anoLancamento: number;    // = ano(dataLancamento)
  tamanhoForma: ShapeFit;
  kind: ProductKind;
  tamanhos: SizeStock[];    // colecionável: exatamente 1 item com quantidade 1
  grauDesgaste?: WearGrade; // obrigatório se colecionável
  estadoFisico: string;     // obrigatório (novo: "Novo, na caixa" padrão)
  fotos: ProductPhoto[];
  preco: number;            // BRL, > 0
  vendidos: number;
  status: ProductStatus;
  criadoEm: string; atualizadoEm: string;
}

interface ProductHistoryEntry {
  id: string; productId: string; em: string;
  tipo: 'cadastro' | 'edicao' | 'estoque' | 'reserva' | 'reserva_liberada' | 'reserva_expirada' | 'venda' | 'inativacao' | 'reativacao';
  descricao: string; autorId?: string;
}

interface Reservation {
  id: string; productId: string; userId: string;
  criadaEm: string; expiraEm: string;   // criadaEm + 15 min
  status: 'ativa' | 'convertida' | 'expirada' | 'liberada';
}

interface CartItem { productId: string; tamanho: number; quantidade: number; adicionadoEm: string }
interface Cart { userId: string; itens: CartItem[] }

interface Address { cep: string; logradouro: string; numero: string; complemento?: string; bairro: string; cidade: string; uf: string; destinatario: string }

interface WearConsent { productId: string; grau: WearGrade; estadoFisico: string; aceitoEm: string }

type OrderStatus = 'aguardando_pagamento' | 'pago' | 'em_separacao' | 'enviado' | 'entregue' | 'cancelado' | 'recusado';
interface OrderItem { productId: string; nome: string; marca: string; tamanho: number; quantidade: number; precoUnitario: number; kind: ProductKind; grauDesgaste?: WearGrade; foto: string }
interface Order {
  id: string; numero: string;          // ex.: PR-2026-000123 (vem do gateway)
  userId: string; itens: OrderItem[];
  subtotal: number; frete: number; total: number;
  endereco: Address; consentimentos: WearConsent[];
  status: OrderStatus;
  pagamento: { transacaoId?: string; metodo: 'cartao' | 'pix'; aprovadoEm?: string; motivoRecusa?: string };
  historico: { status: OrderStatus; em: string; por?: string }[];
  criadoEm: string;
}

interface CheckoutSession {          // ponte entre checkout e gateway externo
  id: string; userId: string; itens: OrderItem[]; endereco: Address; consentimentos: WearConsent[];
  total: number; criadaEm: string; reservationIds: string[]; status: 'aberta' | 'paga' | 'recusada' | 'expirada';
}
```

**Frete:** grátis acima de R$ 1.000,00; senão R$ 29,90 (regra simples, configurável).

---

## 13. Máquinas de estado

```
Produto (colecionável):  ativo ──reserva──> ativo(reservado) ──pago──> vendido
                           ▲                    │ expira/libera
                           └────────────────────┘
                         ativo <──> inativo (admin)

Reserva:   ativa ──pagamento aprovado──> convertida
           ativa ──15 min──> expirada
           ativa ──remover do carrinho──> liberada

Pedido:    aguardando_pagamento ──aprovado──> pago ──> em_separacao ──> enviado ──> entregue
           aguardando_pagamento ──recusado──> recusado
           (no frontend simulado, a etapa "aguardando_pagamento" é a CheckoutSession; recusa
            marca a sessão como "recusada" e mantém a reserva até expirar — o pedido só nasce aprovado)
           pago/em_separacao ──admin──> cancelado (devolve estoque)

Verificação: pendente_sms ──código OK──> pendente_documento ──envio──> em_analise ──> verificado | rejeitado
             rejeitado ──reenvio de documento──> em_analise
```

---

## 14. Arquitetura

### 14.1 Stack

| Camada | Tecnologia | Motivo |
|---|---|---|
| Build | **Vite** | Dev server rápido, build otimizado. |
| UI | **React 19 + TypeScript** | Tipagem do domínio, componentização. |
| Roteamento | **React Router** | Rotas aninhadas, guards por perfil. |
| Estilo | **Tailwind CSS v4** | Responsividade e consistência visual. |
| Estado global | React Context (Auth, Cart, Toast) | Suficiente para o escopo. |
| Persistência simulada | `localStorage` (registros) + **IndexedDB** (fotos) | Fotos em alta resolução não cabem no limite do localStorage. |
| Concorrência | **Web Locks API** + `storage` events / `BroadcastChannel` | Reserva atômica e sincronização entre abas (simula dois clientes). |
| Testes | **Vitest** | Regras críticas (CPF, idade, reserva, rate limit). |

### 14.2 Camadas

```
Páginas (pages/)  ──>  Contextos/Hooks  ──>  Serviços (services/)  ──>  "Banco" (db + idb)
                                                │
                                                └─ Integrações simuladas: paymentGateway, identityService (SMS/documento)
```

- **Telas nunca acessam o banco diretamente**; só chamam serviços com assinatura `async` que simulam latência de rede (`api.ts`).
- Para plugar um backend real, reimplementar `services/*` chamando os endpoints do §17 — as telas não mudam.
- Expiração de reservas é feita por **varredura preguiçosa** (a cada leitura) + intervalo de 1 s no cliente (no backend real: job/TTL no banco).

---

## 15. Estrutura de pastas

```
projeto_EngSoftware/
├── ESPECIFICACAO.md          # este documento
├── README.md
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx              # bootstrap + seed
    ├── App.tsx               # rotas
    ├── index.css             # Tailwind + tokens
    ├── types/domain.ts       # tipos do §12
    ├── config.ts             # constantes de negócio (15 min, 5 tentativas, fotos mín.)
    ├── lib/                  # utilidades puras: cpf, datas, formatação, imagem, ids, crypto, validações
    ├── services/             # backend simulado
    │   ├── api.ts            # latência e erros tipados
    │   ├── db.ts             # tabelas em localStorage + eventos
    │   ├── imageStore.ts     # IndexedDB das fotos
    │   ├── authService.ts
    │   ├── identityService.ts
    │   ├── productService.ts
    │   ├── reservationService.ts
    │   ├── cartService.ts
    │   ├── orderService.ts
    │   ├── paymentGateway.ts
    │   └── seed.ts
    ├── context/              # AuthContext, CartContext, ToastContext
    ├── hooks/                # useCountdown, useDbVersion, useAsync
    ├── components/
    │   ├── ui/               # Button, Input, Select, Badge, Modal, Checkbox, Spinner, EmptyState
    │   ├── layout/           # Header, Footer, AdminLayout, StoreLayout
    │   ├── product/          # ProductCard, ProductImage, Gallery, WearBadge, ConditionPanel, FilterPanel
    │   └── guards/           # RequireAuth, RequireRole
    └── pages/
        ├── store/            # Catalog, ProductDetail, Cart, Checkout, OrderConfirmation, MyOrders
        ├── auth/             # Login, Register, Verification
        ├── gateway/          # PaymentGateway (ambiente "externo")
        ├── admin/            # Dashboard, Products, ProductForm, ProductHistory, Orders, Users
        └── NotFound.tsx
```

---

## 16. Rotas e telas

| Rota | Acesso | Tela | Conteúdo-chave |
|---|---|---|---|
| `/` | público | **Catálogo** | Grade de produtos, painel de filtros (marca, linha, ano/data, tamanho, condição, preço), ordenação, chips de filtros ativos, contagem, selo "Reservado/Vendido". |
| `/produto/:id` | público | **Detalhe** | Galeria com ângulos e zoom, dados técnicos (marca, linha, lançamento, forma, tamanhos), painel de condição (grau + descrição) para colecionáveis, seletor de tamanho, quantidade, "Adicionar ao carrinho" / "Comprar agora". |
| `/login` | público | **Login** | E-mail, senha, mensagem de bloqueio com contagem regressiva, link para cadastro, contas de demonstração. |
| `/cadastro` | público | **Cadastro** | Nome, CPF (máscara), nascimento, telefone (máscara), e-mail, senha + medidor de força, confirmação, aceite de termos. |
| `/verificacao` | autenticado | **Verificação de identidade** | Stepper: SMS (código, reenviar) → documento (upload) → resultado. |
| `/carrinho` | cliente | **Carrinho** | Itens, contador de reserva por item único, remover, alterar quantidade (novos), resumo, "Finalizar Pedido". |
| `/checkout` | cliente verificado | **Checkout** | Stepper: (1) Revisão + reserva, (2) Estado de conservação + consentimento, (3) Endereço, (4) Resumo → "Ir para pagamento". Contador global da reserva. |
| `/gateway/pagamento/:sessionId` | cliente | **Pagamento externo (simulado)** | Visual distinto (outro "site"), cartão/PIX, aprovar/recusar, retorna ao sistema. |
| `/pedido/:id` | dono do pedido | **Confirmação** | Nº do pedido, itens, consentimentos registrados, status. |
| `/meus-pedidos` | cliente | **Meus pedidos** | Lista com status. |
| `/admin` | admin, funcionário | **Painel** | KPIs: receita, pedidos, itens reservados agora, estoque baixo, vendidos. |
| `/admin/produtos` | admin, funcionário (leitura) | **Produtos** | Tabela com busca e filtros, ações (editar, duplicar, inativar, histórico). |
| `/admin/produtos/novo` | admin | **Cadastro de calçado** | Formulário adaptativo novo/colecionável, autocomplete, upload com validação/compressão, cronômetro de 3 min. |
| `/admin/produtos/:id/editar` | admin | **Edição** | Mesmo formulário. |
| `/admin/produtos/:id/historico` | admin, funcionário | **Histórico do par** | Linha do tempo RN06. |
| `/admin/pedidos` | admin, funcionário | **Pedidos** | Filtro por status, avanço de status, detalhes, consentimentos. |
| `/admin/usuarios` | admin | **Usuários** | Lista, perfil, status de verificação. |
| `*` | público | **404** | — |

**Comportamento de guards:** não autenticado em rota protegida → `/login` (a rota de retorno fica em `sessionStorage`, não na URL). Cliente em `/admin/*` → tela 403. Admin/funcionário não veem o carrinho.

---

## 17. Contrato de API (backend futuro)

Base `/api/v1`, JSON, autenticação por cookie `HttpOnly` de sessão (nunca token em URL).

| Método | Endpoint | Descrição | Perfil |
|---|---|---|---|
| POST | `/auth/register` | Cria conta (valida CPF, idade, unicidade) | público |
| POST | `/auth/login` | Login (rate limit 5/min) | público |
| POST | `/auth/logout` | Encerra sessão | autenticado |
| GET | `/auth/me` | Usuário da sessão | autenticado |
| POST | `/identity/sms/send` · `/identity/sms/verify` | SMS | autenticado |
| POST | `/identity/document` | Upload de documento (multipart) | autenticado |
| GET | `/products?marca=&linha=&ano=&tamanho=&kind=&precoMin=&precoMax=&sort=preco_asc\|preco_desc\|mais_vendidos\|recentes&page=` | Catálogo | público |
| GET | `/products/:id` | Detalhe | público |
| GET | `/products/facets` | Marcas, linhas, tamanhos, anos disponíveis | público |
| POST | `/admin/products` · PUT `/admin/products/:id` | Cadastrar/editar | admin |
| PATCH | `/admin/products/:id/status` · `/admin/products/:id/stock` | Inativar/estoque | admin |
| GET | `/admin/products/:id/history` | Histórico do par | admin, funcionário |
| POST | `/admin/uploads` | Upload de foto (retorna URL) | admin |
| GET/POST/PATCH/DELETE | `/cart`, `/cart/items`, `/cart/items/:productId/:tamanho` | Carrinho | cliente |
| POST | `/reservations` · DELETE `/reservations/:id` | Reserva (409 em conflito) | cliente |
| POST | `/checkout/sessions` | Cria sessão de checkout → URL do gateway | cliente verificado |
| POST | `/payments/webhook` | Retorno do gateway | gateway |
| GET | `/orders/me` · `/orders/:id` | Pedidos do cliente | cliente |
| GET/PATCH | `/admin/orders`, `/admin/orders/:id/status` | Operação | admin, funcionário |
| GET | `/admin/users` · `/admin/reports/summary` | Usuários e relatórios | admin |

Erros: `{ "code": "RESERVATION_CONFLICT", "message": "…" }` com HTTP 400/401/403/404/409/422/429.

---

## 18. Validações

| Campo | Regra |
|---|---|
| Nome | 3–80 caracteres, ao menos nome e sobrenome. |
| CPF | 11 dígitos, não repetidos, dígitos verificadores válidos, único. |
| Data de nascimento | Data válida, não futura, **idade ≥ 18**. |
| Telefone | 10–11 dígitos (DDD + número); celular começa com 9 após DDD para SMS. |
| E-mail | Formato válido, único (case-insensitive). |
| Senha | ≥ 8 caracteres, 1 maiúscula, 1 minúscula, 1 número. |
| Código SMS | 6 dígitos, validade 5 min, máx. 5 tentativas. |
| Documento | Imagem JPEG/PNG/WebP ou PDF, ≤ 10 MB. |
| Produto — nome, marca, linha | Obrigatórios, 2–80 caracteres. |
| Data de lançamento | Obrigatória, ≤ hoje, ≥ 1950. |
| Ano de lançamento | Igual ao ano da data. |
| Tamanho da forma | Um de `pequena/normal/grande`. |
| Tamanhos | Novo: ≥ 1 tamanho entre 33–48 com quantidade ≥ 0 e soma > 0. Colecionável: 1 tamanho, quantidade 1. |
| Preço | > 0, até 2 casas decimais. |
| Grau de desgaste | Obrigatório para colecionável. |
| Estado físico | Obrigatório; colecionável ≥ 20 caracteres. |
| Fotos | Novo ≥ 3; colecionável ≥ 5 com `palmilha`, `solado`, `lateral`; cada foto ≥ 800×800, ≤ 15 MB, JPEG/PNG/WebP; máx. 12. |
| CEP | 8 dígitos. UF: sigla válida. Número obrigatório. |

---

## 19. Mensagens padronizadas do sistema

| Código | Texto |
|---|---|
| `MSG-CONFLITO` | **"Desculpe, este calçado acabou de ser reservado por outro cliente, aguarde seu tempo limite ou procure por outro produto em nosso catálogo."** (texto literal do Lab02) |
| `MSG-EXPIRADO` | "O tempo limite de 15 minutos da sua reserva foi excedido. O processo de compra deverá ser feito novamente do início." |
| `MSG-CONSENTIMENTO` | "Marcar a caixa de ciência do estado de conservação é obrigatório para a compra deste produto." |
| `MSG-LOGIN-INVALIDO` | "E-mail ou senha incorretos." |
| `MSG-LOGIN-BLOQUEADO` | "Muitas tentativas de login. Aguarde {s} segundos para tentar novamente." |
| `MSG-INDISPONIVEL` | "Este produto já foi vendido ou está fora de estoque." |
| `MSG-MENOR` | "O cadastro e a compra são permitidos apenas para maiores de 18 anos." |
| `MSG-LOGIN-NECESSARIO` | "Entre na sua conta para adicionar produtos ao carrinho ou comprar." |
| `MSG-VERIFICACAO` | "Conclua a verificação de identidade para finalizar compras." |
| `MSG-FOTOS` | "Envie no mínimo {n} fotos{ incluindo palmilha, solado e lateral}." |
| `MSG-DATA-FUTURA` | "A data de lançamento não pode ser posterior à data atual." |
| `MSG-CADASTRO-OK` | "Calçado cadastrado com sucesso." |

---

## 20. Segurança

- Senhas: hash com salt (front simulado: SHA-256 via Web Crypto; backend: argon2id/bcrypt). Nunca logar/exibir senhas.
- Sessão: token opaco aleatório (128 bits), expiração 8 h; backend: cookie `HttpOnly; Secure; SameSite=Lax`.
- Nenhum dado pessoal na URL (IDs de pedido/sessão de checkout são opacos).
- Mensagem genérica em falha de login (não revela existência do e-mail).
- Rate limit de login (RNF06); backend também por IP.
- Autorização verificada **em cada serviço** (não só nas rotas): serviços admin rejeitam usuário sem papel.
- Dados pessoais exibidos mascarados no painel admin (CPF `***.456.789-**`).
- Upload: validação de tipo MIME e dimensões; re-encode via canvas remove metadados EXIF.
- LGPD: coletar apenas dados necessários; consentimentos com data/hora.

---

## 21. Processo, equipe e backlog

**Modelo:** Ágil/Scrum, **Sprints de 4 semanas**, entregas incrementais (catálogo sem login disponível cedo; regras complexas de concorrência e segurança na sequência).

**Equipe (5):** 1 Gerente de Projeto/Scrum Master · 1 Designer UI/UX & Dev Front-end · 2 Devs Back-end · 1 Engenheiro de QA/Tester.

**Entrega 1 — Sprint 1 — Núcleo do Catálogo:** cadastro/login, painel administrativo de cadastro de calçados com upload de fotos, catálogo com filtros.
**Entrega 2 — Sprint 2 — Regras de Negócio e Segurança:** bloqueio de 15 min, maioridade, validação de celular, pagamento, consentimento de desgaste, compra.

| Tipo | Tarefa | Prioridade | Horas | Devs | Atribuição | Sprint |
|---|---|---|---|---|---|---|
| Tarefa | Modelação e configuração da base de dados | Imediata | 24h | 2 | Back-end | 1 |
| Feature | Módulo de autenticação (RF02) | Alta | 30h | 1 | Back-end | 1 |
| Feature | Tela de cadastro de calçados com upload de imagens (RF01) | Alta | 40h | 2 | Front/Back | 1 |
| Feature | Interface do catálogo com filtros de busca | Normal | 35h | 1 | Front-end | 1 |
| Bug | Correção do upload de imagens ou filtros | Alta | 12h | 1 | Front-end | 1 |
| Feature | Mecanismo de bloqueio por reserva de 15 min | Imediata | 45h | 2 | Back-end | 2 |
| Feature | Serviço de SMS e validação de identidade | Urgente | 32h | 1 | Back-end | 2 |
| Feature | Sistema de fotos de comprovação de desgaste | Alta | 28h | 2 | Front/Back | 2 |
| Feature | Termo de consentimento de desgaste | Normal | 10h | 1 | Front-end | 2 |
| Feature | Integração com sistema de pagamento | Imediata | 50h | 2 | Back-end | 2 |
| Feature | Restrição de compras por menores de 18 anos | Alta | 16h | 1 | Back-end | 2 |
| Bug | Tratamento de conflito da reserva instantânea por dois usuários | Urgente | 18h | 2 | Back/Tester | 2 |
| | **Total** | | **340h** | | | |

---

## 22. Critérios de aceite e plano de testes

| # | Cenário (Dado/Quando/Então) | Req. |
|---|---|---|
| CA01 | Dado um visitante, quando abre `/`, então vê produtos e filtros sem login. | RF03 |
| CA02 | Dado filtros marca=Nike e tamanho=42, então só aparecem produtos Nike com tamanho 42 em estoque. | RF03 |
| CA03 | Ordenar por "mais vendidos" lista em ordem decrescente de `vendidos`. | RF03 |
| CA04 | Visitante clica "Adicionar ao carrinho" → vai ao login; após logar o item está no carrinho. | RF02, RF15 |
| CA05 | 6ª tentativa de login em 60 s é bloqueada com contagem regressiva. | RNF06 |
| CA06 | Cadastro com nascimento < 18 anos é recusado. | RE01 |
| CA07 | CPF com dígito verificador inválido é recusado. | RF02 |
| CA08 | Cliente A reserva colecionável; cliente B (outra aba/conta) tenta adicionar → `MSG-CONFLITO`. | RN01 |
| CA09 | Após 15 min sem pagamento, reserva expira, item volta ao catálogo, cliente vê `MSG-EXPIRADO`. | RN01 |
| CA10 | Checkout com colecionável sem marcar consentimento não avança (`MSG-CONSENTIMENTO`). | RN03 |
| CA11 | Checkout só com itens novos não exibe etapa de consentimento. | UC06 alt. |
| CA12 | Pagamento aprovado gera nº de pedido; colecionável fica `vendido` e some do catálogo. | UC06 |
| CA13 | Cadastro de colecionável sem foto de solado é bloqueado. | RN02 |
| CA14 | Data de lançamento futura é recusada. | RN07 |
| CA15 | Cliente acessando `/admin/produtos/novo` recebe 403. | RNF01 |
| CA16 | Cliente não verificado é levado à verificação ao tentar finalizar o pedido. | RN05 |
| CA17 | Compressão de 5 fotos termina em < 60 s e exibe o tempo. | RNF02 |
| CA18 | Toda venda e reserva aparecem no histórico do par. | RN06 |

Testes unitários automatizados (Vitest): CPF, idade, senha, rate limiter, reserva/conflito/expiração.

---

## 23. Matriz de rastreabilidade completa

| Fala/Origem (Lab01) | Requisito | Caso de uso | Tela |
|---|---|---|---|
| "Cada produto precisa ter um registro individual… quantidade, marca, linha, data de lançamento, tamanho da forma, tamanhos, nível de desgaste e estado físico." | RF01, RN02, RN06 | UC01, UC07 | `/admin/produtos/novo`, histórico |
| "A navegação deve ser livre… filtrar por marca, linha, data de lançamento e tamanho, ordenar por preço e mais vendidos." | RF03, RF04 | UC04 | `/`, `/produto/:id` |
| "Caso o cliente opte por colocar um sapato ao carrinho ou finalizar a compra, o sistema deve solicitar o login (e-mail e senha)." | RF02, RF05, RF15 | UC02, UC05 | `/login`, `/carrinho` |
| "Assim que um cliente confirmar a compra de uma unidade usada, esse produto deve ficar indisponível imediatamente." | RF06, RN01 | UC05, UC06 | `/carrinho`, `/checkout` |
| "Não deve permitir que usuários não autenticados reservem ou comprem." | RF02, RNF01 | UC02 | guards |
| "Não deve permitir a compra de itens já vendidos ou fora de estoque." | RN01, RN04 | UC05, UC06 | detalhe, checkout |
| "Nem deixar avançar para o pagamento sem ver e confirmar o resumo do estado físico e desgaste." | RF08, RN03 | UC06 | `/checkout` etapa 2 |
| Lab02 RNF identidade / RE01 | RF09, RE01, RN05 | UC03 | `/cadastro`, `/verificacao` |
| Lab03 Funcionário / relatórios | RF11, RF12, RF13 | UC08 | `/admin/*` |

---

## 24. Como executar

```bash
cd projeto_EngSoftware
npm install
npm run dev        # http://localhost:5173
npm test           # testes unitários
npm run build      # build de produção
```

**Contas de demonstração** (criadas automaticamente no primeiro acesso):

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | `admin@passoraro.com` | `Admin@123` |
| Funcionário | `funcionario@passoraro.com` | `Func@1234` |
| Cliente verificado | `cliente@passoraro.com` | `Cliente@123` |
| Cliente verificado 2 | `cliente2@passoraro.com` | `Cliente@123` |

**Testar concorrência (CA08):** abra duas janelas (uma normal e uma anônima não compartilham dados — use **duas abas da mesma janela**, faça login com `cliente` em uma, adicione um colecionável; na outra aba, saia, entre com `cliente2` e tente adicionar o mesmo par). A sessão é por aba (`sessionStorage`), os dados da loja são compartilhados (`localStorage`), simulando dois clientes.

**Testar expiração rápida:** no painel admin há a opção "Modo demonstração: reserva de 1 minuto" (não altera a regra de 15 min em produção).

**Resetar dados:** botão "Restaurar dados de demonstração" no painel admin.
