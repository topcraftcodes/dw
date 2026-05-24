"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Save, Users, Loader2 } from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { InputWithIcon } from "@/components/auth/input-with-icon";
import { HttpError } from "@/lib/http-error";
import { createConcertSchema, type CreateConcertInput } from "@/lib/api-schemas";

interface CreateConcertFormProps {
  /** Called after a successful create so the parent can switch to the overview tab. */
  onSuccess: () => void;
}

async function postCreateConcert(data: CreateConcertInput): Promise<void> {
  const res = await fetch("/api/admin/concerts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    credentials: "same-origin",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Failed to create concert" })) as { message?: string };
    throw new HttpError(res.status, body.message ?? "Failed to create concert");
  }
}

/**
 * CreateConcertForm — form for creating a new concert (ADMIN only).
 *
 * Layout: Concert Name + Total of seat on one row, Description full-width below,
 * Save button right-aligned.
 */
export function CreateConcertForm({ onSuccess }: CreateConcertFormProps) {
  const queryClient = useQueryClient();

  const form = useForm<CreateConcertInput>({
    resolver: zodResolver(createConcertSchema),
    defaultValues: {
      name: "",
      description: "",
      totalSeats: undefined,
    },
  });

  const createMutation = useMutation({
    mutationFn: postCreateConcert,
    onSuccess: async () => {
      toast.success("Create successfully.");
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ["admin", "concerts"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      onSuccess();
    },
    onError: () => {
      toast.error("Failed to create concert.");
    },
  });

  function handleSubmit(data: CreateConcertInput) {
    createMutation.mutate(data);
  }

  return (
    <div className="bg-card rounded-xl border border-border p-6">
      <h2 className="text-xl font-semibold text-secondary mb-2">Create</h2>
      <hr className="border-border mb-6" />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Concert Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Concert Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Please input concert name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Total of seat */}
            <FormField
              control={form.control}
              name="totalSeats"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total of seat</FormLabel>
                  <FormControl>
                    <InputWithIcon
                      leadingIcon={<Users className="size-4" />}
                      type="number"
                      min={1}
                      placeholder="Please input total of seat"
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        field.onChange(val === "" ? undefined : Number(val));
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {/* Description */}
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Please input description"
                    rows={4}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Save button — right-aligned */}
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="secondary"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
