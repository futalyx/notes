const { query } = require('../db');

const CAMPOS = `
  id,
  titulo,
  conteudo,
  etiquetas,
  fixada,
  criada_em,
  atualizada_em
`;

async function listNotes({ procura = '', etiqueta = '', pagina = 1, porPagina = 10 }) {
  const offset = (pagina - 1) * porPagina;
  const parametros = [procura, etiqueta, porPagina, offset];

  const filtro = `
    FROM notas
    WHERE ($1 = '' OR titulo ILIKE '%' || $1 || '%' OR conteudo ILIKE '%' || $1 || '%')
      AND ($2 = '' OR $2 = ANY(etiquetas))
  `;

  const [resultado, contagem] = await Promise.all([
    query(
      `
        SELECT ${CAMPOS}
        ${filtro}
        ORDER BY fixada DESC, atualizada_em DESC, id DESC
        LIMIT $3 OFFSET $4
      `,
      parametros
    ),
    query(`SELECT COUNT(*)::int AS total ${filtro}`, [procura, etiqueta])
  ]);

  const total = contagem.rows[0].total;
  return {
    notas: resultado.rows,
    total,
    paginas: Math.max(1, Math.ceil(total / porPagina))
  };
}

async function listTags() {
  const resultado = await query(`
    SELECT DISTINCT etiqueta
    FROM notas, UNNEST(etiquetas) AS etiqueta
    ORDER BY etiqueta
  `);
  return resultado.rows.map(({ etiqueta }) => etiqueta);
}

async function getNote(id) {
  const resultado = await query(`SELECT ${CAMPOS} FROM notas WHERE id = $1`, [id]);
  return resultado.rows[0] || null;
}

async function createNote({ titulo, conteudo, etiquetas, fixada }) {
  const resultado = await query(
    `
      INSERT INTO notas (titulo, conteudo, etiquetas, fixada)
      VALUES ($1, $2, $3::text[], $4)
      RETURNING ${CAMPOS}
    `,
    [titulo, conteudo, etiquetas, fixada]
  );
  return resultado.rows[0];
}

async function updateNote(id, { titulo, conteudo, etiquetas, fixada }) {
  const resultado = await query(
    `
      UPDATE notas
      SET titulo = $2,
          conteudo = $3,
          etiquetas = $4::text[],
          fixada = $5,
          atualizada_em = NOW()
      WHERE id = $1
      RETURNING ${CAMPOS}
    `,
    [id, titulo, conteudo, etiquetas, fixada]
  );
  return resultado.rows[0] || null;
}

async function setPinned(id, fixada) {
  const resultado = await query(
    `
      UPDATE notas
      SET fixada = $2, atualizada_em = NOW()
      WHERE id = $1
      RETURNING ${CAMPOS}
    `,
    [id, fixada]
  );
  return resultado.rows[0] || null;
}

async function deleteNote(id) {
  const resultado = await query('DELETE FROM notas WHERE id = $1 RETURNING id', [id]);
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
