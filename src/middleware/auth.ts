import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { ensureAdminAuthorization, ensureSeeded } from '../db/repository.ts';

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
  adminEmail?: string;
}

export const requireAdminAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión administrativa requerida.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de sesión inválido o vacío.' });
    return;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.error('Error verifying Firebase ID token:', err);
    res.status(401).json({ error: 'Sesión expirada o token inválido. Inicia sesión nuevamente.' });
    return;
  }

  const email = (decoded.email ?? '').trim().toLowerCase();
  if (!email) {
    res.status(403).json({ error: 'La cuenta de Google no tiene un correo electrónico válido.' });
    return;
  }
  if (decoded.email_verified === false) {
    res.status(403).json({ error: 'El correo electrónico de tu cuenta Google no está verificado.' });
    return;
  }

  try {
    await ensureSeeded();
    const authorized = await ensureAdminAuthorization(decoded.uid, email);
    if (!authorized) {
      res.status(403).json({
        error: `Acceso denegado: el correo ${email} no está autorizado para el Mini-ERP.`,
      });
      return;
    }
    req.user = decoded;
    req.adminEmail = email;
    next();
  } catch (err) {
    console.error('Database admin verification failed:', err);
    res.status(500).json({ error: 'No se pudo verificar los permisos administrativos.' });
  }
};
