# Rede de Academias — Sistema de Banco de Dados

Projeto de implementação da disciplina **CSI602 – Banco de Dados I** (UFOP / DECSI): modelagem e implementação de um banco de dados para uma rede de academias da Região Metropolitana de Belo Horizonte, com um sistema web para cadastro e consulta das informações.

**Desenvolvimento:** Bruno José Souza (22.1.8176), Lucas Leão Bandeira (19.2.8138) e Ryan Westen de Alvarenga (22.2.8016)

## Conteúdo do repositório

| Pasta | O que tem |
|---|---|
| `docs/` | Diagrama Entidade-Relacionamento (DER) e modelo de tabelas e relacionamentos |
| `banco/` | `Rede_Academias.sql`: script completo do banco (estrutura, views e dados de exemplo) |
| `sistema/` | Código-fonte do sistema web (Next.js + TypeScript) |

## Banco de dados

PostgreSQL, com 12 tabelas:

- **Entidades:** `unidade`, `funcionario` (superclasse), `recepcionista`, `instrutor` e `gerente` (especialização total e disjunta), `aluno`, `plano`, `contrato`, `pagamento`, `despesa`
- **Relacionamentos N:M:** `frequenta` (aluno ↔ unidade) e `acompanhamento` (instrutor ↔ aluno)

E 3 views para o relatório financeiro:

- `vw_receita_mensal`: soma dos pagamentos com status "pago", por unidade e por mês
- `vw_despesa_mensal`: despesas lançadas mais a folha de pagamento (salários e bonificação dos gerentes), por unidade e por mês
- `vw_lucro_mensal`: receita menos despesa, por unidade e por mês

## Acesso ao banco de dados

O sistema acessa o PostgreSQL **apenas com comandos SQL escritos à mão**, sem ORM. A biblioteca `pg` (node-postgres) é usada somente como driver de conexão.

- `sistema/src/lib/db.ts`: abre a conexão, executa os comandos com parâmetros (`$1`, `$2`, ...) e controla as transações (`BEGIN` / `COMMIT` / `ROLLBACK`).
- `sistema/src/app/api/*/route.ts`: cada rota contém os `SELECT`, `INSERT`, `UPDATE` e `DELETE` usados pela tela correspondente.

## Funcionalidades do sistema

- Dashboard com indicadores (alunos, funcionários, contratos ativos, pagamentos pendentes) e receita, despesa e lucro mensal por unidade
- Saldo atual da rede (mensalidades recebidas − despesas − folha de pagamento) e resultado do mês corrente
- Gráfico de receita × despesa dos últimos 12 meses
- Quantidade de alunos acompanhados por cada instrutor
- Alertas de mensalidades atrasadas e de contratos que vencem nos próximos 30 dias
- Ranking das unidades pelo resultado acumulado
- Cadastro, edição e exclusão de unidades, funcionários, alunos, planos, contratos, pagamentos e despesas
- Busca de alunos por nome, CPF ou e-mail, com filtro por unidade e por plano e a quantidade de alunos em cada plano
- Perfil de cada aluno: plano atual, histórico de contratos com as parcelas, unidades liberadas (acessos) e instrutores e objetivos (treinos)
- Despesas separadas por unidade, com o total de cada uma, a divisão por categoria e filtro por ano e mês
- Vínculos de alunos com unidades e com instrutores
- Filtro dos dados por unidade

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org) 20 ou superior
- [PostgreSQL](https://www.postgresql.org/download/) 18. O script foi gerado no PostgreSQL 18 e precisa do `psql` 17.6 ou superior.

### 1. Criar e carregar o banco

Pelo terminal:

```bash
psql -U postgres -c "CREATE DATABASE rede_academias WITH ENCODING 'UTF8';"
psql -U postgres -d rede_academias -f banco/Rede_Academias.sql
```

Ou pelo pgAdmin: crie o banco `rede_academias`, clique nele, abra **Tools → PSQL Tool** e execute:

```
\i 'C:/caminho/para/rede-academias/banco/Rede_Academias.sql'
```

O script usa `COPY ... FROM stdin`, então precisa ser executado pelo `psql` ou pelo PSQL Tool. O Query Tool do pgAdmin não roda esse script.

### 2. Configurar a conexão

Dentro da pasta `sistema`, copie `.env.example` para `.env` e troque `SUA_SENHA_AQUI` pela senha do usuário `postgres`.

### 3. Instalar e iniciar

```bash
cd sistema
npm install
npm run dev
```

Depois, acesse http://localhost:3000.

### Login

- **Usuário:** `admin` (acesso a todas as unidades), ou o nome ou CPF de qualquer funcionário cadastrado
- **Senha:** `12345678`
