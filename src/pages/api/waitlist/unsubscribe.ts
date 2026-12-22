import type { APIRoute } from 'astro';
import { getT } from '../../../i18n/utils';
import { isAllowedOrigin } from '../../../lib/origin';
import { waitlistPostSchema } from '../../../lib/validation';

export const prerender = false;

type Locale = 'en' | 'pt-br';

const REMOVED_PAGE = (locale: Locale) => {
  const en = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Removed</title>
    <style>body{font-family:Montserrat,sans-serif;color:#1C2B33;max-width:480px;margin:80px auto;padding:0 24px;line-height:1.5}</style>
    </head><body><h1 style="font-weight:500">You're removed from the list.</h1>
    </body></html>`;
  const pt = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Removido</title>
    <style>body{font-family:Montserrat,sans-serif;color:#1C2B33;max-width:480px;margin:80px auto;padding:0 24px;line-height:1.5}</style>
    </head><body><h1 style="font-weight:500">Você foi removido da lista.</h1>
    </body></html>`;
  return locale === 'pt-br' ? pt : en;
};

const CONFIRM_PAGE = (locale: Locale, token: string) => {
  const t = htmlEscape(token);
  const en = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Confirm unsubscribe</title>
    <style>body{font-family:Montserrat,sans-serif;color:#1C2B33;max-width:480px;margin:80px auto;padding:0 24px;line-height:1.5}
    button{margin-top:16px;padding:12px 22px;background:#0064E0;color:#fff;font-size:15px;font-weight:500;line-height:1;border:0;border-radius:100px;cursor:pointer}</style>
    </head><body><h1 style="font-weight:500">Remove your email from the waitlist?</h1>
    <p>You won't get any more messages from us.</p>
    <form method="POST" action="/api/waitlist/unsubscribe/"><input type="hidden" name="token" value="${t}"/>
    <button type="submit">Yes, remove me</button></form></body></html>`;
  const pt = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Confirmar remoção</title>
    <style>body{font-family:Montserrat,sans-serif;color:#1C2B33;max-width:480px;margin:80px auto;padding:0 24px;line-height:1.5}
    button{margin-top:16px;padding:12px 22px;background:#0064E0;color:#fff;font-size:15px;font-weight:500;line-height:1;border:0;border-radius:100px;cursor:pointer}</style>
    </head><body><h1 style="font-weight:500">Remover seu e-mail da lista de espera?</h1>
    <p>Você não vai receber mais mensagens nossas.</p>
    <form method="POST" action="/api/waitlist/unsubscribe/"><input type="hidden" name="token" value="${t}"/>
    <button type="submit">Sim, pode remover</button></form></body></html>`;
  return locale === 'pt-br' ? pt : en;
};

const TOO_MANY_PAGE = (locale: Locale) => {
  const en = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Too many requests</title>
    <style>body{font-family:Montserrat,sans-serif;color:#1C2B33;max-width:480px;margin:80px auto;padding:0 24px;line-height:1.5}</style>
    </head><body><h1 style="font-weight:500">Too many requests.</h1>
    <p>Please wait a bit and try the link again.</p></body></html>`;
  const pt = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Muitas tentativas</title>
    <style>body{font-family:Montserrat,sans-serif;color:#1C2B33;max-width:480px;margin:80px auto;padding:0 24px;line-height:1.5}</style>
    </head><body><h1 style="font-weight:500">Muitas tentativas.</h1>
    <p>Aguarde um momento e tente o link novamente.</p></body></html>`;
  return locale === 'pt-br' ? pt : en;
};

function htmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    // Preserve Origin for Astro’s form check without exposing the unsubscribe token in Referer.
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'strict-origin', 'x-robots-tag': 'noindex' },
  });
}

function preferredLocale(request: Request): Locale {
  const al = request.headers.get('accept-language') ?? '';
  return /\bpt(-br)?\b/i.test(al) ? 'pt-br' : 'en';
}

function isValidToken(t: string): boolean {
  return /^[0-9a-f]{32}$/i.test(t);
}

function pageLocale(request: Request, url: URL): Locale {
  const lang = url.searchParams.get('lang');
  return lang === 'pt-br' || lang === 'en' ? lang : preferredLocale(request);
}

