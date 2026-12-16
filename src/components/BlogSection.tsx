import { ArrowRight } from 'lucide-react';
import type { BlogPost } from '../types/erp.ts';
import { BlogCoverVisual } from './BlogArticlePage.tsx';

interface BlogSectionProps {
  posts: BlogPost[];
  onSelectPost: (post: BlogPost) => void;
  onOpenBlogPage: () => void;
}

const HOME_MAX_BLOGS = 3;

export function BlogSection({ posts, onSelectPost, onOpenBlogPage }: BlogSectionProps) {
  if (posts.length === 0) return null;

  const visiblePosts = posts.slice(0, HOME_MAX_BLOGS);

  return (
    <section id="blog" className="space-y-4 sm:space-y-6" aria-labelledby="blog-heading">
      <div>
        <p className="text-xs font-medium text-sky-700 mb-0.5 sm:mb-1">
          Centro de conocimiento hidráulico
        </p>
        <h2 id="blog-heading" className="text-xl sm:text-2xl font-bold text-slate-900">
          Blog Técnico sobre Bombas
        </h2>
        <p className="hidden sm:block text-sm text-slate-500 mt-1">
          Guías prácticas de selección, presurización y mantenimiento para proyectos en Perú
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
        {visiblePosts.map((post) => (
          <article
            key={post.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <button
                type="button"
                onClick={() => onSelectPost(post)}
                className="w-full block text-left cursor-pointer"
              >
                <BlogCoverVisual
                  post={post}
                  className="aspect-[16/10] sm:aspect-[4/3] border-b border-slate-100"
                />
              </button>

              <div className="p-4 sm:p-6">
                {/* Zero-pill unboxed metadata */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span className="font-semibold text-sky-800">{post.categoria}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.tiempo_lectura}</span>
                  <span className="hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline font-mono tabular-nums">
                    {post.fecha_publicacion}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPost(post)}
                  className="text-left mt-2 block cursor-pointer"
                >
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug hover:text-sky-700 transition-colors">
                    {post.titulo}
                  </h3>
                </button>

                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2 sm:line-clamp-3">
                  {post.resumen}
                </p>
              </div>
            </div>

            <div className="px-4 sm:px-6 pb-4 sm:pb-5 pt-3 sm:pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 truncate">{post.autor}</span>
              <button
                type="button"
                onClick={() => onSelectPost(post)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Leer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-6 py-4">
        <p className="text-sm text-slate-600">
          Mostrando {visiblePosts.length} de{' '}
          <span className="font-semibold text-slate-900">{posts.length} artículos técnicos</span>. Busca por
          tema o filtra por más recientes y más relevantes.
        </p>
        <button
          type="button"
          onClick={onOpenBlogPage}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-700 text-white text-xs font-semibold rounded-lg hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
        >
          <span>Ir a la página de Blogs</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
