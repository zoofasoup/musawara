// Block editor on Plate (MIT) for project pages (audit roadmap PR 2): text, H1–H3, quote, bullet / numbered / to-do lists, divider.
// Markdown shortcuts (# , - , 1. , [] , > , ---), "/" opens the block menu, a drag handle moves blocks. The document is Plate
// JSON (lossless: to-do ticks, nesting). Load it through `BlockEditor`; the Plate code only ships when this file is imported lazily.
// Everything Plate draws goes through our own small components here, styled from the admin theme tokens (.block-editor in index.css).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import type { Value } from "platejs";
import { Plate, PlateContent, PlateElement, createPlatePlugin, usePlateEditor, type PlateElementProps, type RenderNodeWrapper } from "platejs/react";
import { BoldPlugin, ItalicPlugin, BlockquotePlugin, H1Plugin, H2Plugin, H3Plugin, HorizontalRulePlugin } from "@platejs/basic-nodes/react";
import { BlockquoteRules, BoldRules, HeadingRules, HorizontalRuleRules, ItalicRules } from "@platejs/basic-nodes";
import { IndentPlugin } from "@platejs/indent/react";
import { ListPlugin, useTodoListElement, useTodoListElementState } from "@platejs/list/react";
import { BulletedListRules, OrderedListRules, TaskListRules, toggleList } from "@platejs/list";
import { DndPlugin, useDraggable, useDropLine } from "@platejs/dnd";
import { Checkbox } from "@/components/ui/checkbox";
import { useT } from "../../context/LangContext";

const H = (Tag: "h1" | "h2" | "h3" | "blockquote") => (props: PlateElementProps) => <PlateElement as={Tag} {...props} />;
const Hr = (props: PlateElementProps) => (
  <PlateElement {...props}>
    <div contentEditable={false} className="py-2"><hr className="border-border" /></div>
    {props.children}
  </PlateElement>
);

// Lists are paragraphs with an indent and a list style (Plate's "indent list"); this draws the bullet, number or checkbox.
function TodoMarker({ element }: { element: PlateElementProps["element"] }) {
  const t = useT();
  const { checkboxProps } = useTodoListElement(useTodoListElementState({ element }));
  return (
    <span contentEditable={false} className="absolute -left-6 top-1">
      <Checkbox checked={checkboxProps.checked} onCheckedChange={(v) => checkboxProps.onCheckedChange(Boolean(v))} aria-label={t("Done")} />
    </span>
  );
}
function ListItem(props: PlateElementProps & { children: ReactNode }) {
  const { listStyleType, listStart, checked } = props.element as any;
  const todo = listStyleType === "todo";
  const Tag = listStyleType === "decimal" ? "ol" : "ul";
  return (
    <Tag className="relative m-0 pl-1" style={{ listStyleType: todo ? "none" : listStyleType }} start={listStart}>
      {todo && <TodoMarker element={props.element} />}
      <li className={todo && checked ? "text-muted line-through" : ""}>{props.children}</li>
    </Tag>
  );
}
const BlockList: RenderNodeWrapper = ({ element }) => {
  if (!(element as any).listStyleType) return;
  return (p) => <ListItem {...(p as any)} />;
};

// @mention: an inline, uneditable chip for a team member. Saved as { type: "mention", userId, value: name }; the server tells the person.
function Mention(props: PlateElementProps) {
  const { value } = props.element as any;
  return (
    <PlateElement {...props} as="span" className="rounded-md bg-[var(--accent)]/10 px-1 font-medium text-[var(--accent)]">
      <span contentEditable={false}>@{value}</span>
      {props.children}
    </PlateElement>
  );
}
const MentionPlugin = createPlatePlugin({ key: "mention", node: { isElement: true, isInline: true, isVoid: true, component: Mention } });

