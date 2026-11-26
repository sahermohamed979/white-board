import { useMutation, useQuery } from "@tanstack/react-query";
import { useBoardStore } from "@/src/features/v1/store/board-store";
import {
  CreateShareLinkApiResponse,
  CreateShareLinkVariables,
  SharedBoardPayload,
} from "@/src/features/v1/types/share.types";
import { ApiResponse } from "@/src/shared/types/response-types";

async function postShareLink(
  boardId: string,
  data: CreateShareLinkVariables["data"],
): Promise<{ statusCode: number; body: CreateShareLinkApiResponse }> {
  const response = await fetch(`/api/boards/${boardId}/share`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data,
    }),
  });
  const body: CreateShareLinkApiResponse = await response.json();

  return { statusCode: response.status, body };
}

export function useCreateShareLink() {
  const createLinkMutation = useMutation<
    CreateShareLinkApiResponse,
    Error,
    CreateShareLinkVariables
  >({
    mutationFn: async ({ boardId, data }) => {
      let result = await postShareLink(boardId, data);

      // If the persisted local boardId already exists on the server without an owner cookie
      // (e.g. from a realtime session, expired cookie, or pre-SEC-02 board), fork to a fresh boardId.
      if (result.statusCode === 403) {
        const nextBoardId = crypto.randomUUID();
        useBoardStore.getState().setCurrentBoardId(nextBoardId);
        result = await postShareLink(nextBoardId, data);
      }

      if (!result.body.status) {
        throw new Error(result.body.message ?? "Failed to create share link");
      }

      return result.body;
    },
    onError: () => {
      // Error surfaced in caller / mutation state
    },
  });

  return createLinkMutation;
}

export function useRevalidateLink(token: string) {
  const revalidateLink = useQuery({
    queryKey: ["share-link", token],
    queryFn: async () => {
      const response = await fetch(`/api/share/${token}`);
      const data :ApiResponse<SharedBoardPayload>  = await response.json();
      if (!data.status) {
        throw new Error(data.message ?? "Failed to load share link");
      }
     
      return data.payload  ;
    },
    retry: 1,
    refetchOnReconnect: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    enabled: !!token,
    staleTime: 60 * 60 * 1000,
  });

  return revalidateLink;
}
