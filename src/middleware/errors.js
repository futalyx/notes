function notFound(req, res) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ erro: 'Recurso não encontrado.' });
  }

  return res.status(404).render('404', { titulo: 'Página não encontrada' });
}

function errorHandler(erro, req, res, next) {
  if (res.headersSent) {
    return next(erro);
  }

  const estado = erro.status || erro.statusCode || 500;
  const isApi = req.path.startsWith('/api/');
  const mensagem =
    estado >= 500 && configIsProduction()
      ? 'Ocorreu um erro interno.'
      : erro.message || 'Ocorreu um erro.';

  console.error(
    `[erro] ${req.method} ${req.originalUrl} ${estado}:`,
    erro.stack || erro
  );

  if (isApi) {
    return res.status(estado).json({ erro: mensagem });
  }

  return res.status(estado).render('erro', {
    titulo: 'Ocorreu um erro',
    mensagem
  });
}

function configIsProduction() {
  return process.env.NODE_ENV === 'production';
}

module.exports = { errorHandler, notFound };
