import type { AuthUser } from '@/src/types/auth/index.ts';

/** Pode gerir artigos: tipo de edição «texto» na página «blog» (a API verifica o mesmo). */
export const canManageBlog = (user: AuthUser | null | undefined): boolean =>
  Boolean(user && user.capabilities.includes('text') && user.pages.includes('blog'));
