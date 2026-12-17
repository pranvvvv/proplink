"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChatLayout, ChatMessageList, ChatMessage, ChatMessageBubble, ChatComposer, ChatSystemMessage } from "@astryxdesign/core/Chat";
import { Markdown } from "@astryxdesign/core/Markdown";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Heading } from "@astryxdesign/core/Heading";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Banner } from "@astryxdesign/core/Banner";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Elevator } from "@lucasmarkes/hairline/react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { LogoMark } from "../Logo";
import { MediaUploader } from "../MediaUploader";
import { AuthForm, type AuthedUser } from "../AuthForm";
import { ReviewCard } from "./ReviewCard";
import { PublishedCard } from "./PublishedCard";
import {
  advance, greeting, initialState, progress, reply, setMedia, startEdit, userMsg, say,
  type AgentMessage, type AgentState, type Profile,
} from "@/lib/listing/agent";
import { CATEGORIES, type MediaRef } from "@/lib/listing/schema";

const STORAGE = "pl_draft_v1";
type Published = { id: string; slug: string; title: string };
type Saved = { state: AgentState; messages: AgentMessage[] };

export type ChatUser = (Profile & { expired?: boolean }) | null;

export function ChatAgent({ user: initialUser }: { user: ChatUser }) {
  const router = useRouter();
  const params = useSearchParams();
  const [user, setUser] = useState<ChatUser>(initialUser);
  const [state, setState] = useState<AgentState>(initialState);
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [composer, setComposer] = useState("");
  const [multi, setMulti] = useState<string[]>([]);
  const [published, setPublished] = useState<Published | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  const ctx = useMemo(() => ({ loggedIn: !!user, profile: user }), [user]);

  // Load or resume a draft
  useEffect(() => {
    let saved: Saved | null = null;
    if (params.get("new") !== "1") {
      try { saved = JSON.parse(localStorage.getItem(STORAGE) || "null"); } catch {}
    } else {
      localStorage.removeItem(STORAGE);
    }
    /* eslint-disable react-hooks/set-state-in-effect -- restoring a saved draft from localStorage on mount */
    if (saved?.messages?.length) {
      setState(saved.state);
      setMessages(saved.messages);
    } else {
      setMessages(greeting(initialUser?.name));
    }
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded || published) return;
    const started = messages.some((m) => m.role === "user");
    if (started) localStorage.setItem(STORAGE, JSON.stringify({ state, messages } satisfies Saved));
  }, [state, messages, loaded, published]);

  const started = messages.some((m) => m.role === "user") || !!published;
  useEffect(() => {
    document.body.dataset.chatting = started ? "1" : "";
    return () => { document.body.dataset.chatting = ""; };
  }, [started]);

  const respond = useCallback((fn: () => { state: AgentState; out: AgentMessage[] }) => {
    setTyping(true);
    const delay = 320 + Math.random() * 380;
    setTimeout(() => {
      const r = fn();
      setState(r.state);
      setMessages((m) => [...m, ...r.out]);
      setMulti([]);
      setTyping(false);
    }, delay);
  }, []);

  const send = useCallback((text: string, shown?: string) => {
    const t = text.trim();
    if (!t || typing) return;
    setMessages((m) => [...m, userMsg(shown ?? t)]);
    setComposer("");
    respond(() => reply(stateRef.current, t, ctx));
  }, [ctx, respond, typing]);

  function restart() {
    localStorage.removeItem(STORAGE);
    setPublished(null);
    setPublishError(null);
    setState(initialState());
    setMessages(greeting(user?.name));
  }

  function onAuthed(u: AuthedUser) {
    const profile: Profile = { name: u.name, phone: u.phone ? `+91 ${u.phone.slice(0, 5)} ${u.phone.slice(5)}` : null, email: u.email, company: u.company };
    setUser(profile);
    setMessages((m) => [...m, say(`✅ You're signed in as **${u.name}**. Your 3-day free trial has started.`)]);
    respond(() => advance(stateRef.current, { loggedIn: true, profile }));
    router.refresh();
  }

  async function publish() {
    setPublishing(true);
    setPublishError(null);
    try {
      const res = await fetch("/api/listings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category: state.category, data: state.data }) });
      const j = await res.json();
      if (res.status === 402) throw new Error("Your free trial has ended. Subscribe for ₹349/month to publish — your draft is saved.");
      if (!res.ok) throw new Error(j.error || "Couldn't publish. Please try again.");
      setPublished(j);
      localStorage.removeItem(STORAGE);
      router.refresh();
    } catch (e) {
      setPublishError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const p = progress(state);

  function renderWidget(m: AgentMessage) {
    const w = m.widget;
    if (!w || m !== lastAssistant || published) return null;
    switch (w.type) {
      case "categories":
        return (
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {CATEGORIES.map((c) => (
              <li key={c.id}>
                <ClickableCard label={c.label} onClick={() => send(c.label)} padding={3} width="100%">
                  <span className="flex items-center gap-3">
                    <span className="text-2xl" aria-hidden>{c.emoji}</span>
                    <span className="flex min-w-0 flex-col">
                      <Text weight="semibold" size="sm">{c.label}</Text>
                      <span className="hidden sm:block"><Text type="supporting" color="secondary">{c.blurb}</Text></span>
                    </span>
                  </span>
                </ClickableCard>
              </li>
            ))}
          </ul>
        );
      case "choice":
        return (
          <span className="flex flex-wrap gap-2">
            {w.options.map((o) => <Button key={o} label={o} size="sm" onClick={() => send(o)} />)}
            {w.optional && <Button label="Skip" size="sm" variant="ghost" onClick={() => send("skip", "Skip")} />}
          </span>
        );
      case "multi":
        return (
          <span className="flex flex-col gap-3">
            <span className="flex flex-wrap gap-2">
              {w.options.map((o) => {
                const on = multi.includes(o);
                return (
                  <Button key={o} label={o} size="sm" variant={on ? "primary" : "secondary"} icon={on ? <Check size={14} /> : undefined}
                    onClick={() => setMulti((x) => (on ? x.filter((y) => y !== o) : [...x, o]))} />
                );
              })}
            </span>
            <span className="flex gap-2">
              <Button label={multi.length ? `Done (${multi.length})` : "Done"} variant="primary" size="sm" isDisabled={!multi.length} onClick={() => send(multi.join(", "))} />
              {w.optional && <Button label="Skip" size="sm" variant="ghost" onClick={() => send("skip", "Skip")} />}
            </span>
          </span>
        );
      case "media": {
        const files = (state.data[w.fieldKey] as MediaRef[] | undefined) || [];
        return (
          <span className="flex flex-col gap-3">
            <MediaUploader kind={w.kind} value={files} onChange={(v) => setState((s) => setMedia(s, w.fieldKey, v))} />
            <span className="flex gap-2">
              <Button label={files.length ? `Done — ${files.length} added` : "Done"} variant="primary" size="sm" isDisabled={!files.length && !w.optional}
                onClick={() => send(files.length ? "done" : "skip", files.length ? `Done ✓ ${files.length} uploaded` : "Skip")} />
              {w.optional && !files.length && <Button label="Skip" size="sm" variant="ghost" onClick={() => send("skip", "Skip")} />}
            </span>
          </span>
        );
      }
      case "description": {
        const draft = String(state.data.descriptionDraft || "");
        return (
          <span className="flex flex-col gap-3">
            <blockquote className="rounded-md border-l-4 border-accent bg-surface px-4 py-3 text-sm leading-relaxed">{draft}</blockquote>
            <span className="flex flex-wrap gap-2">
              <Button label="Use this" variant="primary" size="sm" icon={<Sparkles size={14} />} onClick={() => send("use this", "Use this description")} />
              <Button label="Edit it" size="sm" onClick={() => setComposer(draft)} />
            </span>
          </span>
        );
      }
      case "skip":
        return <span><Button label="Skip" size="sm" variant="ghost" onClick={() => send("skip", "Skip")} /></span>;
      case "auth":
        return (
          <section className="max-w-md rounded-lg border border-border bg-card p-4 shadow-sm">
            <AuthForm compact onDone={onAuthed} />
          </section>
        );
      case "profile":
        return (
          <span className="flex flex-wrap gap-2">
            <Button label="Yes, use my details" variant="primary" size="sm" onClick={() => send("yes", "Yes, use my details")} />
            <Button label="Use different details" size="sm" onClick={() => send("no", "Use different details")} />
          </span>
        );
      case "review":
        return state.category ? (
          <ReviewCard category={state.category} data={state.data} publishing={publishing} error={publishError}
            onEdit={(k) => { setMessages((m) => [...m, userMsg("Change this")]); respond(() => startEdit(stateRef.current, k, ctx)); }}
            onPublish={publish} />
        ) : null;
    }
  }

  const emptyHero = (
    <section className="flex w-full flex-col items-center gap-6 px-2 pt-4 sm:pt-8">
      <span className="grid w-full items-center gap-6 md:grid-cols-[1.2fr_0.8fr]">
        <span className="flex flex-col gap-4 text-center md:text-left">
          <Text type="label" color="accent" weight="semibold">For agents, brokers & developers</Text>
          <Heading level={1} type="display-2" textWrap="balance" color="primary">Stop flooding WhatsApp. Send one link.</Heading>
          <span className="hidden sm:block"><Text type="large" color="secondary" textWrap="pretty">
            Chat with the PropLink assistant. It asks the right questions for each property type, takes your photos, videos and documents,
            and builds a beautiful listing page you can share anywhere.
          </Text></span>
        </span>
        <span className="mx-auto hidden w-full max-w-[15rem] md:block" aria-hidden>
          <Elevator play intensity={0.6} label="Floors of a building" />
        </span>
      </span>
    </section>
  );

  return (
    <section className={`relative flex h-[calc(100dvh-57px)] flex-col ${started ? "" : "pl-gradient-hero"}`}>
      {user?.expired && (
        <span className="px-4 pt-3">
          <Banner status="warning" title="Your free trial has ended" description="You can still chat and prepare a listing. Subscribe for ₹349/month to publish and keep your links live."
            endContent={<Button label="Subscribe" variant="primary" size="sm" href="/billing" />} />
        </span>
      )}
      {started && (
        <span className="flex items-center gap-3 border-b border-border px-4 py-2">
          <span className="flex-1">
            {state.category && !published ? (
              <ProgressBar label="Listing progress" value={state.stage === "review" ? p.total : p.done} max={Math.max(1, p.total)} hasValueLabel
                formatValueLabel={(v, max) => `${Math.round((v / max) * 100)}% complete`} />
            ) : <Text type="supporting" color="secondary">Listing assistant</Text>}
          </span>
          <Button label="Start over" size="sm" variant="ghost" icon={<RotateCcw size={14} />} onClick={restart} />
        </span>
      )}
      <span className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col">
        <ChatLayout
          density="balanced"
          composer={
            <ChatComposer
              value={composer}
              onChange={setComposer}
              onSubmit={(v) => send(v)}
              placeholder={state.stage === "category" ? "Describe your property, e.g. 3 BHK flat for sale in Whitefield, 1.2 cr" : "Type your answer…"}
              isDisabled={!loaded}
            />
          }
        >
          <ChatMessageList align={started ? "bottom" : "top"} isStreaming={typing}>
            {!started && emptyHero}
            {messages.map((m) =>
              m.role === "user" ? (
                <ChatMessage key={m.id} sender="user">
                  <ChatMessageBubble>{m.text}</ChatMessageBubble>
                </ChatMessage>
              ) : (
                <ChatMessage key={m.id} sender="assistant" avatar={<LogoMark size={28} />}>
                  <span className="flex w-full flex-col gap-3">
                    <ChatMessageBubble variant="ghost"><Markdown density="compact">{m.text}</Markdown></ChatMessageBubble>
                    {renderWidget(m)}
                  </span>
                </ChatMessage>
              ),
            )}
            {typing && <ChatSystemMessage><span className="inline-flex items-center gap-1 text-secondary">Assistant is typing<span className="animate-pulse">…</span></span></ChatSystemMessage>}
            {published && (
              <ChatMessage sender="assistant" avatar={<LogoMark size={28} />}>
                <span className="flex w-full flex-col gap-3">
                  <PublishedCard {...published} />
                  <span className="flex gap-2">
                    <Button label="Create another listing" variant="secondary" size="sm" onClick={restart} />
                    <Button label="Go to my listings" variant="ghost" size="sm" href="/dashboard" />
                  </span>
                </span>
              </ChatMessage>
            )}
          </ChatMessageList>
        </ChatLayout>
      </span>
    </section>
  );
}
