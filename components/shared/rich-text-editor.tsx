"use client";

import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { hasRichText, parseRichText } from "./rich-text";

/**
 * Only what the bank's documents use: paragraphs, bulleted and numbered lists,
 * bold, italic and underline. Headings, links, code, quotes, strike-through and
 * rules are left out, so every fiche keeps the bank's layout and text pasted
 * from Word keeps only these.
 */
const EXTENSIONS = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    link: false,
  }),
];

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: Readonly<{ label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }>) {
  return (
    <Button
      type="button"
      variant={active ? "secondary" : "ghost"}
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the selection in the editor while clicking the toolbar.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function Toolbar({ editor }: Readonly<{ editor: Editor }>) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      bulletList: current.isActive("bulletList"),
      orderedList: current.isActive("orderedList"),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });
  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b p-1" role="toolbar" aria-label="Mise en forme">
      <ToolbarButton label="Gras (Ctrl+B)" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold />
      </ToolbarButton>
      <ToolbarButton label="Italique (Ctrl+I)" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic />
      </ToolbarButton>
      <ToolbarButton
        label="Souligné (Ctrl+U)"
        active={state.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline />
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden />
      <ToolbarButton
        label="Liste à puces"
        active={state.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List />
      </ToolbarButton>
      <ToolbarButton
        label="Liste numérotée"
        active={state.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered />
      </ToolbarButton>
      <span className="mx-1 h-5 w-px bg-border" aria-hidden />
      <ToolbarButton label="Annuler (Ctrl+Z)" disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()}>
        <Undo2 />
      </ToolbarButton>
      <ToolbarButton label="Rétablir (Ctrl+Y)" disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()}>
        <Redo2 />
      </ToolbarButton>
    </div>
  );
}

const PROSE =
  "text-sm leading-relaxed [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-6 [&_li>p]:my-0";

/**
 * A writing zone with Word-like formatting: a toolbar and the usual shortcuts
 * (Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+Z), and pasting from Word keeps bold, italic,
 * underline and lists. [value] and [onChange] carry the saved string (see
 * parseRichText); an empty editor reports "".
 */
export function RichTextEditor({
  value,
  onChange,
  id,
  ariaLabel,
  className,
}: Readonly<{
  value: string;
  onChange: (value: string) => void;
  id?: string;
  ariaLabel?: string;
  className?: string;
}>) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: parseRichText(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: cn("min-h-28 px-3 py-2 outline-none", PROSE),
        ...(id ? { id } : {}),
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor: current }) => {
      const doc = current.getJSON();
      onChange(hasRichText(doc) ? JSON.stringify(doc) : "");
    },
  });

  // A value replaced from outside (the form reset after a save) reloads the editor.
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const current = hasRichText(editor.getJSON()) ? JSON.stringify(editor.getJSON()) : "";
    if (current !== value) editor.commands.setContent(parseRichText(value) ?? "", { emitUpdate: false });
  }, [editor, value]);

  return (
    <div
      className={cn(
        "rounded-md border bg-transparent shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
        className,
      )}
    >
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );
}

/** Read-only display of a writing zone's saved text, with its formatting. */
export function RichTextView({
  value,
  empty = "—",
  className,
}: Readonly<{ value: string | null | undefined; empty?: string; className?: string }>) {
  const doc = parseRichText(value);
  const editor = useEditor(
    {
      extensions: EXTENSIONS,
      content: doc,
      editable: false,
      immediatelyRender: false,
      editorProps: { attributes: { class: cn(PROSE, className) } },
    },
    [value],
  );
  if (!hasRichText(doc)) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return <EditorContent editor={editor} />;
}
