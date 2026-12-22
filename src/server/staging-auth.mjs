import { createServerClient, parseCookieHeader } from '@supabase/ssr';
import { LocalOrderError } from './order-rules.mjs';
import { hasStaffPermission, publicPermissionsForRole } from './staff-roles.mjs';

const noAccess = () => new LocalOrderError('Staff access is required.', 403);

export function createStagingAuth(client, store) {
  async function identity() {
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    if (error || typeof claims?.sub !== 'string') throw new LocalOrderError('Admin login required.', 401);
    const member = await store.staffMember(claims.sub);
    if (!member) throw noAccess();
    return {
      id: claims.sub,
      username: claims.email ?? 'Staff',
      role: member.role,
      permissions: publicPermissionsForRole(member.role),
      mfaRequired: claims.aal !== 'aal2',
    };
  }

  return {
    async login(email, password) {
      if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254
        || password.length > 128 || !email.includes('@') || !password) {
        throw new LocalOrderError('Enter your staff email and password.');
      }
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || !data?.user) throw new LocalOrderError('Could not sign in with these credentials.', error?.status === 429 ? 429 : 401);
      if (!await store.staffMember(data.user.id)) {
        await client.auth.signOut({ scope: 'local' });
        throw noAccess();
      }
      return identity();
    },
    identity,
    async requireStaff(permission) {
      const user = await identity();
      if (user.mfaRequired) throw new LocalOrderError('Two-factor verification is required.', 403);
      if (permission && !hasStaffPermission(user.role, permission)) throw noAccess();
      return user;
    },
    async factor() {
      await identity();
      const { data, error } = await client.auth.mfa.listFactors();
      if (error) throw new LocalOrderError('Could not check your authenticator.', 503);
      const factor = data.totp[0];
      return { factorId: factor?.id ?? null };
    },
    async enroll() {
      const user = await identity();
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) throw new LocalOrderError('Could not check your authenticator.', 503);
      if (!user.mfaRequired || factors.data.totp.length) throw new LocalOrderError('An authenticator is already enrolled.', 409);
      for (const incomplete of factors.data.all ?? []) {
        if (incomplete.factor_type !== 'totp' || incomplete.status !== 'unverified') continue;
        const { error } = await client.auth.mfa.unenroll({ factorId: incomplete.id });
        if (error) throw new LocalOrderError('Could not restart authenticator setup.', 409);
      }
      const { data, error } = await client.auth.mfa.enroll({ factorType: 'totp' });
      if (error || !data) throw new LocalOrderError('Could not enroll an authenticator.', 409);
      return { factorId: data.id, secret: data.totp.secret };
    },
    async verify(factorId, code) {
      await identity();
      if (typeof factorId !== 'string' || !/^[\da-f-]{36}$/i.test(factorId)
        || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
        throw new LocalOrderError('Enter the six-digit code from your authenticator.');
      }
      const { error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw new LocalOrderError('Authenticator verification failed.', error.status === 429 ? 429 : 401);
      return this.requireStaff();
    },
    async unenroll() {
      await this.requireStaff();
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) throw new LocalOrderError('Could not check your authenticator.', 503);
      const factor = factors.data.totp.find(({ status }) => status === 'verified') ?? factors.data.totp[0];
      if (!factor) throw new LocalOrderError('No authenticator is enrolled.', 404);
      const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw new LocalOrderError('Could not remove your authenticator.', 409);
      const signedOut = await client.auth.signOut({ scope: 'local' });
      if (signedOut.error) throw new LocalOrderError('Authenticator removed. Sign out and sign in again.', 503);
      return { status: 'authenticator_removed' };
    },
    async logout() {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw new LocalOrderError('Could not sign out. Try again.', 503);
      return { status: 'signed_out' };
    },
  };
}

export function stagingAuthForRequest(context, config, store) {
  const client = createServerClient(config.supabaseUrl, config.publishableKey, {
    cookies: {
      getAll: () => parseCookieHeader(context.request.headers.get('cookie') ?? ''),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          context.cookies.set(name, value, {
            ...options, httpOnly: true, sameSite: 'strict', secure: config.secure,
            path: '/api/admin', maxAge: options.maxAge === 0 ? 0 : Math.min(options.maxAge ?? 28800, 28800),
          });
        }
      },
    },
  });
  return createStagingAuth(client, store);
}
