const express = require('express');
const { checkDatabase } = require('../db');

const router = express.Router();

router.get('/', async (req, res) => {
  const baseDadosOk = await checkDatabase();
  res.status(baseDadosOk ? 200 : 503).json({
    estado: baseDadosOk ? 'ok' : 'degradado',
    versao_node: process.version,
    uptime_segundos: Math.floor(process.uptime()),
    hora_servidor: new Date().toISOString(),
    base_dados_ok: baseDadosOk
  });
});

module.exports = router;
