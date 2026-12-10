import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { NaoEncontrado, sql, sqlUm, textoBusca, transacao } from "@/lib/db";
import { handleApiError } from "@/lib/format";

const alunoSchema = z.object({
  nome: z.string().min(2, "Nome obrigatório").max(100),
  cpf: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().length(11, "CPF deve ter 11 números")),
  data_nascimento: z.string().min(8, "Data de nascimento obrigatória"),
  telefone: z.string().max(20).optional().nullable(),
  email: z.string().email("E-mail inválido").optional().nullable().or(z.literal("")),
  data_cadastro: z.string().optional(),
  id_unidade_inicial: z.number().int().positive().optional().nullable(),
});

const PAGINA_TAMANHO = 50;

// Perfil completo: dados do aluno, unidades liberadas, contratos com parcelas e treinos
const SQL_PERFIL = `
SELECT a.*,
       COALESCE((
         SELECT json_agg(json_build_object(
                  'id_aluno', fr.id_aluno,
                  'id_unidade', fr.id_unidade,
                  'data_liberacao', fr.data_liberacao,
                  'unidade', json_build_object('id_unidade', u.id_unidade, 'nome', u.nome,
                                               'cidade', u.cidade, 'endereco', u.endereco)
                ) ORDER BY fr.data_liberacao)
           FROM frequenta fr
           JOIN unidade u ON u.id_unidade = fr.id_unidade
          WHERE fr.id_aluno = a.id_aluno
       ), '[]') AS frequenta,
       COALESCE((
         SELECT json_agg(
                  to_jsonb(c) || jsonb_build_object(
                    'plano', to_jsonb(pl),
                    'recepcionista', jsonb_build_object(
                      'id_funcionario', r.id_funcionario, 'turno', r.turno,
                      'funcionario', jsonb_build_object('nome', fr2.nome)),
                    'pagamento', COALESCE((
                      SELECT jsonb_agg(to_jsonb(p) ORDER BY p.data_vencimento)
                        FROM pagamento p WHERE p.id_contrato = c.id_contrato
                    ), '[]'::jsonb)
                  ) ORDER BY c.data_inicio DESC, c.id_contrato DESC)
           FROM contrato c
           JOIN plano pl          ON pl.id_plano = c.id_plano
           JOIN recepcionista r   ON r.id_funcionario = c.id_recepcionista
           JOIN funcionario fr2   ON fr2.id_funcionario = r.id_funcionario
          WHERE c.id_aluno = a.id_aluno
       ), '[]') AS contrato,
       COALESCE((
         SELECT json_agg(
                  to_jsonb(ac) || jsonb_build_object(
                    'instrutor', to_jsonb(i) || jsonb_build_object(
                      'funcionario', jsonb_build_object(
                        'nome', fi.nome,
                        'unidade', jsonb_build_object('nome', ui.nome)))
                  ) ORDER BY ac.data_inicio)
           FROM acompanhamento ac
           JOIN instrutor i    ON i.id_funcionario = ac.id_instrutor
           JOIN funcionario fi ON fi.id_funcionario = i.id_funcionario
           JOIN unidade ui     ON ui.id_unidade = fi.id_unidade
          WHERE ac.id_aluno = a.id_aluno
       ), '[]') AS acompanhamento
  FROM aluno a
 WHERE a.id_aluno = $1`;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));

    // ---- Perfil completo de um aluno ----
    if (id) {
      const aluno = await sqlUm(SQL_PERFIL, [id]);
      if (!aluno) {
        return NextResponse.json({ error: "Aluno não encontrado." }, { status: 404 });
      }
      return NextResponse.json(aluno);
    }

    // ---- Filtros (montados com parâmetros $1, $2, ...) ----
    const q = searchParams.get("q")?.trim() ?? "";
    const params: unknown[] = [];
    const condicoesBase: string[] = []; // busca + unidade

    if (q) {
      params.push(textoBusca(q));
      const pTexto = params.length;
      params.push(textoBusca(q.replace(/\D/g, "") || q));
      const pCpf = params.length;
      condicoesBase.push(
        `(a.nome ILIKE $${pTexto} OR a.cpf LIKE $${pCpf} OR a.email ILIKE $${pTexto})`
      );
    }

    // ---- Lista simples (id, nome, cpf) para os campos de seleção ----
    if (searchParams.get("simples")) {
      const alunos = await sql(
        `SELECT a.id_aluno, a.nome, a.cpf
           FROM aluno a
          ${condicoesBase.length ? "WHERE " + condicoesBase.join(" AND ") : ""}
          ORDER BY a.nome, a.id_aluno`,
        params
      );
      return NextResponse.json(alunos);
    }

    const idUnidade = searchParams.get("id_unidade");
    if (idUnidade && idUnidade !== "all") {
      params.push(Number(idUnidade));
      condicoesBase.push(
        `EXISTS (SELECT 1 FROM frequenta fr WHERE fr.id_aluno = a.id_aluno AND fr.id_unidade = $${params.length})`
      );
    }

    // filtro de plano (só na lista): "sem" = sem contrato ativo
    const plano = searchParams.get("plano");
    const condicoes = [...condicoesBase];
    const paramsLista = [...params];
    if (plano === "sem") {
      condicoes.push(
        `NOT EXISTS (SELECT 1 FROM contrato c WHERE c.id_aluno = a.id_aluno AND c.status = 'ativo')`
      );
    } else if (plano && plano !== "all") {
      paramsLista.push(Number(plano));
      condicoes.push(
        `EXISTS (SELECT 1 FROM contrato c WHERE c.id_aluno = a.id_aluno AND c.status = 'ativo' AND c.id_plano = $${paramsLista.length})`
      );
    }

    const whereBase = condicoesBase.length ? "WHERE " + condicoesBase.join(" AND ") : "";
    const whereLista = condicoes.length ? "WHERE " + condicoes.join(" AND ") : "";
    const pagina = Math.max(1, Number(searchParams.get("pagina")) || 1);

    const [totalLinha, alunos, resumoAtivos, totalBaseLinha, planos] = await Promise.all([
      sqlUm<{ total: number }>(`SELECT COUNT(*) AS total FROM aluno a ${whereLista}`, paramsLista),
      sql(
        `SELECT a.*,
                COALESCE((
                  SELECT json_agg(json_build_object(
                           'id_aluno', fr.id_aluno, 'id_unidade', fr.id_unidade,
                           'data_liberacao', fr.data_liberacao,
                           'unidade', json_build_object('id_unidade', u.id_unidade, 'nome', u.nome)
                         ) ORDER BY fr.id_unidade)
                    FROM frequenta fr JOIN unidade u ON u.id_unidade = fr.id_unidade
                   WHERE fr.id_aluno = a.id_aluno
                ), '[]') AS frequenta,
                (SELECT json_build_object('id_contrato', c.id_contrato, 'nome', pl.nome, 'data_fim', c.data_fim)
                   FROM contrato c JOIN plano pl ON pl.id_plano = c.id_plano
                  WHERE c.id_aluno = a.id_aluno AND c.status = 'ativo'
                  ORDER BY c.data_fim DESC
                  LIMIT 1) AS plano_atual,
                json_build_object(
                  'contrato',       (SELECT COUNT(*) FROM contrato c WHERE c.id_aluno = a.id_aluno),
                  'acompanhamento', (SELECT COUNT(*) FROM acompanhamento ac WHERE ac.id_aluno = a.id_aluno)
                ) AS "_count"
           FROM aluno a
           ${whereLista}
          ORDER BY a.id_aluno DESC
          LIMIT ${PAGINA_TAMANHO} OFFSET ${(pagina - 1) * PAGINA_TAMANHO}`,
        paramsLista
      ),
      // alunos (dentro da busca/unidade) com contrato ativo em cada plano
      sql<{ id_plano: number; total: number }>(
        `SELECT c.id_plano, COUNT(*) AS total
           FROM contrato c
           JOIN aluno a ON a.id_aluno = c.id_aluno
          WHERE c.status = 'ativo'
          ${condicoesBase.length ? "AND " + condicoesBase.join(" AND ") : ""}
          GROUP BY c.id_plano`,
        params
      ),
      sqlUm<{ total: number }>(`SELECT COUNT(*) AS total FROM aluno a ${whereBase}`, params),
      sql<{ id_plano: number; nome: string }>(`SELECT id_plano, nome FROM plano ORDER BY id_plano`),
    ]);

    const total = totalLinha?.total ?? 0;
    const comPlano = resumoAtivos.reduce((s, r) => s + r.total, 0);
    const resumoPlanos = [
      ...planos.map((p) => ({
        id_plano: p.id_plano,
        nome: p.nome,
        total: resumoAtivos.find((r) => r.id_plano === p.id_plano)?.total ?? 0,
      })),
      {
        id_plano: "sem",
        nome: "Sem plano ativo",
        total: Math.max(0, (totalBaseLinha?.total ?? 0) - comPlano),
      },
    ];

    return NextResponse.json({
      total,
      pagina,
      paginas: Math.max(1, Math.ceil(total / PAGINA_TAMANHO)),
      tamanhoPagina: PAGINA_TAMANHO,
      resumoPlanos,
      alunos,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

// Cadastro de aluno (e liberação opcional em uma unidade)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const d = alunoSchema.parse({
      ...body,
      id_unidade_inicial: body.id_unidade_inicial ? Number(body.id_unidade_inicial) : null,
    });

    const criado = await transacao(async (cliente) => {
      const aluno = await sqlUm<{ id_aluno: number }>(
        `INSERT INTO aluno (nome, cpf, data_nascimento, telefone, email, data_cadastro)
         VALUES ($1, $2, $3::date, $4, $5, COALESCE($6::date, CURRENT_DATE))
         RETURNING *`,
        [
          d.nome,
          d.cpf,
          d.data_nascimento.slice(0, 10),
          d.telefone || null,
          d.email || null,
          d.data_cadastro ? d.data_cadastro.slice(0, 10) : null,
        ],
        cliente
      );

      if (d.id_unidade_inicial) {
        await sql(
          `INSERT INTO frequenta (id_aluno, id_unidade, data_liberacao)
           VALUES ($1, $2, CURRENT_DATE)`,
          [aluno!.id_aluno, d.id_unidade_inicial],
          cliente
        );
      }
      return aluno;
    });

    return NextResponse.json(criado, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id_aluno = Number(body.id_aluno);
    if (!id_aluno) {
      return NextResponse.json({ error: "id_aluno obrigatório" }, { status: 400 });
    }

    const d = alunoSchema.parse(body);

    const atualizado = await sqlUm(
      `UPDATE aluno
          SET nome = $1, cpf = $2, data_nascimento = $3::date, telefone = $4, email = $5,
              data_cadastro = COALESCE($6::date, data_cadastro)
        WHERE id_aluno = $7
        RETURNING *`,
      [
        d.nome,
        d.cpf,
        d.data_nascimento.slice(0, 10),
        d.telefone || null,
        d.email || null,
        d.data_cadastro ? d.data_cadastro.slice(0, 10) : null,
        id_aluno,
      ]
    );
    if (!atualizado) throw new NaoEncontrado();

    return NextResponse.json(atualizado);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    // liberações e acompanhamentos são apagados em cascata; alunos com contratos
    // são protegidos pela chave estrangeira de CONTRATO
    const apagado = await sqlUm(`DELETE FROM aluno WHERE id_aluno = $1 RETURNING id_aluno`, [id]);
    if (!apagado) throw new NaoEncontrado();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