function linkPage(locale: Locale, state: 'form' | 'sent' | 'failed' = 'form', status = state === 'failed' ? 503 : 200) {
  const t = getT(locale);
  const text = (key: string) => htmlEscape(t(`privacy.unsubscribe.${key}`));
  const form = `<p>${text('instructions')}</p>
    <form method="post" action="/api/waitlist/unsubscribe/?lang=${locale}">
      <label for="email">${text('label')}</label>
      <input id="email" name="email" type="email" autocomplete="email" maxlength="254" required>
      <button name="action" value="recover">${text('send')}</button>
    </form>`;
  return htmlResponse(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${text('title')} — Syncologic</title>
    <style>body{color-scheme:light dark;background:Canvas;color:CanvasText;font:1rem/1.5 system-ui;max-width:30rem;margin:10vh auto;padding:0 1.5rem}
    input,button{display:block;font:inherit;padding:.7rem 1rem;margin:.5rem 0 1rem;border-radius:.75rem}
    input{width:100%;box-sizing:border-box}button{color:white;background:#0056bd;border:none;cursor:pointer}</style>
    </head><body><main><a href="${locale === 'pt-br' ? '/pt-br/' : '/'}">Syncologic</a>
    <h1>${text('title')}</h1>${state === 'form' ? form : `<p>${text(state)}</p>`}</main></body></html>`, status);
}

async function recoverLink(request: Request, locale: Locale, email: string) {
  const previewOrigin = process.env.VERCEL_ENV === 'preview' &&
    [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL].some(
      host => host && request.headers.get('origin') === `https://${host}`,
    );
  if (!isAllowedOrigin(request) && !previewOrigin) {
    return linkPage(locale, 'failed', 403);
  }
  const parsed = waitlistPostSchema.shape.email.safeParse(email.trim());
  if (!parsed.success) return linkPage(locale);
  const address = parsed.data;
  const { incrementCounter, hashIp } = await import('../../../lib/ratelimit');
  const count = await incrementCounter(`rl:unsub-link:${hashIp(address.toLowerCase())}`, 3600)
    .catch(() => null);
  if (count === null) {
    console.error('Waitlist unsubscribe: Redis address limit failed');
    return linkPage(locale, 'failed');
  }
  if (count > 3) return linkPage(locale, 'sent');
  const { supabase } = await import('../../../lib/supabase');
  const { data, error } = await supabase.from('waitlist').select('email, unsubscribe_token, locale')
    .eq('email', address).is('removed_at', null).maybeSingle();
  if (error) {
    console.error('Waitlist unsubscribe: Supabase recovery lookup failed');
    return linkPage(locale, 'failed');
  }
  if (data && isValidToken(data.unsubscribe_token)) {
    const { sendUnsubscribeLink } = await import('../../../lib/resend');
    try {
      await sendUnsubscribeLink(data.email, data.locale, data.unsubscribe_token);
    } catch {
      console.error('Waitlist unsubscribe: Resend delivery failed');
    }
  }
  return linkPage(locale, 'sent');
}

async function lookupLocale(token: string): Promise<Locale> {
  const { supabase } = await import('../../../lib/supabase');
  const result = await supabase
    .from('waitlist')
    .select('locale')
    .eq('unsubscribe_token', token)
    .maybeSingle();
  return ((result.data?.locale as Locale | undefined) ?? 'en');
}

// Load backend services only for requests that require them.
function protectedRoute(handler: APIRoute): APIRoute {
  return async (context) => {
    const { request, url } = context;
    let stage = 'Redis initialization';
    try {
      const { checkUnsubBudget, getClientIp, hashIp } = await import('../../../lib/ratelimit');
      stage = 'WAITLIST_TOKEN_SECRET';
      const ipHash = hashIp(getClientIp(request));
      stage = 'Redis IP limit';
      const budget = await checkUnsubBudget(ipHash);
      if (!budget.ok) return htmlResponse(TOO_MANY_PAGE(preferredLocale(request)), 429);
      stage = 'request processing';
      return await handler(context);
    } catch (error) {
      // Only log known configuration errors. Provider messages may contain personal data.
      const known = [
        'KV_REST_API_URL and KV_REST_API_TOKEN are required',
        'WAITLIST_TOKEN_SECRET is required',
        'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required',
        'RESEND_API_KEY is required',
      ];
      const reason = error instanceof Error && known.includes(error.message) ? error.message : stage;
      console.error('Waitlist unsubscribe service unavailable', reason);
      return linkPage(pageLocale(request, url), 'failed');
    }
  };
}

const confirmRemoval = protectedRoute(async ({ url }) => {
  const token = url.searchParams.get('token') ?? '';

  const locale = await lookupLocale(token);
  return htmlResponse(CONFIRM_PAGE(locale, token));
});

export const GET: APIRoute = (context) => {
  const { request, url } = context;
  if (!isValidToken(url.searchParams.get('token') ?? '')) return linkPage(pageLocale(request, url));
  return confirmRemoval(context);
};

async function readToken(request: Request, url: URL): Promise<string | Response> {
  const ct = request.headers.get('content-type') ?? '';
  if (ct.includes('application/x-www-form-urlencoded')) {
    const body = await request.text();
    const params = new URLSearchParams(body);
    if (params.get('List-Unsubscribe') === 'One-Click') {
      return url.searchParams.get('token') ?? '';
    }
    if (params.get('action') === 'recover') {
      return recoverLink(request, pageLocale(request, url), params.get('email') ?? '');
    }
    return params.get('token') ?? '';
  }
  return url.searchParams.get('token') ?? '';
}

export const POST = protectedRoute(async ({ request, url }) => {
  const token = await readToken(request, url);
  if (token instanceof Response) return token;
  if (!isValidToken(token)) return linkPage(pageLocale(request, url));

  const { supabase } = await import('../../../lib/supabase');
  const result = await supabase
    .from('waitlist')
    .select('id, locale')
    .eq('unsubscribe_token', token)
    .is('removed_at', null)
    .maybeSingle();

  if (result.error) {
    console.error('Waitlist unsubscribe: Supabase removal lookup failed');
    return linkPage(pageLocale(request, url), 'failed');
  }
  if (result.data) {
    const { error } = await supabase
      .from('waitlist')
      .update({ removed_at: new Date().toISOString() })
      .eq('id', result.data.id)
      .is('removed_at', null);
    if (error) {
      console.error('Waitlist unsubscribe: Supabase removal update failed');
      return linkPage(result.data.locale, 'failed');
    }
    return htmlResponse(REMOVED_PAGE((result.data.locale as Locale) ?? 'en'));
  }

  return htmlResponse(REMOVED_PAGE(preferredLocale(request)));
});
