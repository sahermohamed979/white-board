"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/src/features/v3/realtime/lib/supabase-client";

export type ChannelStatus =
  | "INITIALIZING"
  | REALTIME_SUBSCRIBE_STATES
  | "CLOSED";

export type PresenceState = Record<string, unknown[]>;
export type PresenceListener = (state: PresenceState) => void;
export type BroadcastEvent =
  | "element:create"
  | "element:update"
  | "element:delete"
  | "cursor:move"
  | "drawing:stream"
  | "drawing:end"
  | "session:end";
export type BroadcastListener = (payload: unknown) => void;

/**
 * Manages the Supabase RealtimeChannel lifecycle for a specific board.
 * Sets up broadcast (self: false) and presence (key: participantId).
 */
export function useRealtimeChannel(
  boardId: string,
  participantId: string,
  enabled = true,
) {
  const [status, setStatus] = useState<ChannelStatus>("INITIALIZING");
  const [channelInstance, setChannelInstance] =
    useState<RealtimeChannel | null>(null);

  // Channel kept in ref to avoid re-renders and stale closures
  const isMountedRef = useRef(true);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const presenceListenersRef = useRef(new Set<PresenceListener>());
  const broadcastListenersRef = useRef(
    new Map<BroadcastEvent, Set<BroadcastListener>>(),
  );

  useEffect(() => {
    isMountedRef.current = true;
    const presenceListeners = presenceListenersRef.current;
    const broadcastListeners = broadcastListenersRef.current;

    return () => {
      isMountedRef.current = false;
      presenceListeners.clear();
      broadcastListeners.clear();
    };
  }, []);

  const teardownChannel = useCallback((channel: RealtimeChannel) => {
    if (channelRef.current === channel) {
      channelRef.current = null;
    }

    void channel
      .unsubscribe()
      .catch(() => {})
      .finally(() => {
        void getSupabaseBrowserClient().removeChannel(channel);
      });
  }, []);

  const disconnect = useCallback(() => {
    const channel = channelRef.current;
    if (!channel) return;

    teardownChannel(channel);
    if (isMountedRef.current) {
      setChannelInstance(null);
      setStatus("CLOSED");
    }
  }, [teardownChannel]);

  useEffect(() => {
    // Skip if running during SSR or if boardId is missing
    if (typeof window === "undefined" || !boardId || !participantId || !enabled) return;

    let isEffectActive = true;
    const supabase = getSupabaseBrowserClient();

    const channel = supabase.channel(`board:${boardId}`, {
      config: {
        broadcast: {
          self: false,
        },
        presence: {
          key: participantId,
        },
      },
    });

    const dispatchPresence = () => {
      if (!isEffectActive) return;
      const state = channel.presenceState() as PresenceState;
      for (const listener of presenceListenersRef.current) {
        listener(state);
      }
    };

    channel.on("presence", { event: "sync" }, dispatchPresence);
    channel.on("presence", { event: "join" }, dispatchPresence);
    channel.on("presence", { event: "leave" }, dispatchPresence);

    const broadcastEvents: BroadcastEvent[] = [
      "element:create",
      "element:update",
      "element:delete",
      "cursor:move",
      "drawing:stream",
      "drawing:end",
      "session:end",
    ];

    for (const event of broadcastEvents) {
      channel.on(
        "broadcast",
        { event },
        ({ payload }: { payload: unknown }) => {
          if (!isEffectActive) return;
          for (const listener of broadcastListenersRef.current.get(event) ??
            []) {
            listener(payload);
          }
        },
      );
    }

    channelRef.current = channel;
    channel.subscribe(
      (channelStatus: REALTIME_SUBSCRIBE_STATES, err?: Error) => {
        if (!isEffectActive || !isMountedRef.current) return;
        setStatus(channelStatus);

        if (err) {
          console.error("[Sketchly Realtime] Subscribe error:", err);
        }
      },
    );
    setChannelInstance(channel);

    return () => {
      isEffectActive = false;
      if (channelRef.current === channel) {
        teardownChannel(channel);
      }
      if (isMountedRef.current) {
        setChannelInstance(null);
        setStatus("CLOSED");
      }
    };
  }, [boardId, enabled, participantId, teardownChannel]);

  const registerPresenceListener = useCallback((listener: PresenceListener) => {
    presenceListenersRef.current.add(listener);
    const channel = channelRef.current;
    if (channel) {
      listener(channel.presenceState() as PresenceState);
    }

    return () => {
      presenceListenersRef.current.delete(listener);
    };
  }, []);

  const registerBroadcastListener = useCallback(
    (event: BroadcastEvent, listener: BroadcastListener) => {
      const listeners = broadcastListenersRef.current.get(event) ?? new Set();
      listeners.add(listener);
      broadcastListenersRef.current.set(event, listeners);

      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          broadcastListenersRef.current.delete(event);
        }
      };
    },
    [],
  );

  return {
    status,
    channel: channelInstance,
    participantId,
    disconnect,
    registerPresenceListener,
    registerBroadcastListener,
  } as const;
}
