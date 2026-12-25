/** Leva a pessoa ao primeiro campo inválido do diálogo aberto; sem isso, um erro fora da tela parece botão quebrado. */
export function focusFirstError(): void {
  // Espera o React marcar os campos inválidos.
  requestAnimationFrame(() => {
    const dialog = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document;
    dialog.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}
