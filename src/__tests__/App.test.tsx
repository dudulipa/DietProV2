import { fireEvent, render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { App } from '@/App';
import { getProfile } from '@/db/repositories/profileRepo';

const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('leva do primeiro acesso à tela Hoje e guarda o perfil no aparelho', async () => {
  window.scrollTo = () => undefined; // ausente no jsdom
  render(
    <HashRouter>
      <App />
    </HashRouter>,
  );

  await screen.findByRole('heading', { name: 'Sobre você' });
  press('Continuar');
  expect(screen.getByText('Escolha uma opção para calcular a estimativa.')).toBeTruthy();

  type(/Como podemos te chamar/, 'Ana');
  fireEvent.click(screen.getByRole('radio', { name: 'Feminino' }));
  type('Ano de nascimento', '1994');
  type('Altura', '165');
  type('Peso atual', '72,4');
  press('Continuar');
  press('Continuar');
  press('Continuar');
  press('Começar');

  await screen.findByRole('heading', { name: 'Gasto diário' });
  expect(await screen.findByRole('heading', { name: 'Calorias de hoje' })).toBeTruthy();
  expect(await getProfile()).toMatchObject({ name: 'Ana', initialWeightKg: 72.4, onboardingCompleted: true });
});
