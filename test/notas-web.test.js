const test = require('node:test');
const assert = require('node:assert/strict');
const session = require('express-session');
const { criarApp } = require('../src/app');
const notas = require('../src/services/notas');
const utilizadores = require('../src/services/utilizadores');

async function iniciarServidor(t) {
  const app = criarApp({ sessionStore: new session.MemoryStore() });
  const servidor = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    servidor.close((erro) => erro ? reject(erro) : resolve());
  }));
  return `http://127.0.0.1:${servidor.address().port}`;
}

async function iniciarSessao(base) {
  const entrada = await fetch(`${base}/entrar`);
  const html = await entrada.text();
  const token = html.match(/name="_csrf" value="([^"]+)"/)[1];
  const csrf = entrada.headers.getSetCookie()[0].split(';')[0];
  const resposta = await fetch(`${base}/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: csrf },
    body: new URLSearchParams({ _csrf: token, email: 'teste@example.com', palavra_passe: 'palavra-passe-de-teste' }),
    redirect: 'manual'
  });
  assert.equal(resposta.status, 303);
  const sessao = resposta.headers.getSetCookie().find((valor) => valor.startsWith('notas_sessao=')).split(';')[0];
  return `${csrf}; ${sessao}`;
}

async function abrirFormulario(base, cookie) {
  const resposta = await fetch(`${base}/notas/nova`, { headers: { Cookie: cookie } });
  const html = await resposta.text();
  const token = html.match(/name="_csrf" value="([^"]+)"/)[1];
  return { token, cookie };
}

test('criar nota regressa à lista e apresenta confirmação temporária', async (t) => {
  t.mock.method(utilizadores, 'autenticar', async () => ({ id: '7', email: 'teste@example.com' }));
  const criada = {
    id: '42',
    titulo: 'Nota de teste',
    conteudo: 'Conteúdo',
    etiquetas: [],
    fixada: false,
    atualizada_em: new Date()
  };
  const criar = t.mock.method(notas, 'createNote', async () => criada);
  t.mock.method(notas, 'listNotes', async () => ({ notas: [criada], total: 1, paginas: 1 }));
  t.mock.method(notas, 'listTags', async () => []);
  const base = await iniciarServidor(t);
  const cookieSessao = await iniciarSessao(base);
  const { token, cookie } = await abrirFormulario(base, cookieSessao);

  const resposta = await fetch(`${base}/notas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
    body: new URLSearchParams({ _csrf: token, titulo: criada.titulo, conteudo: criada.conteudo }),
    redirect: 'manual'
  });

  assert.equal(resposta.status, 303);
  assert.equal(criar.mock.calls[0].arguments[1], '7');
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
  t.mock.method(utilizadores, 'autenticar', async () => ({ id: '7', email: 'teste@example.com' }));
  const criar = t.mock.method(notas, 'createNote', async () => {
    throw new Error('Não deve criar uma nota inválida.');
  });
  const base = await iniciarServidor(t);
  const cookieSessao = await iniciarSessao(base);
  const { token, cookie } = await abrirFormulario(base, cookieSessao);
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

test('exige sessão para notas e token CSRF nas escritas da API', async (t) => {
  t.mock.method(utilizadores, 'autenticar', async () => ({ id: '7', email: 'teste@example.com' }));
  const criar = t.mock.method(notas, 'createNote', async () => ({ id: '8' }));
  const base = await iniciarServidor(t);
  const web = await fetch(`${base}/`, { redirect: 'manual' });
  assert.equal(web.status, 302);
  assert.equal(web.headers.get('location'), '/entrar');
  const anonimo = await fetch(`${base}/api/notas`);
  assert.equal(anonimo.status, 401);

  const cookie = await iniciarSessao(base);
  const formularioSemToken = await fetch(`${base}/notas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
    body: new URLSearchParams({ titulo: 'Nota', conteudo: 'Conteúdo' })
  });
  assert.equal(formularioSemToken.status, 403);
  assert.match(await formularioSemToken.text(), /Pedido recusado por falha na validação CSRF/);

  const semToken = await fetch(`${base}/api/notas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ titulo: 'Nota', conteudo: 'Conteúdo' })
  });
  assert.equal(semToken.status, 403);
  const csrf = await fetch(`${base}/api/csrf`, { headers: { Cookie: cookie } });
  assert.equal(csrf.status, 200);
  const { csrfToken } = await csrf.json();
  assert.equal(typeof csrfToken, 'string');
  assert.equal(csrf.headers.get('cache-control'), 'no-store');
  const autorizada = await fetch(`${base}/api/notas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
      Cookie: cookie
    },
    body: JSON.stringify({ titulo: 'Nota', conteudo: 'Conteúdo' })
  });
  assert.equal(autorizada.status, 201);
  assert.equal(criar.mock.calls[0].arguments[1], '7');

  const sair = await fetch(`${base}/sair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookie },
    body: new URLSearchParams({ _csrf: csrfToken }),
    redirect: 'manual'
  });
  assert.equal(sair.status, 303);
  assert.equal((await fetch(`${base}/api/notas`, { headers: { Cookie: cookie } })).status, 401);
});
