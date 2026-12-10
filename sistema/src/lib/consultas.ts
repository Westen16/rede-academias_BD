/**
 * Consultas SQL usadas por mais de uma rota da API.
 */
import { sql } from "@/lib/db";

/** Unidades com o gerente e a contagem de funcionários, alunos liberados e despesas. */
export function listarUnidades() {
  return sql(
    `SELECT u.id_unidade, u.nome, u.endereco, u.cidade, u.telefone, u.id_gerente,
            CASE WHEN g.id_funcionario IS NULL THEN NULL ELSE
              json_build_object(
                'id_funcionario', g.id_funcionario,
                'inicio_gestao',  g.inicio_gestao,
                'bonificacao',    g.bonificacao,
                'funcionario',    row_to_json(f)
              )
            END AS gerente,
            json_build_object(
              'funcionario', (SELECT COUNT(*) FROM funcionario x WHERE x.id_unidade = u.id_unidade),
              'frequenta',   (SELECT COUNT(*) FROM frequenta  x WHERE x.id_unidade = u.id_unidade),
              'despesa',     (SELECT COUNT(*) FROM despesa    x WHERE x.id_unidade = u.id_unidade)
            ) AS "_count"
       FROM unidade u
       LEFT JOIN gerente g     ON g.id_funcionario = u.id_gerente
       LEFT JOIN funcionario f ON f.id_funcionario = g.id_funcionario
      ORDER BY u.id_unidade`
  );
}
