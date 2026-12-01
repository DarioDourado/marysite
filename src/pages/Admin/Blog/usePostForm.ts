import { useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { cmsErrorKey } from '@/src/lib/cms/errorKey.ts';
import { useAdminPost, usePostMutations } from '@/src/hooks/posts/index.ts';
import { slugify } from '@/src/lib/slug.ts';
import type { ImageRef } from '@/src/types/cms/index.ts';
import type { PostAdmin, PostWrite } from '@/src/types/posts/index.ts';

export interface PostFormValues {
  title: string;
  slug: string;
  publishedAt: string;
  excerpt: string;
  cover: ImageRef | null;
  body: string;
  seoTitle: string;
  seoDescription: string;
}

const EMPTY: PostFormValues = {
  title: '', slug: '', publishedAt: '', excerpt: '', cover: null, body: '', seoTitle: '', seoDescription: '',
};

const fromPost = (post: PostAdmin): PostFormValues => ({
  title: post.title,
  slug: post.slug,
  publishedAt: post.publishedAt ?? '',
  excerpt: post.excerpt,
  cover: post.cover,
  body: post.body,
  seoTitle: post.seoTitle,
  seoDescription: post.seoDescription,
});

const toWrite = (values: PostFormValues): PostWrite => ({
  title: values.title.trim(),
  ...(values.slug ? { slug: values.slug } : {}),
  publishedAt: values.publishedAt || null,
  excerpt: values.excerpt,
  coverImageId: values.cover?.id ?? null,
  body: values.body,
  seoTitle: values.seoTitle,
  seoDescription: values.seoDescription,
});

const same = (a: PostFormValues, b: PostFormValues) =>
  (Object.keys(a) as (keyof PostFormValues)[]).every((key) =>
    key === 'cover' ? a.cover?.id === b.cover?.id : a[key] === b[key],
  );

/** Estado e ações do formulário de artigo (novo quando não há `id`). */
export const usePostForm = (id: string | undefined) => {
  const navigate = useNavigate();
  const query = useAdminPost(id);
  const mutations = usePostMutations();
  const [post, setPost] = useState<PostAdmin | null>(null);
  const [values, setValues] = useState<PostFormValues>(EMPTY);
  const [baseline, setBaseline] = useState<PostFormValues>(EMPTY);
  // O endereço acompanha o título enquanto não for mexido à mão e o artigo for um rascunho com o endereço automático
  const [slugFollows, setSlugFollows] = useState(true);
  const [editorKey, setEditorKey] = useState(0);

  const [conflict, setConflict] = useState(false);

  const load = (loaded: PostAdmin) => {
    const next = fromPost(loaded);
    setPost(loaded);
    setValues(next);
    setBaseline(next);
    // Depois de publicado o endereço já não acompanha o título (mudá-lo cria um redirecionamento)
    if (loaded.status === 'published') setSlugFollows(false);
  };

  const isDirty = !same(values, baseline);

  // Primeira carga, ou versão mais recente vinda do servidor (ex.: publicado logo a seguir a criar) sem edições por guardar
  useEffect(() => {
    const fresh = query.data;
    if (!fresh) return;
    const sameId = post?.id === fresh.id;
    if (sameId && (fresh.version <= post.version || isDirty)) return;
    load(fresh);
    if (!sameId) setSlugFollows(fresh.status === 'draft' && fresh.slug === slugify(fresh.title));
    setEditorKey((key) => key + 1);
  }, [query.data, post, isDirty]);
  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirtyRef.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const set = <K extends keyof PostFormValues>(key: K, value: PostFormValues[K]) =>
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === 'title' && slugFollows) next.slug = (value as string).trim() ? slugify(value as string) : '';
      return next;
    });

  const setSlug = (value: string) => {
    setSlugFollows(false);
    set('slug', value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
  };

  /** Grava e devolve o artigo atualizado; num artigo novo passa para o URL dele. */
  const save = async (): Promise<PostAdmin> => {
    if (post && !isDirty) return post;
    const input = toWrite(values);
    const result = post
      ? await mutations.update.mutateAsync({ id: post.id, input: { ...input, version: post.version } })
      : await mutations.create.mutateAsync(input);
    load(result);
    if (!post) {
      dirtyRef.current = false;
      navigate(`/admin/blog/${result.id}`, { replace: true });
    }
    return result;
  };

  const publish = async () => {
    const current = await save();
    load(await mutations.publish.mutateAsync({ id: current.id, version: current.version }));
  };

  const unpublish = async () => {
    const current = await save();
    load(await mutations.unpublish.mutateAsync({ id: current.id, version: current.version }));
  };

  // Erros já são mostrados pelas mutações (toast); um conflito de versão abre a escolha recarregar/manter
  const run = (action: () => Promise<unknown>) => () =>
    void action().catch((error: unknown) => {
      if (cmsErrorKey(error) === 'admin.error.stale') setConflict(true);
    });

  /** Conflito: descarta as alterações e mostra a versão guardada por outra pessoa. */
  const reloadFromServer = async () => {
    const { data } = await query.refetch();
    if (data) {
      load(data);
      setEditorKey((key) => key + 1);
    }
    setConflict(false);
  };

  /** Conflito: mantém o que está no formulário; a próxima gravação substitui a versão da outra pessoa. */
  const keepMine = async () => {
    const { data } = await query.refetch();
    if (data) {
      setPost(data);
      setBaseline(fromPost(data));
    }
    setConflict(false);
  };

  return {
    isNew: !id,
    query,
    post,
    values,
    set,
    setSlug,
    isDirty,
    editorKey,
    blocker,
    conflict,
    reloadFromServer: () => void reloadFromServer(),
    keepMine: () => void keepMine(),
    isSaving:
      mutations.create.isPending || mutations.update.isPending || mutations.publish.isPending || mutations.unpublish.isPending,
    save: run(save),
    publish: run(publish),
    unpublish: run(unpublish),
  };
};
