import { Request } from 'express';
import { AccessContext } from '../auth.types';

export interface AuthenticatedRequest extends Request {
  authenticatedUser?: AccessContext;
  authenticatedSessionToken?: string;
}