// Drag handle on every top-level block.
function DropLine() {
  const { dropLine } = useDropLine();
  if (!dropLine) return null;
  return <div className={`pointer-events-none absolute inset-x-0 h-0.5 bg-[var(--accent)] ${dropLine === "top" ? "-top-px" : "-bottom-px"}`} />;
}
function Draggable(props: PlateElementProps & { children: ReactNode }) {
  const t = useT();
  const { isDragging, nodeRef, handleRef } = useDraggable({ element: props.element });
  return (
    <div className={`group relative ${isDragging ? "opacity-40" : ""}`}>
      <div contentEditable={false} className="absolute -left-8 top-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <button ref={handleRef} type="button" aria-label={t("Drag to move block")} className="flex h-6 w-6 cursor-grab items-center justify-center rounded-md text-muted hover:bg-surface2 hover:text-ink">⋮⋮</button>
      </div>
      <div ref={nodeRef}>{props.children}<DropLine /></div>
    </div>
  );
}
const BlockDraggable: RenderNodeWrapper = ({ path, editor }) => {
  if (path?.length !== 1 || editor.dom.readOnly) return;
  return (p) => <Draggable {...(p as any)} />;
};

// "/" menu: the block types a person can turn the current line into.
type Choice = { label: string; hint: string; run: (e: any) => void };
const CHOICES: Choice[] = [
  { label: "Text", hint: "plain paragraph", run: (e) => e.tf.toggleBlock("p") },
  { label: "Heading 1", hint: "#", run: (e) => e.tf.toggleBlock("h1") },
  { label: "Heading 2", hint: "##", run: (e) => e.tf.toggleBlock("h2") },
  { label: "Heading 3", hint: "###", run: (e) => e.tf.toggleBlock("h3") },
  { label: "To-do", hint: "[]", run: (e) => toggleList(e, { listStyleType: "todo" }) },
  { label: "Bulleted list", hint: "-", run: (e) => toggleList(e, { listStyleType: "disc" }) },
  { label: "Numbered list", hint: "1.", run: (e) => toggleList(e, { listStyleType: "decimal" }) },
  { label: "Quote", hint: ">", run: (e) => e.tf.toggleBlock("blockquote") },
  { label: "Divider", hint: "---", run: (e) => e.tf.insertNodes({ type: "hr", children: [{ text: "" }] }) },
];

