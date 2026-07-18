import React, { useCallback } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Bold, Italic, Underline, Heading1, Heading2,
  List, ListOrdered, Undo2, Redo2,
} from 'lucide-react';

interface ToolbarProps {
  editor: Editor | null;
}

interface ToolbarButtonProps {
  onClick: () => void;
  disabled?: boolean;
  isActive?: boolean;
  label: string;
  children: React.ReactNode;
  testId?: string;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
  onClick,
  disabled = false,
  isActive = false,
  label,
  children,
  testId,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`toolbar-btn${isActive ? ' is-active' : ''}`}
    aria-label={label}
    aria-pressed={isActive}
    aria-disabled={disabled}
    data-testid={testId}
    title={label}
  >
    {children}
  </button>
);

/** Safely test whether a TipTap command is available without throwing.
 *  When the Collaboration extension is not yet loaded (doc/provider still null),
 *  undo/redo commands don't exist on the chain — calling them throws TypeError.
 */
const safeCanRun = (fn: () => boolean): boolean => {
  try { return fn(); } catch { return false; }
};

export const Toolbar: React.FC<ToolbarProps> = ({ editor }) => {
  if (!editor) return null;

  const can = editor.can().chain().focus();

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    // Roving tabindex: arrow keys move between toolbar buttons
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const buttons = Array.from(
        (e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      );
      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (idx === -1) return;
      const next = e.key === 'ArrowRight'
        ? (idx + 1) % buttons.length
        : (idx - 1 + buttons.length) % buttons.length;
      buttons[next]?.focus();
      e.preventDefault();
    }
  }, []);

  return (
    <div
      className="toolbar"
      role="toolbar"
      aria-label="Text formatting"
      onKeyDown={handleKeyDown}
    >
      {/* Formatting Group */}
      <div className="toolbar-group">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          disabled={!can.toggleBold().run()}
          isActive={editor.isActive('bold')}
          label="Bold (Ctrl+B)"
          testId="toolbar-bold"
        >
          <Bold size={15} strokeWidth={2.5} />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          disabled={!can.toggleItalic().run()}
          isActive={editor.isActive('italic')}
          label="Italic (Ctrl+I)"
          testId="toolbar-italic"
        >
          <Italic size={15} strokeWidth={2.5} />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          disabled={!can.toggleUnderline().run()}
          isActive={editor.isActive('underline')}
          label="Underline (Ctrl+U)"
          testId="toolbar-underline"
        >
          <Underline size={15} strokeWidth={2.5} />
        </ToolbarButton>
      </div>

      <div className="toolbar-divider" aria-hidden="true" />

      {/* Headings Group */}
      <div className="toolbar-group">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          isActive={editor.isActive('heading', { level: 1 })}
          label="Heading 1"
          testId="toolbar-h1"
        >
          <Heading1 size={16} strokeWidth={2} />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          isActive={editor.isActive('heading', { level: 2 })}
          label="Heading 2"
          testId="toolbar-h2"
        >
          <Heading2 size={16} strokeWidth={2} />
        </ToolbarButton>
      </div>

      <div className="toolbar-divider" aria-hidden="true" />

      {/* Lists Group */}
      <div className="toolbar-group">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive('bulletList')}
          label="Bullet List"
          testId="toolbar-bullet-list"
        >
          <List size={16} strokeWidth={2} />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive('orderedList')}
          label="Ordered List"
          testId="toolbar-ordered-list"
        >
          <ListOrdered size={16} strokeWidth={2} />
        </ToolbarButton>
      </div>

      <div className="toolbar-divider" aria-hidden="true" />

      {/* Undo / Redo — these go through Yjs UndoManager */}
      <div className="toolbar-group">
        <ToolbarButton
          onClick={() => safeCanRun(() => editor.chain().focus().undo().run())}
          disabled={!safeCanRun(() => can.undo().run())}
          label="Undo (Ctrl+Z)"
          testId="toolbar-undo"
        >
          <Undo2 size={15} strokeWidth={2} />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => safeCanRun(() => editor.chain().focus().redo().run())}
          disabled={!safeCanRun(() => can.redo().run())}
          label="Redo (Ctrl+Shift+Z)"
          testId="toolbar-redo"
        >
          <Redo2 size={15} strokeWidth={2} />
        </ToolbarButton>
      </div>
    </div>
  );
};
