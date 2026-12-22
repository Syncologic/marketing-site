import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext } from 'astro';
import { GET, POST } from '../waitlist/unsubscribe';

const { query, send, budget } = vi.hoisted(() => ({
  query: {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
    update: vi.fn().mockReturnThis(),
  },
  send: vi.fn(),
  budget: vi.fn(async () => ({ ok: true })),
}));

vi.mock('../../../lib/supabase', () => ({ supabase: { from: () => query } }));
vi.mock('../../../lib/resend', () => ({ sendUnsubscribeLink: send }));
vi.mock('../../../lib/ratelimit', () => ({
  checkUnsubBudget: budget,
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

  it('returns localized HTML and stops before database access when rate limiting fails', async () => {
    for (const route of [GET, POST]) {
      budget.mockRejectedValueOnce(new Error('offline'));
      const response = await route(context(`?lang=pt-br&token=${token}`, route === POST ? { token } : undefined));
      expect(response.status).toBe(503);
      expect(response.headers.get('content-type')).toContain('text/html');
      expect(await response.text()).toContain('Tente novamente');
    }
    expect(query.select).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('logs the failing stage without logging provider data', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      budget.mockRejectedValueOnce(new Error(email));
      const response = await POST(context('', { action: 'recover', email }));
      expect(response.status).toBe(503);
      expect(log.mock.calls).toEqual([['Waitlist unsubscribe service unavailable', 'Redis IP limit']]);
    } finally {
      log.mockRestore();
    }
  });

  it('keeps subscriber data and tokens out of Supabase and Resend logs', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const error = new Error(email + token);
      query.maybeSingle.mockResolvedValueOnce({ error })
        .mockResolvedValueOnce({ data: { email, locale: 'en', unsubscribe_token: token } });
      send.mockRejectedValueOnce(error);
      const recover = () => POST(context('', { action: 'recover', email }));
      expect((await recover()).status).toBe(503);
      expect((await recover()).status).toBe(200);
      expect(log.mock.calls).toEqual([
        ['Waitlist unsubscribe: Supabase recovery lookup failed'],
        ['Waitlist unsubscribe: Resend delivery failed'],
      ]);
    } finally {
      log.mockRestore();
    }
  });

  it('accepts only the configured preview host among Vercel origins', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('VERCEL_URL', 'example-preview.vercel.app');
    try {
      const ctx = context('', { action: 'recover', email });
      ctx.request.headers.set('origin', 'https://another.vercel.app');
      expect((await POST(ctx)).status).toBe(403);
      query.maybeSingle.mockResolvedValueOnce({ data: null });
      const valid = context('', { action: 'recover', email });
      valid.request.headers.set('origin', 'https://example-preview.vercel.app');
      expect((await POST(valid)).status).toBe(200);
      expect(query.select).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('preserves the POST origin without forwarding the token URL', async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { locale: 'en' } });
    for (const search of ['', '?token=' + token]) {
      const response = await GET(context(search));
      expect(response.headers.get('referrer-policy')).toBe('strict-origin');
    }
  });

  it('offers link recovery without claiming removal on a public visit', async () => {
    const html = await (await GET(context('?lang=pt-br'))).text();
    expect(html).toContain('Receber link de cancelamento');
    expect(html).not.toContain('Você foi removido');
    expect(budget).not.toHaveBeenCalled();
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
