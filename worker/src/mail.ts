/**
 * Mail from the Worker itself: Gmail SMTP over an outbound TCP socket.
 *
 * Cloudflare Workers can open raw TCP with `connect()` from `cloudflare:sockets`,
 * so the free route needs no mail provider and no card: smtp.gmail.com on 465,
 * TLS from the first byte, and the account's app password. The address is the
 * one the Bidaq reset mail already uses.
 *
 * Everything the worker sends is Arabic, plain text, and carries one link. If the
 * secrets are missing the caller is told the mail could not be sent, and nothing
 * else in the request fails.
 */
import { Refusal, utf8ToB64, type Env, type Mail, type Mailer } from './core';

/** Loaded when a mail is actually sent: the harness runs this file in Node, which has no sockets. */
const sockets = () => import('cloudflare:sockets');

const SMTP_HOST = 'smtp.gmail.com';
const SMTP_PORT = 465;

/** The mailer this Worker uses: SMTP when the secrets are set, otherwise a refusal. */
export function mailerFor(env: Env): Mailer {
  if (env.mailer) return env.mailer;
  const user = env.GMAIL_USER;
  const password = env.GMAIL_APP_PASSWORD;
  if (!user || !password) {
    return async () => {
      throw new Refusal('mail_unavailable', 503);
    };
  }
  return (mail) => sendSmtp({ user, password }, mail);
}

async function sendSmtp(auth: { user: string; password: string }, mail: Mail): Promise<void> {
  const { connect } = await sockets();
  const socket = connect({ hostname: SMTP_HOST, port: SMTP_PORT }, { secureTransport: 'on' });
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  let buffered = '';

  const readLine = async (): Promise<string> => {
    for (;;) {
      const breakAt = buffered.indexOf('\r\n');
      if (breakAt >= 0) {
        const line = buffered.slice(0, breakAt);
        buffered = buffered.slice(breakAt + 2);
        return line;
      }
      const { value, done } = await reader.read();
      if (done) throw new Refusal('mail_failed', 502);
      buffered += decoder.decode(value, { stream: true });
    }
  };

  // A reply can run over several lines ("250-..." until "250 ...").
  const expect = async (code: string): Promise<void> => {
    let line = await readLine();
    let guard = 0;
    while (/^\d{3}-/.test(line) && guard++ < 40) line = await readLine();
    if (!line.startsWith(code)) throw new Refusal('mail_failed', 502);
  };

  const say = async (text: string): Promise<void> => {
    await writer.write(new TextEncoder().encode(`${text}\r\n`));
  };

  try {
    await expect('220');
    await say('EHLO noor.bidaq-instinct.workers.dev');
    await expect('250');
    await say('AUTH LOGIN');
    await expect('334');
    await say(utf8ToB64(auth.user));
    await expect('334');
    await say(utf8ToB64(auth.password));
    await expect('235');
    await say(`MAIL FROM:<${auth.user}>`);
    await expect('250');
    await say(`RCPT TO:<${mail.to}>`);
    await expect('250');
    await say('DATA');
    await expect('354');
    const message = [
      `From: "نور" <${auth.user}>`,
      // a message with no Message-ID scores badly at every big provider
      `Message-ID: <${crypto.randomUUID()}@noor.bidaq-instinct.workers.dev>`,
      `To: <${mail.to}>`,
      'MIME-Version: 1.0',
      'Auto-Submitted: auto-generated',
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      `Subject: =?UTF-8?B?${utf8ToB64(mail.subject)}?=`,
      `Date: ${new Date().toUTCString()}`,
      '',
      // base64 body: no dot-stuffing to worry about, and Arabic survives intact
      utf8ToB64(mail.text).replace(/(.{76})/g, '$1\r\n'),
      '.',
      '',
    ].join('\r\n');
    await writer.write(new TextEncoder().encode(message));
    await expect('250');
    await say('QUIT');
  } finally {
    try {
      await writer.close();
    } catch {
      /* already closed */
    }
    try {
      socket.close();
    } catch {
      /* already closed */
    }
  }
}
