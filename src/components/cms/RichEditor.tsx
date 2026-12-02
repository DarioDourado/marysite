import { useState } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import Document from '@tiptap/extension-document';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { useTranslation } from 'react-i18next';
import { cn } from '@/src/lib/utils.ts';
import { mediaUrl } from '@/src/lib/cms/mediaUrl.ts';
import { MediaPicker } from './MediaPicker.tsx';
import { RICH_STYLES } from './RichHtml.tsx';
import { TitleText } from './TitleText.ts';
import { isTitleActive, toggleSelectionHeading } from './toggleSelectionHeading.ts';

/** `post`: como `block`, mais imagens da biblioteca (artigos do blog). */
export type RichMode = 'inline' | 'block' | 'post';

interface RichEditorProps {
  initialHtml: string;
  mode: RichMode;
  onChange: (html: string) => void;
}

const link = { openOnClick: false, autolink: false, HTMLAttributes: { target: '_blank' } };

// A imagem guarda o id da biblioteca (`data-media-id`): a API troca-o pelo URL atual ao ler.
// Só aceita imagens da biblioteca: uma imagem colada de outro sítio desapareceria ao guardar.
export const MediaImage = Image.extend({
  parseHTML() {
    return [{ tag: 'img[data-media-id]' }];
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-media-id'),
        renderHTML: (attributes: { mediaId?: string | null }) =>
          attributes.mediaId ? { 'data-media-id': attributes.mediaId } : {},
      },
    };
  },
});

const blockKit = StarterKit.configure({
  heading: { levels: [2, 3] }, blockquote: false, codeBlock: false, code: false,
  horizontalRule: false, strike: false, link,
});

// Inline: um único parágrafo (o site já o envolve num <p>). Bloco: títulos, listas e parágrafos.
const extensionsFor = (mode: RichMode) =>
  mode === 'post'
    ? [blockKit, TitleText, MediaImage.configure({ inline: false })]
    : mode === 'inline'
    ? [
        StarterKit.configure({
          document: false, heading: false, bulletList: false, orderedList: false, listItem: false,
          listKeymap: false, blockquote: false, codeBlock: false, code: false, horizontalRule: false,
          strike: false, link,
        }),
        Document.extend({ content: 'paragraph' }),
      ]
    : [blockKit, TitleText];

const toStored = (html: string, mode: RichMode) =>
  mode === 'inline' ? html.replace(/^<p>([\s\S]*)<\/p>$/, '$1') : html;

interface ToolButtonProps {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: string;
}

const ToolButton = ({ label, active = false, onClick, children }: ToolButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-pressed={active}
    onMouseDown={(event) => event.preventDefault()}
    onClick={onClick}
    className={cn(
      'min-w-9 h-9 px-2 rounded-control border text-sm',
      active ? 'bg-primary-dark text-on-primary border-primary-dark' : 'bg-surface text-foreground border-line',
    )}
  >
    {children}
  </button>
);

function LinkField({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState<string>((editor.getAttributes('link').href as string | undefined) ?? '');
  const apply = () => {
    if (url.trim()) editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
    else editor.chain().focus().extendMarkRange('link').unsetLink().run();
    onClose();
  };
  return (
    <div className="flex gap-2 w-full">
      <input
        type="url"
        value={url}
        autoFocus
        aria-label={t('admin.editor.linkUrl')}
        placeholder="https://"
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            apply();
          }
        }}
        className="flex-1 px-3 py-2 input bg-surface"
      />
      <button type="button" onClick={apply} className="px-4 rounded-control bg-primary-dark text-on-primary">
        {t('admin.editor.linkApply')}
      </button>
    </div>
  );
}

export default function RichEditor({ initialHtml, mode, onChange }: RichEditorProps) {
  const { t } = useTranslation();
  const [linkOpen, setLinkOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const editor = useEditor({
    extensions: extensionsFor(mode),
    content: mode === 'inline' ? `<p>${initialHtml}</p>` : initialHtml,
    onUpdate: ({ editor: current }) => onChange(toStored(current.getHTML(), mode)),
    editorProps: { attributes: { 'aria-label': t('admin.editor.content'), role: 'textbox', 'aria-multiline': 'true' } },
  });
  if (!editor) return null;

  return (
    <div className="border border-line rounded-control">
      <div className="flex flex-wrap gap-2 p-2 border-b border-line bg-muted" role="toolbar" aria-label={t('admin.editor.toolbar')}>
        <ToolButton label={t('admin.editor.bold')} active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>B</ToolButton>
        <ToolButton label={t('admin.editor.italic')} active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>I</ToolButton>
        <ToolButton label={t('admin.editor.underline')} active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>U</ToolButton>
        {mode !== 'inline' && (
          <>
            <ToolButton label={t('admin.editor.h2')} active={isTitleActive(editor, 2)} onClick={() => toggleSelectionHeading(editor, 2)}>H2</ToolButton>
            <ToolButton label={t('admin.editor.h3')} active={isTitleActive(editor, 3)} onClick={() => toggleSelectionHeading(editor, 3)}>H3</ToolButton>
            <ToolButton label={t('admin.editor.bulletList')} active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>•</ToolButton>
            <ToolButton label={t('admin.editor.orderedList')} active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</ToolButton>
          </>
        )}
        <ToolButton label={t('admin.editor.link')} active={editor.isActive('link')} onClick={() => setLinkOpen((open) => !open)}>🔗</ToolButton>
        {mode === 'post' && (
          <ToolButton label={t('admin.blog.insertImage')} onClick={() => setPickerOpen(true)}>🖼</ToolButton>
        )}
        {linkOpen && <LinkField editor={editor} onClose={() => setLinkOpen(false)} />}
      </div>
      {pickerOpen && (
        <MediaPicker
          onClose={() => setPickerOpen(false)}
          onSelect={(media) => {
            editor.chain().focus().setImage({ src: mediaUrl(media.url), alt: media.altText, mediaId: media.id } as never).run();
            setPickerOpen(false);
          }}
        />
      )}
      <EditorContent
        editor={editor}
        className={cn('p-3 text-text-light leading-relaxed [&_.ProseMirror]:min-h-32 [&_.ProseMirror]:outline-none', mode === 'post' && '[&_.ProseMirror]:min-h-80 [&_img]:rounded-control [&_img]:my-4 [&_img]:max-w-full', RICH_STYLES)}
      />
    </div>
  );
}
