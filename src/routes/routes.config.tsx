import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Layout } from '@/src/components/layout/Layout.tsx';
import { RequireAuth } from '@/src/components/admin/RequireAuth.tsx';
import { SECTION_PATHS } from '@/src/lib/sectionPaths.ts';

const Home = lazy(() => import('@/src/pages/Home/Home.tsx').then((m) => ({ default: m.Home })));
const Blog = lazy(() => import('@/src/pages/Blog/Blog.tsx').then((m) => ({ default: m.Blog })));
const Post = lazy(() => import('@/src/pages/Blog/Post.tsx').then((m) => ({ default: m.Post })));
const Privacy = lazy(() => import('@/src/pages/Legal/Privacy.tsx').then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import('@/src/pages/Legal/Terms.tsx').then((m) => ({ default: m.Terms })));

const AdminLogin = lazy(() => import('@/src/pages/Admin/Login/index.ts').then((m) => ({ default: m.Login })));

const AdminMedia = lazy(() => import('@/src/pages/Admin/Media/index.ts').then((m) => ({ default: m.Media })));
const AdminSubmissions = lazy(() => import('@/src/pages/Admin/Submissions/index.ts').then((m) => ({ default: m.Submissions })));
const AdminBlog = lazy(() => import('@/src/pages/Admin/Blog/index.ts').then((m) => ({ default: m.AdminBlog })));
const AdminPostEditor = lazy(() => import('@/src/pages/Admin/Blog/index.ts').then((m) => ({ default: m.AdminPostEditor })));
const AdminSettings = lazy(() => import('@/src/pages/Admin/Settings/index.ts').then((m) => ({ default: m.Settings })));

const NotFound = lazy(() => import('@/src/pages/NotFound/NotFound.tsx').then((m) => ({ default: m.NotFound })));
const Areas = lazy(() => import('@/src/pages/Areas/Areas.tsx').then((m) => ({ default: m.Areas })));

const withSuspense = (Component: LazyExoticComponent<ComponentType>) => (
  <Suspense fallback={<div className="min-h-screen" />}>
    <Component />
  </Suspense>
);

export const routes = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: withSuspense(Home) },
      { path: 'areas', element: withSuspense(Areas) },
      { path: 'areas/:slug', element: withSuspense(Areas) },
      // Endereços limpos das secções da página inicial: mostram a página inicial e descem até à secção
      ...Object.keys(SECTION_PATHS).map((path) => ({ path: path.slice(1), element: withSuspense(Home) })),
      { path: 'blog', element: withSuspense(Blog) },
      { path: 'blog/:slug', element: withSuspense(Post) },
      { path: 'privacidade', element: withSuspense(Privacy) },
      { path: 'termos', element: withSuspense(Terms) },
      { path: '*', element: withSuspense(NotFound) },
    ],
  },
  { path: '/admin/login', element: withSuspense(AdminLogin) },
  {
    path: '/admin/media',
    element: <RequireAuth capability="images">{withSuspense(AdminMedia)}</RequireAuth>,
  },
  {
    path: '/admin/blog',
    element: <RequireAuth capability="text" page="blog">{withSuspense(AdminBlog)}</RequireAuth>,
  },
  {
    path: '/admin/blog/novo',
    element: <RequireAuth capability="text" page="blog">{withSuspense(AdminPostEditor)}</RequireAuth>,
  },
  {
    path: '/admin/blog/:id',
    element: <RequireAuth capability="text" page="blog">{withSuspense(AdminPostEditor)}</RequireAuth>,
  },
  {
    path: '/admin/submissions',
    element: <RequireAuth staffOnly>{withSuspense(AdminSubmissions)}</RequireAuth>,
  },
  {
    path: '/admin/settings',
    element: <RequireAuth staffOnly>{withSuspense(AdminSettings)}</RequireAuth>,
  },
];