function SlashMenu({ editor, at, onClose, choices = CHOICES, label = "Choose a block type", plain = false }: { editor: any; at: { x: number; y: number }; onClose: () => void; choices?: Choice[]; label?: string; plain?: boolean }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const list = choices.filter((c) => (plain ? c.label : t(c.label)).toLowerCase().includes(q.toLowerCase()));
  // The "/" itself is in the text; the query is typed into the menu only, so removing one character is enough.
  // Turning the block into another type re-renders it, which drops the browser selection: put the caret back at its end.
  const pick = (c: Choice) => {
    const block = editor.selection?.anchor.path[0] ?? 0;
    editor.tf.deleteBackward("character");
    c.run(editor);
    onClose();
    editor.tf.select(editor.api.end([block]));
    editor.tf.focus();
  };
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") { onClose(); return; }
      if (ev.key === "ArrowDown") { ev.preventDefault(); setI((x) => Math.min(x + 1, list.length - 1)); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
      else if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); if (list[i]) pick(list[i]); }
      else if (ev.key === "Backspace") { if (!q) onClose(); else { ev.preventDefault(); setQ((x) => x.slice(0, -1)); } }
      else if (ev.key.length === 1 && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); setQ((x) => x + ev.key); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
  return (
    <div role="listbox" aria-label={t(label)} className="fixed z-50 w-60 rounded-2xl border border-border bg-surface p-1 shadow-[var(--shadow-soft)]" style={{ left: at.x, top: at.y + 24 }}>
      {list.length === 0 && <p className="px-3 py-2 text-sm text-muted">{t("No match")}</p>}
      {list.map((c, n) => (
        <button key={c.label} type="button" role="option" aria-selected={n === i} onMouseDown={(e) => { e.preventDefault(); pick(c); }}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm ${n === i ? "bg-surface2 text-ink" : "text-ink2"}`}>
          <span>{plain ? c.label : t(c.label)}</span><span className="text-xs text-muted">{c.hint}</span>
        </button>
      ))}
    </div>
  );
}

export type SaveState = "" | "saving" | "saved" | "failed";

/** `value` is the Plate document (an array of blocks). `onSave` gets the whole document one second after the last change and may
 *  throw to show "failed". The editor keeps its own copy: change `key` to load a different document. */
export default function BlockEditor({ value, onSave, placeholder, label, people = [] }: { value: unknown[]; onSave: (doc: unknown[]) => Promise<void>; placeholder?: string; label: string; people?: Array<{ id: number; name: string }> }) {
  const t = useT();
  const editor = usePlateEditor({
    plugins: [
      BoldPlugin.configure({ inputRules: [BoldRules.markdown({ variant: "*" })] }),
      ItalicPlugin.configure({ inputRules: [ItalicRules.markdown({ variant: "_" })] }),
      H1Plugin.configure({ inputRules: [HeadingRules.markdown()] }).withComponent(H("h1")),
      H2Plugin.withComponent(H("h2")),
      H3Plugin.withComponent(H("h3")),
      BlockquotePlugin.configure({ inputRules: [BlockquoteRules.markdown()] }).withComponent(H("blockquote")),
      HorizontalRulePlugin.configure({ inputRules: [HorizontalRuleRules.markdown()] }).withComponent(Hr),
      IndentPlugin.configure({ inject: { targetPlugins: ["p", "h1", "h2", "h3", "blockquote"] } }),
      ListPlugin.configure({
        inject: { targetPlugins: ["p", "h1", "h2", "h3", "blockquote"] },
        inputRules: [BulletedListRules.markdown({ variant: "-" }), BulletedListRules.markdown({ variant: "*" }), OrderedListRules.markdown({ variant: "." }), TaskListRules.markdown()],
        render: { belowNodes: BlockList },
      }),
      DndPlugin.configure({ render: { aboveNodes: BlockDraggable } }),
      MentionPlugin,
    ],
    value: (value.length ? value : [{ type: "p", children: [{ text: "" }] }]) as Value,
  });
  // Each editor listens for drags on its own wrapper: the HTML5 backend refuses to attach twice to the same root, and a task sheet
  // can open over a project page that already holds an editor.
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [slash, setSlash] = useState<{ x: number; y: number; kind: "block" | "person" } | null>(null);
  const peopleChoices: Choice[] = people.map((p) => ({ label: p.name, hint: "", run: (e) => { e.tf.insertNodes({ type: "mention", userId: p.id, value: p.name, children: [{ text: "" }] }); e.tf.insertText(" "); } }));
  const [state, setState] = useState<SaveState>("");
  const timer = useRef<number>(undefined);
  const latest = useRef(onSave);
  latest.current = onSave;
  const dirty = useRef(false);

  const flush = async () => {
    window.clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    setState("saving");
    try { await latest.current(editor.children as unknown[]); setState("saved"); } catch { dirty.current = true; setState("failed"); }
  };
  const changed = () => {
    dirty.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 1000);
  };
  // Leaving the page with an unsaved change: save it now.
  useEffect(() => () => { if (dirty.current) void flush(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const help = useMemo(() => t("Type / to pick a block, @ to mention someone. Shortcuts: # heading, - bullet, 1. numbered, [] to-do, > quote, --- divider."), [t]);

  return (
    <div ref={setRoot}>
    {root && <DndProvider backend={HTML5Backend} options={{ rootElement: root }}>
      <Plate editor={editor} onValueChange={changed}>
        <div className="relative pl-8">
          <PlateContent
            className="block-editor min-h-40 text-[15px] leading-7 text-ink"
            placeholder={placeholder}
            aria-label={label}
            onBlur={() => void flush()}
            onKeyDown={(e) => {
              const kind = e.key === "/" ? "block" : e.key === "@" && people.length ? "person" : null;
              if (kind && !slash) {
                const r = window.getSelection()?.getRangeAt(0).getBoundingClientRect();
                if (r) setTimeout(() => setSlash({ x: r.left, y: r.top, kind }), 0);
              }
            }}
          />
        </div>
      </Plate>
      {slash && <SlashMenu editor={editor} at={slash} onClose={() => setSlash(null)} {...(slash.kind === "person" ? { choices: peopleChoices, label: "Mention a person", plain: true } : {})} />}
      <p className="mt-2 flex justify-between gap-3 text-xs text-muted">
        <span>{help}</span>
        <span aria-live="polite">{state === "saving" ? t("Saving…") : state === "saved" ? t("Saved") : state === "failed" ? t("Could not save, will retry on the next change") : ""}</span>
      </p>
    </DndProvider>}
    </div>
  );
}
