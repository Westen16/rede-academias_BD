import { NextRequest, NextResponse } from "next/server";
import { sql, sqlUm } from "@/lib/db";
import { listarUnidades } from "@/lib/consultas";
import { handleApiError } from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idUnidadeParam = searchParams.get("id_unidade");
    const idUnidade =
      idUnidadeParam && idUnidadeParam !== "all" ? Number(idUnidadeParam) : null;

    const [
      unidades,
      totalAlunos,
      totalFuncionarios,
      contratosAtivos,
      pagamentosPendentes,
      lucroMensal,
      receitaMensal,
      despesaMensal,
      ultimosPagamentos,
      ultimasDespesas,
    ] = await Promise.all([
      listarUnidades(),
      // alunos: total da rede ou liberados na unidade
      sqlUm<{ total: number }>(
        `SELECT CASE WHEN $1::int IS NULL
                     THEN (SELECT COUNT(*) FROM aluno)
                     ELSE (SELECT COUNT(*) FROM frequenta WHERE id_unidade = $1)
                END AS total`,
        [idUnidade]
      ),
      sqlUm<{ total: number }>(
        `SELECT COUNT(*) AS total FROM funcionario WHERE $1::int IS NULL OR id_unidade = $1`,
        [idUnidade]
      ),
      sqlUm<{ total: number }>(
        `SELECT COUNT(*) AS total
           FROM contrato c
          WHERE lower(c.status) = 'ativo'
            AND ($1::int IS NULL OR EXISTS (
                  SELECT 1 FROM frequenta fr WHERE fr.id_aluno = c.id_aluno AND fr.id_unidade = $1))`,
        [idUnidade]
      ),
      sqlUm<{ valor: number; quantidade: number }>(
        `SELECT COALESCE(SUM(p.valor_pago), 0) AS valor, COUNT(*) AS quantidade
           FROM pagamento p
           JOIN contrato c ON c.id_contrato = p.id_contrato
          WHERE lower(p.status) = 'pendente'
            AND ($1::int IS NULL OR EXISTS (
                  SELECT 1 FROM frequenta fr WHERE fr.id_aluno = c.id_aluno AND fr.id_unidade = $1))`,
        [idUnidade]
      ),
      sql(`SELECT * FROM vw_lucro_mensal ORDER BY 1, 2`),
      sql(`SELECT * FROM vw_receita_mensal ORDER BY 1, 2`),
      sql(`SELECT * FROM vw_despesa_mensal ORDER BY 1, 2`),
      sql(
        `SELECT p.*,
                to_jsonb(c) || jsonb_build_object(
                  'aluno', jsonb_build_object('nome', a.nome),
                  'plano', jsonb_build_object('nome', pl.nome)
                ) AS contrato
           FROM pagamento p
           JOIN contrato c ON c.id_contrato = p.id_contrato
           JOIN aluno a    ON a.id_aluno = c.id_aluno
           JOIN plano pl   ON pl.id_plano = c.id_plano
          ORDER BY p.id_pagamento DESC
          LIMIT 6`
      ),
      sql(
        `SELECT d.*, json_build_object('nome', u.nome) AS unidade
           FROM despesa d
           JOIN unidade u ON u.id_unidade = d.id_unidade
          WHERE $1::int IS NULL OR d.id_unidade = $1
          ORDER BY d.data_despesa DESC, d.id_despesa DESC
          LIMIT 6`,
        [idUnidade]
      ),
    ]);

    // ---- Indicadores adicionais (saldo, instrutores, alertas, ranking) ----
    const [
      saldoTotalRows,
      saldoMesRows,
      alunosPorInstrutor,
      atrasadosResumoRows,
      atrasadosLista,
      contratosVencendo,
      rankingUnidades,
      serieMensal,
    ] = await Promise.all([
      // Saldo acumulado: receitas recebidas - (despesas lançadas + folha de pagamento)
      sql(
        `
        SELECT
          COALESCE((SELECT SUM(r.receita) FROM vw_receita_mensal r
                    WHERE $1::int IS NULL OR r.id_unidade = $1::int), 0)::float8 AS receitas,
          COALESCE(SUM(d.despesas_lancadas), 0)::float8 AS despesas_lancadas,
          COALESCE(SUM(d.folha_pagamento), 0)::float8 AS folha_pagamento
        FROM vw_despesa_mensal d
        WHERE $1::int IS NULL OR d.id_unidade = $1::int`, [idUnidade]),
      // Resultado do mês corrente
      sql(
        `
        SELECT
          COALESCE((SELECT SUM(r.receita) FROM vw_receita_mensal r
                    WHERE r.mes = date_trunc('month', CURRENT_DATE)::date
                      AND ($1::int IS NULL OR r.id_unidade = $1::int)), 0)::float8 AS receitas,
          COALESCE(SUM(d.despesa_total), 0)::float8 AS despesas
        FROM vw_despesa_mensal d
        WHERE d.mes = date_trunc('month', CURRENT_DATE)::date
          AND ($1::int IS NULL OR d.id_unidade = $1::int)`, [idUnidade]),
      // Quantidade de alunos acompanhados por cada instrutor
      sql(
        `
        SELECT
          i.id_funcionario,
          f.nome,
          i.especialidade,
          u.nome AS unidade,
          COUNT(a.id_aluno)::int AS total_alunos
        FROM instrutor i
        JOIN funcionario f ON f.id_funcionario = i.id_funcionario
        JOIN unidade u ON u.id_unidade = f.id_unidade
        LEFT JOIN acompanhamento a ON a.id_instrutor = i.id_funcionario
        WHERE $1::int IS NULL OR f.id_unidade = $1::int
        GROUP BY i.id_funcionario, f.nome, i.especialidade, u.nome
        ORDER BY total_alunos DESC, f.nome`, [idUnidade]),
      // Mensalidades vencidas e não pagas (resumo)
      sql(
        `
        SELECT COUNT(*)::int AS quantidade, COALESCE(SUM(p.valor_pago), 0)::float8 AS valor
        FROM pagamento p
        JOIN contrato c ON c.id_contrato = p.id_contrato
        WHERE (p.status = 'atrasado' OR (p.status = 'pendente' AND p.data_vencimento < CURRENT_DATE))
          AND ($1::int IS NULL OR EXISTS (
                SELECT 1 FROM frequenta fr
                WHERE fr.id_aluno = c.id_aluno AND fr.id_unidade = $1::int))`, [idUnidade]),
      // Mensalidades vencidas e não pagas (lista)
      sql(
        `
        SELECT
          p.id_pagamento,
          al.nome AS aluno,
          al.telefone,
          pl.nome AS plano,
          p.data_vencimento,
          p.valor_pago::float8 AS valor,
          (CURRENT_DATE - p.data_vencimento)::int AS dias_atraso
        FROM pagamento p
        JOIN contrato c ON c.id_contrato = p.id_contrato
        JOIN aluno al ON al.id_aluno = c.id_aluno
        JOIN plano pl ON pl.id_plano = c.id_plano
        WHERE (p.status = 'atrasado' OR (p.status = 'pendente' AND p.data_vencimento < CURRENT_DATE))
          AND ($1::int IS NULL OR EXISTS (
                SELECT 1 FROM frequenta fr
                WHERE fr.id_aluno = c.id_aluno AND fr.id_unidade = $1::int))
        ORDER BY dias_atraso DESC, al.nome
        LIMIT 10`, [idUnidade]),
      // Contratos ativos que terminam nos próximos 30 dias
      sql(
        `
        SELECT
          c.id_contrato,
          al.nome AS aluno,
          al.telefone,
          pl.nome AS plano,
          c.data_fim,
          (c.data_fim - CURRENT_DATE)::int AS dias_restantes
        FROM contrato c
        JOIN aluno al ON al.id_aluno = c.id_aluno
        JOIN plano pl ON pl.id_plano = c.id_plano
        WHERE c.status = 'ativo'
          AND c.data_fim BETWEEN CURRENT_DATE AND CURRENT_DATE + 30
          AND ($1::int IS NULL OR EXISTS (
                SELECT 1 FROM frequenta fr
                WHERE fr.id_aluno = c.id_aluno AND fr.id_unidade = $1::int))
        ORDER BY c.data_fim, al.nome`, [idUnidade]),
      // Ranking das unidades pelo resultado acumulado
      sql(
        `
        SELECT
          d.id_unidade,
          d.unidade,
          COALESCE(SUM(r.receita), 0)::float8 AS receita,
          SUM(d.despesa_total)::float8 AS despesa,
          (COALESCE(SUM(r.receita), 0) - SUM(d.despesa_total))::float8 AS resultado
        FROM vw_despesa_mensal d
        LEFT JOIN vw_receita_mensal r ON r.id_unidade = d.id_unidade AND r.mes = d.mes
        GROUP BY d.id_unidade, d.unidade
        ORDER BY resultado DESC`),
      // Receita x despesa dos últimos 12 meses
      sql(
        `
        SELECT
          to_char(d.mes, 'YYYY-MM') AS mes,
          COALESCE(SUM(r.receita), 0)::float8 AS receita,
          SUM(d.despesa_total)::float8 AS despesa
        FROM vw_despesa_mensal d
        LEFT JOIN vw_receita_mensal r ON r.id_unidade = d.id_unidade AND r.mes = d.mes
        WHERE d.mes > (date_trunc('month', CURRENT_DATE) - INTERVAL '12 months')
          AND d.mes <= date_trunc('month', CURRENT_DATE)
          AND ($1::int IS NULL OR d.id_unidade = $1::int)
        GROUP BY d.mes
        ORDER BY d.mes`, [idUnidade]),
    ]);

    const saldoTotal = saldoTotalRows[0] ?? {};
    const receitasAcum = Number(saldoTotal.receitas ?? 0);
    const despesasLancadas = Number(saldoTotal.despesas_lancadas ?? 0);
    const folhaAcum = Number(saldoTotal.folha_pagamento ?? 0);
    const saldoMes = saldoMesRows[0] ?? {};
    const receitasMes = Number(saldoMes.receitas ?? 0);
    const despesasMes = Number(saldoMes.despesas ?? 0);
    const atrasadosResumo = atrasadosResumoRows[0] ?? {};

    return NextResponse.json({
        saldo: {
          receitas: receitasAcum,
          despesasLancadas,
          folhaPagamento: folhaAcum,
          saldoAtual: receitasAcum - despesasLancadas - folhaAcum,
          receitasMes,
          despesasMes,
          resultadoMes: receitasMes - despesasMes,
        },
        alunosPorInstrutor,
        atrasados: {
          quantidade: Number(atrasadosResumo.quantidade ?? 0),
          valor: Number(atrasadosResumo.valor ?? 0),
          lista: atrasadosLista,
        },
        contratosVencendo,
        rankingUnidades,
        serieMensal,
        unidades,
        kpis: {
          totalAlunos: totalAlunos?.total ?? 0,
          totalFuncionarios: totalFuncionarios?.total ?? 0,
          contratosAtivos: contratosAtivos?.total ?? 0,
          valorPendente: pagamentosPendentes?.valor ?? 0,
          qtdPendente: pagamentosPendentes?.quantidade ?? 0,
        },
        views: {
          lucroMensal,
          receitaMensal,
          despesaMensal,
        },
        ultimosPagamentos,
        ultimasDespesas,
    });
  } catch (error) {
    return handleApiError(error);
  }
}