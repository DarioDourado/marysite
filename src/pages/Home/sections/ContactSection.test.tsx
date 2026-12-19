import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContactSection } from './ContactSection.tsx';
import { page, renderWithCms, section, text } from '@/src/test/harness.tsx';

const submit = vi.hoisted(() => vi.fn());
vi.mock('@/src/services/transporters/submissions/index.ts', () => ({ submissionsTransporter: { submit } }));

const pages = [page('home', [section('contacts', [text('email', 'a@b.pt'), text('whatsapp', '912345678')])])];

const field = (name: string) => document.querySelector(`[name="${name}"]`) as HTMLInputElement;

const fill = async () => {
  const user = userEvent.setup();
  await user.type(field('name'), 'Ana Silva');
  await user.type(field('email'), 'ana@example.com');
  await user.type(field('message'), 'Olá');
  await user.click(screen.getByRole('button', { name: /send/i }));
  return user;
};

describe('ContactSection', () => {
  afterEach(() => {
    submit.mockReset();
    vi.restoreAllMocks();
  });

  it('confirms in a modal instead of an alert', async () => {
    submit.mockResolvedValue(undefined);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    renderWithCms(<ContactSection />, { pages });
    const user = await fill();

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Mensagem enviada com sucesso/)).toBeInTheDocument();
    expect(alert).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the error in a modal and keeps what was typed', async () => {
    submit.mockRejectedValue(new Error('network'));
    renderWithCms(<ContactSection />, { pages });
    await fill();

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Não foi possível enviar o pedido/)).toBeInTheDocument();
    expect(field('name').value).toBe('Ana Silva');
  });
});
