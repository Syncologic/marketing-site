import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext } from 'astro';
import { GET, POST } from '../waitlist/unsubscribe';

const { query, send } = vi.hoisted(() => ({
  query: {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
    update: vi.fn().mockReturnThis(),
  },
  send: vi.fn(),
}));

vi.mock('../../../lib/supabase', () => ({ supabase: { from: () => query } }));
vi.mock('../../../lib/resend', () => ({ sendUnsubscribeLink: send }));
vi.mock('../../../lib/ratelimit', () => ({
  checkUnsubBudget: async () => ({ ok: true }),
  getClientIp: () => '127.0.0.1',
  hashIp: () => 'test',
  incrementCounter: async () => 1,
}));

const token = 'a'.repeat(32);
const email = 'test@example.invalid';
function context(search = '', fields?: Record<string, string>) {
  const url = new URL('http://localhost:4321/api/waitlist/unsubscribe/' + search);
  const request = new Request(url, fields ? {
    method: 'POST', headers: { origin: url.origin }, body: new URLSearchParams(fields),
  } : {});
  return { request, url } as APIContext;
}

describe('waitlist unsubscribe', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('offers link recovery without claiming removal on a public visit', async () => {
    const html = await (await GET(context('?lang=pt-br'))).text();
    expect(html).toContain('Receber link de cancelamento');
    expect(html).not.toContain('Você foi removido');
    expect(query.select).not.toHaveBeenCalled();
  });

  it('sends only to an active subscriber and returns the same page for an unknown address', async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { email, locale: 'en', unsubscribe_token: token } })
      .mockResolvedValueOnce({ data: null });
    const recover = async () => (await POST(context('', { action: 'recover', email }))).text();
    const html = await recover();
    expect(html).toBe(await recover());
    expect(html).not.toContain(token);
    expect(query.is).toHaveBeenCalledWith('removed_at', null);
    expect(send).toHaveBeenCalledExactlyOnceWith(email, 'en', token);
    expect(query.update).not.toHaveBeenCalled();
  });

  it('requires confirmation before removing an existing subscriber', async () => {
    query.maybeSingle.mockResolvedValue({ data: { id: 'test', locale: 'en' } });
    expect(await (await GET(context('?token=' + token))).text()).toContain('Yes, remove me');
    expect(query.update).not.toHaveBeenCalled();
    await POST(context('', { token }));
    expect(query.update).toHaveBeenCalledOnce();
  });

  it('keeps one-click removal working and reports failed writes', async () => {
    query.maybeSingle.mockResolvedValue({ data: { id: 'test', locale: 'en' } });
    query.is.mockReturnValueOnce(query).mockReturnValueOnce({ error: true });
    const response = await POST(context('?token=' + token, { 'List-Unsubscribe': 'One-Click' }));
    expect(query.update).toHaveBeenCalledOnce();
    expect(response.status).toBe(503);
  });
});
