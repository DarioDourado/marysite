export const queryKeys = {
  cms: {
    public: ['cms', 'public'] as const,
    adminPage: (slug: string) => ['cms', 'admin', slug] as const,
    adminPages: ['cms', 'admin'] as const,
  },
  media: {
    all: ['media'] as const,
    list: (q: string) => ['media', 'list', q] as const,
  },
  submissions: {
    all: ['submissions'] as const,
    list: (kind: string, status: string, q: string) => ['submissions', 'list', kind, status, q] as const,
    count: ['submissions', 'count'] as const,
  },
  posts: {
    all: ['posts'] as const,
    list: (status: string, q: string) => ['posts', 'list', status, q] as const,
    detail: (id: string) => ['posts', 'detail', id] as const,
    bySlug: (slug: string) => ['posts', 'bySlug', slug] as const,
    public: ['posts', 'public'] as const,
    publicDetail: (slug: string) => ['posts', 'public', slug] as const,
  },
  users: {
    all: ['users'] as const,
  },
};
