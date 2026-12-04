"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useFunctionalStorage } from "@/components/privacy-provider";
import { DEFAULT_READER_STATE, parseReaderState, readerStorageKey, stateSchema, type ReaderCommand, type ReaderState } from "./state";

type Snapshot = { state: ReaderState; revision: number };
const unavailable = Symbol("reader unavailable");
const authorizationRequired = Symbol("reader privacy authorization required");
type ReaderSnapshot = Snapshot | typeof unavailable | typeof authorizationRequired;
const snapshots = new Map<string, ReaderSnapshot>();
const loading = new Map<string, Promise<void>>();
const writes = new Map<string, Promise<boolean>>();
const listeners = new Set<() => void>();
const serverSnapshot = () => undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function publish(userId: string, snapshot: ReaderSnapshot) {
  const previous = snapshots.get(userId);
  if (typeof snapshot === "object" && typeof previous === "object" && previous.revision >= snapshot.revision) return;
  snapshots.set(userId, snapshot);
  for (const listener of listeners) listener();
}

async function request(userId: string, command?: ReaderCommand): Promise<Snapshot> {
  const headers = { "x-journal-reader": userId, ...(command && { "content-type": "application/json" }) };
  const response = await fetch("/api/reader", {
    headers, method: command ? "POST" : "GET", cache: "no-store",
    ...(command && { body: JSON.stringify(command), keepalive: command.action === "article" }),
  });
  if (response.status === 428) throw authorizationRequired;
  if (!response.ok) throw new Error("Reader data unavailable");
  const data = await response.json();
  if (!Number.isSafeInteger(data.revision) || data.revision < 0) throw new Error("Invalid reader revision");
  return { state: stateSchema.parse(data.state), revision: data.revision };
}

function legacyState(userId: string) {
  try {
    const value = window.localStorage.getItem(readerStorageKey(userId));
    return value ? parseReaderState(value) : undefined;
  } catch {
    return undefined;
  }
}

function load(userId: string, allowLegacyImport: boolean) {
  if (loading.has(userId)) return;
  const requestInProgress = (async () => {
    try {
      const snapshot = await request(userId);
      publish(userId, snapshot);
      const legacy = allowLegacyImport && snapshot.revision === 0 ? legacyState(userId) : undefined;
      if (legacy) publish(userId, await request(userId, { action: "import", state: legacy }));
    } catch (error) {
      if (error === authorizationRequired) publish(userId, authorizationRequired);
      else if (!snapshots.get(userId)) publish(userId, unavailable);
    } finally {
      loading.delete(userId);
    }
  })();
  loading.set(userId, requestInProgress);
}

export function useReaderState(enabled = true) {
  const { isLoaded, userId } = useAuth();
  const allowLegacyImport = useFunctionalStorage() === true;
  const key = isLoaded && userId ? userId : null;
  const getSnapshot = useCallback(() => key ? snapshots.get(key) : undefined, [key]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, serverSnapshot);

  const retry = useCallback(() => {
    if (key && enabled) load(key, allowLegacyImport);
  }, [allowLegacyImport, enabled, key]);

  useEffect(() => {
    if (!enabled || !key) return;
    let active = true;
    const inFlight = loading.get(key);
    if (inFlight && allowLegacyImport) void inFlight.then(() => { if (active) retry(); });
    else retry();
    window.addEventListener("focus", retry);
    return () => { active = false; window.removeEventListener("focus", retry); };
  }, [allowLegacyImport, enabled, key, retry]);

  const update = useCallback((command: ReaderCommand) => {
    if (!key) return Promise.resolve(false);
    const pending = (async () => {
      try {
        await writes.get(key);
        await loading.get(key);
        publish(key, await request(key, command));
        return true;
      } catch (error) {
        if (error === authorizationRequired) publish(key, authorizationRequired);
        return false;
      }
    })();
    writes.set(key, pending);
    void pending.then(() => { if (writes.get(key) === pending) writes.delete(key); });
    return pending;
  }, [key]);

  return {
    state: typeof snapshot === "object" ? snapshot.state : DEFAULT_READER_STATE,
    available: typeof snapshot === "object",
    authorizationRequired: snapshot === authorizationRequired,
    isLoaded: isLoaded && (!key || snapshot !== undefined),
    userId, update, retry,
  };
}
