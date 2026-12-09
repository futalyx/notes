const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const notas = require('../src/services/notas');

async function iniciarServidor(t) {
  const servidor = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    servidor.close((erro) => erro ? reject(erro) : resolve());
  }));
  return `http://127.0.0.1:${servidor.address().port}`;
}

async function abrirFormulario(base) {
  const resposta = await fetch(`${base}/notas/nova`);
  const html = await resposta.text();
  const token = html.match(/name="_csrf" value="([^"]+)"/)[1];
  const cookie = resposta.headers.get('set-cookie').split(';')[0];
  return { token, cookie };
}

test('criar nota regressa à lista e apresenta confirmação temporária', async (t) => {
  const criada = {
    id: '42',
    titulo: 'Nota de teste',
    conteudo: 'Conteúdo',
    etiquetas: [],
    fixada: false,
    atualizada_em: new Date()
  };
  t.mock.method(notas, 'createNote', async () => criada);
  t.mock.method(notas, 'listNotes', async () => ({ notas: [criada], total: 1, paginas: 1 }));
  t.mock.method(notas, 'listTags', async () => []);
  const base = await iniciarServidor(t);
  const { token, cookie } = await abrirFormulario(base);

  const resposta = await fetch(`${base}/notas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
    body: new URLSearchParams({ _csrf: token, titulo: criada.titulo, conteudo: criada.conteudo }),
    redirect: 'manual'
  });

  assert.equal(resposta.status, 303);
  assert.equal(resposta.headers.get('location'), '/');
  const cookieNota = resposta.headers.get('set-cookie').split(';')[0];
  const lista = await fetch(`${base}/`, { headers: { Cookie: `${cookie}; ${cookieNota}` } });
  const html = await lista.text();
  assert.equal(lista.status, 200);
  assert.match(html, /Nota criada com sucesso/);
  assert.match(html, /href="\/notas\/42">Ver nota/);
  assert.match(html, /cartao--criado/);
  assert.match(lista.headers.get('set-cookie'), /nota_criada=;/);

  const seguinte = await fetch(`${base}/`, { headers: { Cookie: cookie } });
  assert.doesNotMatch(await seguinte.text(), /Nota criada com sucesso/);
});

test('dados inválidos mantêm o formulário sem criar nota', async (t) => {
  const criar = t.mock.method(notas, 'createNote', async () => {
    throw new Error('Não deve criar uma nota inválida.');
  });
  const base = await iniciarServidor(t);
  const { token, cookie } = await abrirFormulario(base);
  const resposta = await fetch(`${base}/notas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
    body: new URLSearchParams({ _csrf: token, titulo: '', conteudo: 'Conteúdo' }),
    redirect: 'manual'
  });

  assert.equal(resposta.status, 422);
  assert.match(await resposta.text(), /O título é obrigatório/);
  assert.equal(criar.mock.callCount(), 0);
});
