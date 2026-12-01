import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cleanPathForHash, hashTarget, scrollTargetFor } from '@/src/lib/sectionPaths.ts';

const MAX_WAIT_MS = 8000;

/** Desce até ao elemento assim que ele existir (a página e o conteúdo do CMS podem ainda estar a carregar). */
const scrollWhenReady = (id: string): (() => void) => {
  const started = performance.now();
  let frame = 0;
  const attempt = () => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (performance.now() - started < MAX_WAIT_MS) frame = requestAnimationFrame(attempt);
  };
  frame = requestAnimationFrame(attempt);
  return () => cancelAnimationFrame(frame);
};

/**
 * Endereços de secção (`/sobre-mim`, `/areas/trauma`) descem até à secção; links antigos com `#`
 * passam ao endereço limpo; qualquer outra página começa no topo.
 */
export const ScrollManager = () => {
  const { pathname, hash, key } = useLocation();
  const navigate = useNavigate();
  const last = useRef<string | null>(null);

  useEffect(() => {
    const clean = hash ? cleanPathForHash(pathname, hash) : null;
    if (clean) {
      navigate(clean, { replace: true });
      return;
    }
    const target = scrollTargetFor(pathname) ?? hashTarget(hash);
    // `key` muda a cada clique, mesmo para o mesmo endereço: voltar a clicar em «Sobre Mim» volta a descer,
    // mas voltar a clicar na página em que já se está (logótipo, «Blog») não salta para o topo
    const sameAddress = last.current === pathname + hash;
    last.current = pathname + hash;
    if (target) return scrollWhenReady(target);
    if (!sameAddress) window.scrollTo({ top: 0 });
  }, [pathname, hash, key, navigate]);

  return null;
};
