import React, { useEffect, useRef, useMemo } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import * as Y from 'yjs';
import type { WebsocketProvider } from 'y-websocket';
import { Toolbar } from '../Toolbar/Toolbar';

interface DocumentEditorProps {
  doc: Y.Doc | null;
  provider: WebsocketProvider | null;
  localUser: { name: string; color: string } | null;
  onTyping: (isTyping: boolean) => void;
}

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
  doc,
  provider,
  localUser,
  onTyping,
}) => {
  const undoManagerRef = useRef<Y.UndoManager | null>(null);

  // Build UndoManager scoped to the shared Y.XmlFragment
  // This ensures undo only reverts LOCAL changes — not remote users' changes
  const yXmlFragment = useMemo(() => {
    if (!doc) return null;
    return doc.getXmlFragment('document');
  }, [doc]);

  useEffect(() => {
    if (!yXmlFragment) return;
    const undoManager = new Y.UndoManager(yXmlFragment, {
      captureTimeout: 500, // group operations within 500ms as one undo step
    });
    undoManagerRef.current = undoManager;
    return () => {
      undoManager.destroy();
      undoManagerRef.current = null;
    };
  }, [yXmlFragment]);

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          // CRITICAL: Disable default history — Yjs UndoManager handles it
          history: false,
        }),
        Underline,
        ...(doc && provider
          ? [
              Collaboration.configure({
                // Bind TipTap to the shared Yjs XML fragment
                fragment: doc.getXmlFragment('document'),
              }),
              CollaborationCursor.configure({
                provider: provider as any,
                user: {
                  name: localUser?.name ?? 'Anonymous',
                  color: localUser?.color ?? '#7c3aed',
                },
                render(user: { name: string; color: string }) {
                  // Custom cursor rendering with colored caret and name label
                  const cursor = document.createElement('span');
                  cursor.classList.add('collaboration-cursor__caret');
                  cursor.style.borderColor = user.color;

                  const label = document.createElement('div');
                  label.classList.add('collaboration-cursor__label');
                  label.style.backgroundColor = user.color;
                  label.textContent = user.name;

                  cursor.appendChild(label);
                  return cursor;
                },
              }),
            ]
          : []),
      ],
      content: doc ? undefined : '<p>Start typing to begin collaborating...</p>',
      editorProps: {
        attributes: {
          class: 'ProseMirror',
          'data-testid': 'editor-content',
          spellcheck: 'true',
          'aria-label': 'Document editor',
          'aria-multiline': 'true',
          role: 'textbox',
        },
      },
      onUpdate() {
        // Trigger typing indicator on any local content change
        onTyping(true);
      },
    },
    // Re-create editor when doc/provider become available
    [doc, provider, localUser]
  );

  return (
    <div className="editor-document">
      <div className="editor-doc-header">
        <div className="doc-icon" aria-hidden="true">📄</div>
        <div className="doc-title">
          <strong>Collaborative Document</strong>
          <span> — shared workspace</span>
        </div>
      </div>

      <Toolbar editor={editor} />

      <div className="ProseMirror-wrapper" id="editor-wrapper">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};
