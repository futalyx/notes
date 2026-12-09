document.querySelectorAll('[data-confirmar]').forEach((botao) => {
  botao.addEventListener('click', (evento) => {
    if (!window.confirm(botao.dataset.confirmar)) {
      evento.preventDefault();
    }
  });
});
