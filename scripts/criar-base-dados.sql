-- Executar com psql, ligado à base de dados postgres como administrador.
-- O utilizador administrador necessita dos privilégios CREATEROLE e CREATEDB.
\set ON_ERROR_STOP on

CREATE ROLE notas_app LOGIN;

-- A palavra-passe é pedida pelo psql, sem ser guardada neste ficheiro.
\password notas_app

CREATE DATABASE notas OWNER notas_app;

\echo Base de dados notas criada. A aplicação criará a tabela notas no arranque.
