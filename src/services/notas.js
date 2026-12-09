const db = require('../db');

const CAMPOS = `
  id,
  titulo,
  conteudo,
  etiquetas,
  fixada,
  criada_em,
  atualizada_em
`;

async function listNotes({ utilizadorId, procura = '', etiqueta = '', pagina = 1, porPagina = 10 }) {
  const offset = (pagina - 1) * porPagina;
  const parametros = [utilizadorId, procura, etiqueta, porPagina, offset];

  const filtro = `
    FROM notas
    WHERE utilizador_id = $1
      AND ($2 = '' OR titulo ILIKE '%' || $2 || '%' OR conteudo ILIKE '%' || $2 || '%')
      AND ($3 = '' OR $3 = ANY(etiquetas))
  `;

  const [resultado, contagem] = await Promise.all([
    db.query(
      `
        SELECT ${CAMPOS}
        ${filtro}
        ORDER BY fixada DESC, atualizada_em DESC, id DESC
        LIMIT $4 OFFSET $5
      `,
      parametros
    ),
    db.query(`SELECT COUNT(*)::int AS total ${filtro}`, [utilizadorId, procura, etiqueta])
  ]);

  const total = contagem.rows[0].total;
  return {
    notas: resultado.rows,
    total,
    paginas: Math.max(1, Math.ceil(total / porPagina))
  };
}

async function listTags(utilizadorId) {
  const resultado = await db.query(`
    SELECT DISTINCT etiqueta
    FROM notas, UNNEST(etiquetas) AS etiqueta
    WHERE utilizador_id = $1
    ORDER BY etiqueta
  `, [utilizadorId]);
  return resultado.rows.map(({ etiqueta }) => etiqueta);
}

async function getNote(id, utilizadorId) {
  const resultado = await db.query(
    `SELECT ${CAMPOS} FROM notas WHERE id = $1 AND utilizador_id = $2`,
    [id, utilizadorId]
  );
  return resultado.rows[0] || null;
}

async function createNote({ titulo, conteudo, etiquetas, fixada }, utilizadorId) {
  const resultado = await db.query(
    `
      INSERT INTO notas (titulo, conteudo, etiquetas, fixada, utilizador_id)
      VALUES ($1, $2, $3::text[], $4, $5)
      RETURNING ${CAMPOS}
    `,
    [titulo, conteudo, etiquetas, fixada, utilizadorId]
  );
  return resultado.rows[0];
}

async function updateNote(id, { titulo, conteudo, etiquetas, fixada }, utilizadorId) {
  const resultado = await db.query(
    `
      UPDATE notas
      SET titulo = $2,
          conteudo = $3,
          etiquetas = $4::text[],
          fixada = $5,
          atualizada_em = NOW()
      WHERE id = $1 AND utilizador_id = $6
      RETURNING ${CAMPOS}
    `,
    [id, titulo, conteudo, etiquetas, fixada, utilizadorId]
  );
  return resultado.rows[0] || null;
}

async function setPinned(id, fixada, utilizadorId) {
  const resultado = await db.query(
    `
      UPDATE notas
      SET fixada = $2, atualizada_em = NOW()
      WHERE id = $1 AND utilizador_id = $3
      RETURNING ${CAMPOS}
    `,
    [id, fixada, utilizadorId]
  );
  return resultado.rows[0] || null;
}

async function deleteNote(id, utilizadorId) {
  const resultado = await db.query(
    'DELETE FROM notas WHERE id = $1 AND utilizador_id = $2 RETURNING id',
    [id, utilizadorId]
  );
  return resultado.rowCount > 0;
}

module.exports = {
  createNote,
  deleteNote,
  getNote,
  listNotes,
  listTags,
  setPinned,
  updateNote
};
