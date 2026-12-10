export interface SessionUser {
  id_funcionario: number;
  nome: string;
  tipo: string;
  id_unidade: number | null;
  unidade_nome: string;
}

export interface Unidade {
  id_unidade: number;
  nome: string;
  endereco: string;
  cidade: string;
  telefone: string | null;
  id_gerente: number | null;
  gerente?: {
    id_funcionario: number;
    inicio_gestao: string;
    bonificacao: number;
    funcionario: { nome: string; cpf: string };
  } | null;
  _count?: {
    funcionario: number;
    frequenta: number;
    despesa: number;
  };
}

export interface GerenteOption {
  id_funcionario: number;
  inicio_gestao: string;
  bonificacao: number;
  funcionario: { nome: string; cpf: string };
  unidade?: { id_unidade: number; nome: string } | null;
}

export interface Funcionario {
  id_funcionario: number;
  nome: string;
  cpf: string;
  data_admissao: string;
  salario: number;
  tipo: "recepcionista" | "instrutor" | "gerente";
  id_unidade: number;
  unidade?: { id_unidade: number; nome: string };
  recepcionista?: { turno: string } | null;
  instrutor?: { cref: string; especialidade: string | null } | null;
  gerente?: {
    inicio_gestao: string;
    bonificacao: number;
    unidade?: { id_unidade: number; nome: string } | null;
  } | null;
}

export interface Pagamento {
  id_pagamento: number;
  id_contrato: number;
  data_vencimento: string;
  data_pagamento: string | null;
  valor_pago: number;
  forma_pagamento: string | null;
  status: string;
  contrato?: {
    aluno?: { id_aluno: number; nome: string };
    plano?: { nome: string };
  };
}

export interface Contrato {
  id_contrato: number;
  id_aluno: number;
  id_plano: number;
  id_recepcionista: number;
  data_inicio: string;
  data_fim: string;
  valor_contratado: number;
  status: string;
  aluno?: { id_aluno: number; nome: string; cpf: string };
  plano?: Plano;
  recepcionista?: { funcionario: { nome: string } };
  pagamento?: Pagamento[];
}

export interface Aluno {
  id_aluno: number;
  nome: string;
  cpf: string;
  data_nascimento: string;
  telefone: string | null;
  email: string | null;
  data_cadastro: string;
  frequenta?: Array<{
    id_aluno: number;
    id_unidade: number;
    data_liberacao: string;
    unidade: { id_unidade: number; nome: string };
  }>;
  contrato?: Contrato[];
  acompanhamento?: Array<{
    id_instrutor: number;
    id_aluno: number;
    data_inicio: string;
    objetivo: string | null;
    instrutor: {
      cref: string;
      especialidade: string | null;
      funcionario: { nome: string };
    };
  }>;
}

export interface Plano {
  id_plano: number;
  nome: string;
  valor_mensal: number;
  duracao_meses: number;
  _count?: { contrato: number };
}

export interface Despesa {
  id_despesa: number;
  id_unidade: number;
  descricao: string;
  categoria: string;
  valor: number;
  data_despesa: string;
  unidade?: { id_unidade: number; nome: string };
}