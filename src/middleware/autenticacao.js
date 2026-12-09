function exigirAutenticacao(req, res, next) {
  if (req.session && req.session.utilizador) {
    return next();
  }
  if (req.originalUrl.startsWith('/api')) {
    return res.status(401).json({ erro: 'É necessário iniciar sessão.' });
  }
  return res.redirect('/entrar');
}

module.exports = { exigirAutenticacao };
