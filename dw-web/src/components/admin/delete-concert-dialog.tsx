"use client";

import * as React from "react";
import { Loader2, X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { HttpError } from "@/lib/http-error";
import type { Concert } from "@/lib/api-schemas";

interface DeleteConcertDialogProps {
  concert: Concert | null;
  onClose: () => void;
}

async function deleteConcert(concertId: string): Promise<void> {
  const res = await fetch(`/api/admin/concerts/${concertId}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok && res.status !== 204) {
    const body = await res.json().catch(() => ({ message: "Failed to delete concert" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to delete concert");
  }
}

/**
 * DeleteConcertDialog — AlertDialog confirmation before deleting a concert.
 *
 * Uses AlertDialog (not Dialog) to prevent accidental dismissal by clicking
 * the backdrop — appropriate for destructive confirmations.
 */
export function DeleteConcertDialog({ concert, onClose }: DeleteConcertDialogProps) {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: deleteConcert,
    onSuccess: async () => {
      toast.success("Delete successfully.");
      onClose();
      await queryClient.invalidateQueries({ queryKey: ["admin", "concerts"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
    onError: () => {
      toast.error("Failed to delete concert.");
    },
  });

  function handleConfirmDelete() {
    if (concert) {
      deleteMutation.mutate(concert.id);
    }
  }

  return (
    <AlertDialog
      open={concert !== null}
      onOpenChange={(open) => {
        if (!open && !deleteMutation.isPending) onClose();
      }}
    >
      <AlertDialogContent className="max-w-sm">
        {/* Red X circle icon */}
        <div className="flex justify-center mb-2">
          <div className="rounded-full bg-destructive p-2">
            <X className="size-5 text-destructive-foreground" aria-hidden="true" />
          </div>
        </div>

        <AlertDialogTitle className="text-center text-base font-semibold text-foreground">
          Are you sure to delete?
        </AlertDialogTitle>
        <AlertDialogDescription className="text-center text-sm text-muted-foreground">
          &ldquo;{concert?.name}&rdquo;
        </AlertDialogDescription>

        <AlertDialogFooter className="flex gap-2 justify-center sm:justify-center mt-4">
          <AlertDialogCancel className="flex-1" disabled={deleteMutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={handleConfirmDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "Yes, Delete"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
