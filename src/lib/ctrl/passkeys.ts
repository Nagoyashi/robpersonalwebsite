/**
 * passkeys.ts — open the control center with Face ID (ADR-020).
 *
 * An app on the home screen has storage of its own, so a session opened in
 * Safari does not reach it. A passkey does: it lives in the phone's keychain.
 * The signature checks are left to @simplewebauthn; this file decides which
 * addresses count and keeps the challenges single-use.
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { AstroCookies } from 'astro';
import { access, hash, openSession, SUPERADMIN } from './auth';
import { db } from './db';

interface Site { origin: string; rp: string }
// A fixed list: which address a passkey is good for must never follow from the
// request alone. `rp` is the bare domain, so passkeys survive a move to a subdomain.
const SITES: Site[] = [
  { origin: 'https://www.kissrobert.com', rp: 'kissrobert.com' },
  { origin: 'https://kissrobert.com', rp: 'kissrobert.com' },
  { origin: 'https://robpersonalwebsite.vercel.app', rp: 'robpersonalwebsite.vercel.app' },
  ...(import.meta.env.DEV ? [{ origin: 'http://localhost:4321', rp: 'localhost' }] : []),
];
/** The site a request came to, or null where passkeys are not offered (preview deployments). */
export const siteOf = (url: URL): Site | null => SITES.find((s) => s.origin === url.origin) ?? null;

type Kind = 'enter' | 'add';
async function remember(challenge: string, kind: Kind): Promise<boolean> {
  const c = db();
  return Boolean(c && !(await c.rpc('admin_challenge', { p_hash: hash(challenge), p_kind: kind })).error);
}
/** True once per challenge that this server handed out. Used up before the signature is looked at. */
const spend = (kind: Kind) => async (challenge: string): Promise<boolean> => {
  const { data, error } = (await db()?.rpc('admin_challenge_use', { p_hash: hash(challenge), p_kind: kind })) ?? { data: null, error: true };
  return !error && data === true;
};

/** What the phone has to sign to get in. Names no passkey, so it tells a stranger nothing. */
export async function enterOptions(site: Site) {
  const options = await generateAuthenticationOptions({ rpID: site.rp, userVerification: 'required' });
  return (await remember(options.challenge, 'enter')) ? options : null;
}

export async function enterWithPasskey(cookies: AstroCookies, site: Site, response: AuthenticationResponseJSON): Promise<boolean> {
  const c = db();
  if (!c || typeof response?.id !== 'string') return false;
  const { data: known } = await c.rpc('admin_passkey', { p_id: response.id });
  if (!known || known.rp !== site.rp) return false;
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response,
      expectedChallenge: spend('enter'),
      expectedOrigin: site.origin,
      expectedRPID: site.rp,
      requireUserVerification: true,
      credential: { id: response.id, publicKey: new Uint8Array(Buffer.from(known.public_key, 'base64url')), counter: Number(known.counter) },
    });
    if (!verified) return false;
    return await openSession(cookies, async (session) => {
      const { data, error } = await c.rpc('admin_passkey_enter', { p_id: response.id, p_counter: authenticationInfo.newCounter, p_session: session });
      return !error && data === true;
    });
  } catch {
    return false; // the library throws on anything that does not add up
  }
}

/** For somebody who is already in. Passkeys that exist are listed, so a phone does not make a second one. */
export async function addOptions(cookies: AstroCookies, site: Site) {
  const mine = await access(cookies);
  if (!mine) return null;
  const options = await generateRegistrationOptions({
    rpName: 'Mochi Admin', rpID: site.rp,
    userName: SUPERADMIN, userID: new TextEncoder().encode(SUPERADMIN), userDisplayName: 'Mochi Admin',
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    excludeCredentials: mine.passkeys.filter((p) => p.rp === site.rp).map((p) => ({ id: p.id })),
  });
  return (await remember(options.challenge, 'add')) ? options : null;
}

export async function addPasskey(site: Site, response: RegistrationResponseJSON, label: string): Promise<boolean> {
  const c = db();
  if (!c) return false;
  try {
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response, expectedChallenge: spend('add'), expectedOrigin: site.origin, expectedRPID: site.rp, requireUserVerification: true,
    });
    if (!verified) return false;
    const { id, publicKey, counter } = registrationInfo.credential;
    const { error } = await c.rpc('admin_passkey_add', {
      p_id: id, p_key: Buffer.from(publicKey).toString('base64url'), p_counter: counter, p_rp: site.rp, p_label: label,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function removePasskey(id: string): Promise<boolean> {
  const c = db();
  return Boolean(c && !(await c.rpc('admin_passkey_remove', { p_id: id })).error);
}
