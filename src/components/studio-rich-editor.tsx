"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { editorialLink } from "@/modules/editorial/links";
import { fromEditorDocument, toEditorDocument, type StudioRichText } from "@/modules/studio/rich-text";

const extensions = [StarterKit.configure({
  heading: { levels: [2, 3] },
  blockquote: false, bulletList: false, orderedList: false, listItem: false, listKeymap: false,
  codeBlock: false, horizontalRule: false, hardBreak: false, strike: false, underline: false,
  link: { openOnClick: false, autolink: false, linkOnPaste: true, HTMLAttributes: { target: null } },
})];

export function StudioRichEditor({ value, readOnly, label, onChange }: {
  value: StudioRichText;
  readOnly: boolean;
  label: string;
  onChange: (value: StudioRichText) => void;
}) {
  const lastEdited = useRef(value);
  const [linkEdit, setLinkEdit] = useState<{ address: string; from: number; to: number; linked: boolean } | null>(null);
  const linkDialog = useRef<HTMLDialogElement>(null);
  const [linkError, setLinkError] = useState(false);
  const editor = useEditor({
    extensions, immediatelyRender: false, shouldRerenderOnTransaction: false,
    content: toEditorDocument(value), editable: !readOnly,
    editorProps: { attributes: { role: "textbox", "aria-label": label, "aria-multiline": "true", class: "studio-writing-surface" } },
    onUpdate({ editor }) {
      const next = fromEditorDocument(editor.getJSON());
      lastEdited.current = next;
      onChange(next);
    },
  });
  const selection = useEditorState({ editor, selector: ({ editor }) => ({
    bold: editor?.isActive("bold"), italic: editor?.isActive("italic"), code: editor?.isActive("code"),
    heading: editor?.isActive("heading", { level: 3 }) ? "3" : editor?.isActive("heading", { level: 2 }) ? "2" : "p",
    link: editor?.isActive("link"), canLink: editor && (!editor.state.selection.empty || editor.isActive("link")),
  }) });

  useEffect(() => { editor?.setEditable(!readOnly, false); }, [editor, readOnly]);
  useEffect(() => {
    if (!editor || value === lastEdited.current) return;
    lastEdited.current = value;
    editor.commands.setContent(toEditorDocument(value), { emitUpdate: false });
  }, [editor, value]);

  function openLink() {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const href = editor.getAttributes("link").href;
    setLinkEdit({ address: typeof href === "string" ? href : "", from, to, linked: editor.isActive("link") });
    setLinkError(false);
    linkDialog.current?.showModal();
  }

  function applyLink() {
    if (!editor || !linkEdit) return;
    const href = editorialLink(linkEdit.address.trim());
    if (!href) {
      setLinkError(true);
      return;
    }
    editor.chain().setTextSelection({ from: linkEdit.from, to: linkEdit.to }).extendMarkRange("link").setLink({ href }).run();
    linkDialog.current?.close();
  }

  const formatActions = editor && <>
    <button type="button" aria-label="Negrita" title="Negrita" aria-pressed={Boolean(selection?.bold)} onClick={() => editor.chain().focus().toggleBold().run()}><b>N</b></button>
    <button type="button" aria-label="Cursiva" title="Cursiva" aria-pressed={Boolean(selection?.italic)} onClick={() => editor.chain().focus().toggleItalic().run()}><i>C</i></button>
    <button type="button" aria-label="Código en línea" title="Código en línea" aria-pressed={Boolean(selection?.code)} onClick={() => editor.chain().focus().toggleCode().run()}><code>&lt;/&gt;</code></button>
    <button type="button" disabled={!selection?.canLink} aria-label="Enlace" aria-haspopup="dialog" onClick={openLink}>Enlace</button>
  </>;

  return <div className="studio-rich-editor">
    {editor && !readOnly && <div className="studio-format-bar" role="group" aria-label="Herramientas de formato">
      <select aria-label="Tipo de párrafo" value={selection?.heading ?? "p"} onChange={({ target }) => {
        const chain = editor.chain().focus();
        if (target.value === "p") chain.setParagraph().run();
        else chain.setHeading({ level: target.value === "2" ? 2 : 3 }).run();
      }}><option value="p">Párrafo</option><option value="2">Encabezado 2</option><option value="3">Encabezado 3</option></select>
      {formatActions}
    </div>}
    {editor && !readOnly && <BubbleMenu editor={editor} className="studio-bubble-menu" role="group" aria-label="Formato de la selección"
      updateDelay={80} options={{ strategy: "fixed", placement: "top", offset: 10, flip: true, shift: { padding: 12 } }}
      onMouseDown={(event) => event.preventDefault()}>
      {formatActions}
    </BubbleMenu>}
    <dialog ref={linkDialog} className="studio-link-dialog" aria-label="Insertar enlace" onClose={() => {
      setLinkEdit(null);
      editor?.commands.focus();
    }}>
      {linkEdit && editor && <div className="studio-insert-link">
      <label>Destino del enlace<input ref={(node) => node?.focus()} type="text" inputMode="url" maxLength={2048} placeholder="https://…" value={linkEdit.address}
        onChange={(event) => { setLinkEdit({ ...linkEdit, address: event.target.value }); setLinkError(false); }}
        onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); applyLink(); }
        }} /></label>
      {linkError && <p role="alert">Escribe una URL web, una ruta del Journal o un ancla válida.</p>}
      <div className="studio-actions">
        <button type="button" className="button primary" onClick={applyLink}>Aplicar</button>
        {linkEdit.linked && <button type="button" className="button secondary" onClick={() => {
          editor.chain().setTextSelection({ from: linkEdit.from, to: linkEdit.to }).extendMarkRange("link").unsetLink().run();
          linkDialog.current?.close();
        }}>Quitar enlace</button>}
        <button type="button" className="button secondary" onClick={() => linkDialog.current?.close()}>Cancelar</button>
      </div>
    </div>}</dialog>
    <EditorContent editor={editor} />
  </div>;
}
