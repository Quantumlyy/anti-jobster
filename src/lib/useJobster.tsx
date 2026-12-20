"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Action, ActionResult, JobsterAPI, Snapshot } from "./jobster";

const Context = createContext<JobsterAPI | null>(null);

export function useJobster() {
  const api = useContext(Context);
  if (!api) throw new Error("Missing JobsterProvider.");
  return api;
}

export function JobsterProvider({ children, withClerk }: { children: ReactNode; withClerk: boolean }) {
  return withClerk ? <ClerkSession>{children}</ClerkSession> : <Session>{children}</Session>;
}

function ClerkSession({ children }: { children: ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const clerk = useClerk();
  return (
    <Session key={userId ?? "demo"} ready={isLoaded} userId={userId} clerk={clerk}>
      {children}
    </Session>
  );
}

function Session({
  children, ready = true, userId, clerk,
}: {
  children: ReactNode;
  ready?: boolean;
  userId?: string | null;
  clerk?: ReturnType<typeof useClerk>;
}) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const request = useRef(0);
  const me = data?.me.id;
  const decisionId = data?.undoDecisionId;
  const signedIn = Boolean(userId);

  const run = useCallback(async (action?: Action, silent = false): Promise<ActionResult | null> => {
    if (!ready || pending.current) return null;
    const sequence = ++request.current;
    if (!silent) {
      pending.current = true;
      setBusy(true);
      setError(null);
    }
    const body = action && "card" in action
      ? { ...action, card: undefined, jobId: action.card.job.id, candidateId: action.card.candidate.id }
      : action?.type === "undo" ? { ...action, decisionId } : action;
    try {
      const res = await fetch(signedIn ? "/api/account" : "/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ? { ...body, actorId: me } : { type: "load" }),
      });
      const result = await res.json();
      if (sequence !== request.current) return null;
      if (!res.ok) {
        if (res.status === 401) setData(null);
        if (!silent || res.status === 401) setError(result.error ?? "Please try again.");
        return null;
      }
      setData(result.data);
      return result;
    } catch {
      if (!silent) setError("Couldn't connect to AntiJobster. Check your connection and try again.");
      return null;
    } finally {
      if (!silent) {
        pending.current = false;
        setBusy(false);
      }
    }
  }, [ready, signedIn, me, decisionId]);

  const refresh = useCallback(async () => { await run(); }, [run]);
  useEffect(() => {
    if (!ready || me) return;
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [ready, me, refresh]);

  useEffect(() => {
    if (!ready || !me) return;
    const poll = () => { if (!document.hidden) void run(undefined, true); };
    const timer = window.setInterval(poll, 15000);
    window.addEventListener("focus", poll);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", poll);
    };
  }, [ready, me, run]);

  return (
    <Context.Provider value={{
      data, busy: busy || !ready, error, act: run, refresh,
      clearError: () => setError(null),
      accountKey: userId ?? "demo", canSignIn: Boolean(clerk), signedIn,
      signIn: () => clerk?.openSignIn(),
      signOut: () => { void clerk?.signOut({ redirectUrl: "/" }); },
      manageAccount: () => clerk?.openUserProfile(),
    }}>
      {children}
    </Context.Provider>
  );
}
