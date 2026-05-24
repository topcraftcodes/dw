"use client";

import Link from "next/link";
import { AccessLevelCard } from "@/components/access-level-card";
import { BrandMark } from "@/components/brand-mark";

/**
 * Authenticated users are redirected to their role home by proxy.ts before
 * this page renders — no client-side redirect hook needed here.
 */
const DESCRIPTION =
  "Lorem ipsum dolor sit amet consectetur. Elit purus nam gravida porttitor nibh urna sit ornare a. Proin dolor morbi id ornare aenean non";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-muted">
      <div className="bg-background px-8 py-5 sm:px-12">
        <BrandMark />
      </div>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6">
        <h1 className="text-center text-3xl font-bold text-foreground sm:text-4xl">
          Select Access Level
        </h1>
        <p className="mt-3 max-w-md text-center text-sm text-muted-foreground">
          Lorem ipsum dolor sit amet consectetur. Elit purus nam.
        </p>

        <div className="mt-10 grid w-full max-w-[960px] grid-cols-1 gap-10 md:grid-cols-2">
          {/* User card — CTA navigates to /login */}
          <Link href="/login" className="block w-full">
            <AccessLevelCard
              variant="default"
              iconSrc="/icons/profile-box.svg"
              title="User"
              description={DESCRIPTION}
              ctaLabel="Enter Workspace"
            />
          </Link>

          {/* Administrator card — CTA navigates to /admin/login */}
          <Link href="/admin/login" className="block w-full">
            <AccessLevelCard
              variant="secondary"
              iconSrc="/icons/profile-setting.svg"
              title="Administrator"
              description={DESCRIPTION}
              ctaLabel="Enter Portal"
            />
          </Link>
        </div>
      </main>
    </div>
  );
}
