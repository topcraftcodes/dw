# Concert UI Implementation Spec

**Target stories:** Story 03 (Admin concert CRUD) + Story 07 (User concert list + reserve/cancel)
**Stack:** Next.js (see AGENTS.md), React Query, react-hook-form + zod, shadcn/ui, sonner, lucide-react
**Token rule:** ALL colour references MUST use CSS theme tokens (e.g. `bg-secondary`, `text-destructive`). Never use hex literals. See `globals.css` for the full token map.

---

## 0. Theme Token Map (design colours → existing tokens)

| Design colour | Meaning | Token to use |
|---|---|---|
| Blue card heading / active tab underline / Reserve button / Save button | Brand blue (#0070a4) | `text-secondary` / `bg-secondary` / `text-accent` |
| Stat card "Total of seats" (blue fill) | Brand blue surface | `bg-secondary text-secondary-foreground` |
| Stat card "Reserve" (teal fill) | No exact teal token — see note below | `bg-[--stat-reserve]` via new token |
| Stat card "Cancel" (red fill) | Destructive surface | `bg-destructive text-white` |
| Cancel (reservation) button | Destructive | `variant="destructive"` (but use solid fill — see §2) |
| Delete button | Destructive | `variant="destructive"` |
| Delete dialog "Yes, Delete" | Destructive solid | `bg-destructive text-white hover:bg-destructive/90` |
| Active sidebar item background | Sidebar accent | `bg-sidebar-accent text-sidebar-accent-foreground` |
| Card surface | White | `bg-card text-card-foreground` |
| Body background | Off-white | `bg-background` |
| Muted text | Secondary text | `text-muted-foreground` |
| Success toast | Sonner richColors handles this | — |

### New token required: `--stat-reserve`

The teal "Reserve" stat card has no existing token. Add to `:root` in `globals.css`:

```css
--stat-reserve: #059669;          /* emerald-600 equivalent */
--color-stat-reserve: var(--stat-reserve);
```

And inside `@theme inline`:

```css
--color-stat-reserve: var(--stat-reserve);
```

Use as `bg-[--stat-reserve] text-white` on that single stat card. Do not introduce further one-off hex values.

---

## 1. App Shell Layout (`AppShell`)

### 1.1 Layout architecture

The authenticated pages (USER and ADMIN) replace the top `<Navbar>` with a left sidebar layout. Auth pages (`/login`, `/admin/login`, `/register`) keep their existing `AuthLayout` and are unaffected.

**Implementation approach:** Create a new layout segment so the sidebar applies automatically to all authenticated pages.

File tree:

```
src/
  app/
    (app)/                        ← route group (no URL segment)
      layout.tsx                  ← AppShell renders here
      concerts/
        page.tsx                  ← USER home (replaces current placeholder)
      admin/
        concerts/
          page.tsx                ← ADMIN home (replaces current placeholder)
        history/
          page.tsx                ← ADMIN history (new)
```

Because `(app)/layout.tsx` sits inside a route group, it only applies to routes within that group. The root `layout.tsx` (which renders `<Navbar>`) continues to wrap everything, so the `<Navbar>` will still appear. **The `<Navbar>` must be made to suppress itself for all routes inside `(app)/` by checking the pathname.** Update `navbar.tsx` to add `(app)` routes to the `authPaths` suppression list — or, preferably, move the Navbar entirely out of `root layout.tsx` and render it only from pages that need it. The simplest approach: update the existing suppression check in `Navbar` to also hide for `/concerts` and `/admin/concerts` and `/admin/history`, since the sidebar replaces it on those routes.

**`src/app/(app)/layout.tsx`**

```tsx
// "use client" not required — layout is a server component wrapper.
// AppShell is a client component imported here.
import { AppShell } from "@/components/layout/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
```

### 1.2 `AppShell` component

**File:** `src/components/layout/app-shell.tsx`
**Type:** `"use client"` (reads `useAuth`, `usePathname`)

Structure:

```
<div className="flex h-screen overflow-hidden bg-background">
  <Sidebar />                             ← fixed-width column, desktop
  <MobileSidebarDrawer />                 ← off-canvas drawer, mobile only
  <main className="flex-1 overflow-y-auto p-6 md:p-8">
    {children}
  </main>
</div>
```

### 1.3 `Sidebar` component

**File:** `src/components/layout/sidebar.tsx`
**Type:** `"use client"`

Dimensions: `w-56` on `md:` and up. Hidden (`hidden md:flex`) on mobile — the mobile drawer handles small viewports.

Layout (flex column, full height):

```
<aside className="hidden md:flex w-56 flex-col border-r border-sidebar-border bg-sidebar h-full">
  <div className="px-5 py-6">
    <span className="text-2xl font-bold text-sidebar-foreground">
      {role === "ADMIN" ? "Admin" : "User"}
    </span>
  </div>

  <nav className="flex flex-col gap-1 px-3 flex-1">
    {navItems.map(item => <SidebarNavItem key={item.href} {...item} />)}
  </nav>

  <div className="flex flex-col gap-1 px-3 pb-5">
    <SidebarNavItem href="#" icon={RefreshCw} label="Switch to Admin" onClick={handleSwitch} />
    <SidebarNavItem href="#" icon={LogOut}   label="Logout"           onClick={logout} />
  </div>
</aside>
```

**USER nav items:**

| Label | Icon (lucide) | href |
|---|---|---|
| Home | `Home` | `/concerts` |

**ADMIN nav items:**

| Label | Icon (lucide) | href |
|---|---|---|
| Home | `Home` | `/admin/concerts` |
| History | `Inbox` | `/admin/history` |

**Bottom items (both roles):**

| Label | Icon (lucide) | href / action |
|---|---|---|
| Switch to Admin / Switch to user | `RefreshCw` | See §8 |
| Logout | `LogOut` | `logout()` from `useAuth()` |

### 1.4 `SidebarNavItem` component

**File:** `src/components/layout/sidebar-nav-item.tsx`

Active state: compare `usePathname()` to `item.href`. Active item gets `bg-sidebar-accent text-sidebar-accent-foreground rounded-md`. Inactive gets `text-sidebar-foreground hover:bg-sidebar-accent/50 rounded-md`.

```tsx
<button | Link
  className={cn(
    "flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md w-full transition-colors",
    isActive
      ? "bg-sidebar-accent text-sidebar-accent-foreground"
      : "text-sidebar-foreground hover:bg-sidebar-accent/50"
  )}
>
  <Icon className="size-4 shrink-0" />
  {label}
</button>
```

Use `Link` for navigation items (href is a real path). Use `button` for action items (Switch, Logout) that call a handler without navigating.

### 1.5 Mobile behaviour

**Breakpoint boundary:** `md` (768px).

Below `md`: the sidebar is hidden. A hamburger `Menu` icon button appears at the top-left of the main area (or in a thin top strip). Tapping it opens `MobileSidebarDrawer`.

**`MobileSidebarDrawer`** — use shadcn `Sheet` (if available) or a simple fixed overlay:

```
<div className="fixed inset-0 z-50 flex md:hidden">
  <div className="w-56 flex flex-col bg-sidebar h-full shadow-lg">
    {/* same content as Sidebar */}
  </div>
  <div className="flex-1 bg-black/40" onClick={close} />   {/* backdrop */}
</div>
```

At 375px, the drawer covers the left 56% of the screen (w-56 = 14rem ≈ 224px). The main content area is not scrollable while the drawer is open (`overflow-hidden` on `body` via state).

**Mobile top strip (when drawer is closed):**

```
<div className="flex md:hidden items-center gap-3 px-4 py-3 border-b border-sidebar-border bg-sidebar">
  <button onClick={openDrawer}><Menu className="size-5" /></button>
  <span className="text-base font-bold text-sidebar-foreground">
    {role === "ADMIN" ? "Admin" : "User"}
  </span>
</div>
```

---

## 2. Concert Card (User View)

**File:** `src/components/concerts/concert-card.tsx`
**Type:** `"use client"`
**Applies the existing `.concert-card` CSS class** from `globals.css` for hover elevation.

### 2.1 Data shape (from API)

```ts
interface Concert {
  id: string;
  name: string;
  description: string;
  totalSeats: number;
  availableSeats: number;    // derived: totalSeats minus active reservations
}
```

### 2.2 Three button states

| Condition | Button label | shadcn variant | Token intent |
|---|---|---|---|
| User has active reservation for this concert | Cancel | custom solid destructive (see below) | `bg-destructive text-white hover:bg-destructive/90` |
| `availableSeats === 0` AND no active reservation | Sold Out | `variant="outline"` disabled | `opacity-50 cursor-not-allowed` |
| Otherwise (can reserve) | Reserve | `variant="secondary"` | `bg-secondary text-secondary-foreground` |

Note: The existing `destructive` button variant uses a soft background (`bg-destructive/10`). The design shows a solid red fill. Use `className="bg-destructive text-white hover:bg-destructive/90"` directly on the `<Button>` to override, or add a `"solid-destructive"` variant to `buttonVariants` in `button.tsx`.

Recommendation: add a `"solid-destructive"` variant to `button.tsx` to keep it reusable.

### 2.3 Seat display

```tsx
<div className="flex items-center gap-1.5 text-sm text-muted-foreground">
  <Users className="size-4 shrink-0" />   {/* lucide Users icon */}
  <span>{concert.availableSeats.toLocaleString()}</span>
</div>
```

The seat count shows `availableSeats` (remaining capacity), not `totalSeats`.

### 2.4 Card structure

```tsx
<div className="concert-card rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
  <div>
    <h2 className="text-xl font-semibold text-secondary mb-2">{concert.name}</h2>
    <hr className="border-border" />
  </div>
  <p className="text-sm text-foreground leading-relaxed">{concert.description}</p>
  <div className="flex items-center justify-between mt-auto">
    {/* seat count — left */}
    <SeatCount availableSeats={concert.availableSeats} />
    {/* action button — right */}
    <ActionButton concert={concert} userHasReservation={...} onReserve={...} onCancel={...} />
  </div>
</div>
```

### 2.5 Loading state (skeleton)

Use shadcn `Skeleton`:

```tsx
<div className="concert-card rounded-xl border border-border bg-card p-6 flex flex-col gap-4">
  <Skeleton className="h-6 w-48" />
  <Skeleton className="h-px w-full" />
  <Skeleton className="h-16 w-full" />
  <div className="flex justify-between">
    <Skeleton className="h-4 w-16" />
    <Skeleton className="h-8 w-24" />
  </div>
</div>
```

---

## 3. User Home — `/concerts`

**File:** `src/app/(app)/concerts/page.tsx`
**Type:** `"use client"`

### 3.1 API endpoints

| Purpose | Method + path | Notes |
|---|---|---|
| List concerts | `GET /concerts` | Returns `Concert[]` |
| User's active reservations | `GET /reservations/mine` | Returns `Reservation[]` with `{ concertId, status }` |
| Reserve | `POST /reservations` | Body: `{ concertId }` |
| Cancel reservation | `DELETE /reservations/:id` | or `PATCH /reservations/:id/cancel` — confirm with backend |

### 3.2 React Query configuration

Both queries must be REAL-TIME. Override the global `staleTime: 30_000` at the query level:

```ts
const { data: concerts, isLoading: concertsLoading } = useQuery({
  queryKey: ["concerts"],
  queryFn: fetchConcerts,
  staleTime: 0,
  refetchOnWindowFocus: true,
});

const { data: myReservations } = useQuery({
  queryKey: ["reservations", "mine"],
  queryFn: fetchMyReservations,
  staleTime: 0,
  refetchOnWindowFocus: true,
});
```

After a reserve or cancel mutation, invalidate both queries:

```ts
await queryClient.invalidateQueries({ queryKey: ["concerts"] });
await queryClient.invalidateQueries({ queryKey: ["reservations", "mine"] });
```

### 3.3 Page layout

```tsx
<div className="flex flex-col gap-6">
  <ConcertList concerts={concerts} myReservations={myReservations} />
</div>
```

**`ConcertList`** — `src/components/concerts/concert-list.tsx`:

```tsx
// Single-column stack matching the design (cards are full-width, stacked vertically)
<div className="flex flex-col gap-4">
  {concerts.map(c => (
    <ConcertCard key={c.id} concert={c} userHasReservation={...} ... />
  ))}
</div>
```

The design shows cards in a single full-width column on desktop. Do not introduce a multi-column grid unless a future design revision requests it.

### 3.4 States

| State | Render |
|---|---|
| Loading | 3 skeleton `ConcertCard` blocks |
| Error | `<ErrorState message="Failed to load concerts." />` — retry button calls `refetch()` |
| Empty (no concerts) | `<EmptyState message="No concerts available right now." />` — `CalendarOff` icon, muted text |
| Success | `<ConcertList>` |

### 3.5 Reserve mutation

```ts
const reserveMutation = useMutation({
  mutationFn: (concertId: string) => fetch("/api/concerts/reserve", { method: "POST", body: JSON.stringify({ concertId }) }),
  onSuccess: () => {
    toast.success("Reservation confirmed.");
    queryClient.invalidateQueries({ queryKey: ["concerts"] });
    queryClient.invalidateQueries({ queryKey: ["reservations", "mine"] });
  },
  onError: () => toast.error("Failed to reserve. Please try again."),
});
```

### 3.6 Cancel mutation

```ts
const cancelMutation = useMutation({
  mutationFn: (reservationId: string) => fetch(`/api/reservations/${reservationId}/cancel`, { method: "PATCH" }),
  onSuccess: () => {
    toast.success("Reservation cancelled.");
    queryClient.invalidateQueries({ queryKey: ["concerts"] });
    queryClient.invalidateQueries({ queryKey: ["reservations", "mine"] });
  },
  onError: () => toast.error("Failed to cancel. Please try again."),
});
```

During a mutation, disable the action button and show a `Loader2` spinner inside it (`animate-spin`).

---

## 4. My Reservations — `/my-reservations`

> Note: This route does not appear in the current designs but is listed in the spec requirements. Implement as a minimal, accessible page. No nav item is shown in the sidebar designs — do not add a sidebar link unless the product owner requests it.

**File:** `src/app/(app)/my-reservations/page.tsx`
**Type:** `"use client"`

### 4.1 API endpoint

`GET /reservations/mine` — Returns `Reservation[]`:

```ts
interface Reservation {
  id: string;
  concertId: string;
  concertName: string;
  createdAt: string;   // ISO 8601
  status: "ACTIVE" | "CANCELLED";
}
```

### 4.2 React Query

```ts
useQuery({
  queryKey: ["reservations", "mine"],
  queryFn: fetchMyReservations,
  staleTime: 0,
  refetchOnWindowFocus: true,
});
```

### 4.3 Layout

```tsx
<div className="flex flex-col gap-6">
  <h1 className="text-2xl font-bold text-foreground">My Reservations</h1>
  <ReservationTable reservations={reservations} />
</div>
```

**`ReservationTable`** — `src/components/reservations/reservation-table.tsx`:

Use shadcn `Table` primitive. Columns: **Concert Name**, **Date Booked**, **Status**.

Status badge:

```tsx
// ACTIVE
<Badge className="bg-green-100 text-green-800 border-green-200">Active</Badge>
// CANCELLED
<Badge className="bg-muted text-muted-foreground">Cancelled</Badge>
```

Date formatting: `new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(createdAt))`

### 4.4 States

| State | Render |
|---|---|
| Loading | Table rows replaced with `Skeleton` rows |
| Error | Inline error with retry |
| Empty | `<EmptyState message="You have no reservations yet." />` |
| Success | Populated table |

---

## 5. Admin Home — `/admin/concerts`

**File:** `src/app/(app)/admin/concerts/page.tsx`
**Type:** `"use client"`

### 5.1 API endpoints

| Purpose | Method + path |
|---|---|
| Stats | `GET /admin/stats` → `{ totalSeats: number, totalReserved: number, totalCancelled: number }` |
| List concerts | `GET /admin/concerts` → `Concert[]` (same shape as user, may include deleted flag) |
| Create concert | `POST /admin/concerts` |
| Delete concert | `DELETE /admin/concerts/:id` |

### 5.2 React Query

Stats and concert list: `staleTime: 0, refetchOnWindowFocus: true`.

After create or delete mutation, invalidate:

```ts
queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
queryClient.invalidateQueries({ queryKey: ["admin", "concerts"] });
```

### 5.3 Stat cards

**File:** `src/components/admin/stat-card.tsx`

Render three cards in a responsive row:

```tsx
<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
  <StatCard icon={Users}  label="Total of seats" value={stats.totalSeats}     className="bg-secondary text-secondary-foreground" />
  <StatCard icon={Award}  label="Reserve"         value={stats.totalReserved}  className="bg-[--stat-reserve] text-white" />
  <StatCard icon={XCircle} label="Cancel"         value={stats.totalCancelled} className="bg-destructive text-white" />
</div>
```

**`StatCard` structure:**

```tsx
<div className={cn("rounded-xl p-6 flex flex-col items-center gap-2", className)}>
  <Icon className="size-8 opacity-80" />
  <span className="text-sm font-medium opacity-90">{label}</span>
  <span className="text-4xl font-bold">{value.toLocaleString()}</span>
</div>
```

Icons (lucide): `Users` for Total of seats, `Award` (ribbon/medal) for Reserve, `XCircle` for Cancel.

Stat card loading state: replace with `<Skeleton className="rounded-xl h-36" />` (three of them).

### 5.4 Overview / Create tabs

Use shadcn `Tabs` primitive:

```tsx
<Tabs defaultValue="overview">
  <TabsList className="border-b border-border bg-transparent p-0 gap-0 rounded-none h-auto">
    <TabsTrigger
      value="overview"
      className="rounded-none border-b-2 border-transparent data-[state=active]:border-secondary data-[state=active]:text-secondary pb-2 px-4 text-sm font-medium text-muted-foreground data-[state=active]:bg-transparent"
    >
      Overview
    </TabsTrigger>
    <TabsTrigger value="create" ...>Create</TabsTrigger>
  </TabsList>

  <TabsContent value="overview" className="mt-4">
    <AdminConcertList concerts={concerts} onDelete={handleDeleteIntent} />
  </TabsContent>

  <TabsContent value="create" className="mt-4">
    <CreateConcertForm onSuccess={handleCreateSuccess} />
  </TabsContent>
</Tabs>
```

Tab active state: bottom border `border-secondary` (blue), text `text-secondary`. Inactive: `text-muted-foreground`.

### 5.5 Admin concert card (Overview tab)

**File:** `src/components/admin/admin-concert-card.tsx`

Same visual structure as the user `ConcertCard` (name heading, divider, description, seat count) but the right action button is always:

```tsx
<Button
  variant="solid-destructive"    {/* or className override */}
  size="default"
  onClick={() => onDelete(concert)}
>
  <Trash2 className="size-4" />
  Delete
</Button>
```

Seat count shows `totalSeats` (not `availableSeats`) in the admin view — the design shows the total capacity number (500, 200).

Apply `.concert-card` class for the hover elevation effect.

### 5.6 Create concert form

**File:** `src/components/admin/create-concert-form.tsx`
**Type:** `"use client"`

Uses: `react-hook-form`, `zod`, shadcn `Form`, `Input`, `Button`.

**Zod schema:**

```ts
const createConcertSchema = z.object({
  name: z.string().min(1, "Concert name is required"),
  description: z.string().min(1, "Description is required"),
  totalSeats: z
    .number({ invalid_type_error: "Must be a number" })
    .int("Must be a whole number")
    .min(1, "Must have at least 1 seat"),
});
```

**Form layout** (matches design exactly):

```
┌─────────────────────────────────────────┐
│ Create                                  │  ← text-xl font-semibold text-secondary
│ ─────────────────────────────────────── │  ← hr border-border
│                                         │
│  Concert Name           Total of seat   │
│  [________________________]  [500 🧑]   │  ← row: grid grid-cols-2 gap-4
│                                         │
│  Description                            │
│  [_____________________________________]│  ← full width Textarea
│  [_____________________________________]│
│  [_____________________________________]│
│                                         │
│                          [💾 Save]      │  ← button right-aligned
└─────────────────────────────────────────┘
```

All wrapped in `bg-card rounded-xl border border-border p-6`.

- `name` field: `<Input placeholder="Please input concert name" />`
- `totalSeats` field: `<Input type="number" min={1} placeholder="500" />` with a `Users` icon inside (trailing adornment using `input-with-icon` pattern already in `src/components/auth/input-with-icon.tsx`)
- `description` field: `<Textarea placeholder="Please input description" rows={4} />` — shadcn `Textarea` (install if not present, or use `<textarea className="...input styles..." />`)
- Save button: `variant="secondary"` with `Save` (or `FloppyDisk` from lucide — use `Save` icon) at the right of the form footer

**On submit:**

1. Button shows loading spinner (`isPending` from `useMutation`), disabled.
2. `POST /admin/concerts` with `{ name, description, totalSeats }`.
3. Success: `toast.success("Create successfully.")`, reset form, switch tab back to "overview" by lifting tab state or calling a provided `onSuccess()` callback, invalidate `["admin", "concerts"]` and `["admin", "stats"]`.
4. Error: `toast.error("Failed to create concert.")`.

**Inline validation errors** appear below each field via `<FormMessage />` using shadcn Form wiring.

---

## 6. Delete Confirmation Dialog

**File:** `src/components/admin/delete-concert-dialog.tsx`
**Primitive:** shadcn `AlertDialog` (preferred over `Dialog` for destructive confirmations — it prevents closing by clicking the backdrop).

### 6.1 Trigger

Clicking "Delete" on an admin concert card calls `onDelete(concert)` which sets `pendingDelete: Concert | null` state in the parent page. When `pendingDelete !== null`, the dialog renders open.

### 6.2 Dialog content (matches design)

```tsx
<AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
  <AlertDialogContent className="max-w-sm">
    {/* Red X circle icon at top-center */}
    <div className="flex justify-center mb-2">
      <div className="rounded-full bg-destructive p-2">
        <X className="size-5 text-white" />
      </div>
    </div>

    <AlertDialogTitle className="text-center text-base font-semibold text-foreground">
      Are you sure to delete?
    </AlertDialogTitle>
    <AlertDialogDescription className="text-center text-sm text-muted-foreground">
      "{pendingDelete?.name}"
    </AlertDialogDescription>

    <AlertDialogFooter className="flex gap-2 justify-center sm:justify-center mt-4">
      <AlertDialogCancel className="flex-1">Cancel</AlertDialogCancel>
      <AlertDialogAction
        className="flex-1 bg-destructive text-white hover:bg-destructive/90"
        onClick={handleConfirmDelete}
        disabled={deleteMutation.isPending}
      >
        {deleteMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : "Yes, Delete"}
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

Design notes:
- Dialog has rounded corners (`rounded-xl` on content — shadcn default `rounded-lg` is close enough).
- Background page dims with the default overlay.
- "Cancel" button: `variant="outline"`, white background, border.
- "Yes, Delete" button: solid destructive fill (not the soft variant).

### 6.3 Delete mutation

```ts
const deleteMutation = useMutation({
  mutationFn: (concertId: string) => fetch(`/api/admin/concerts/${concertId}`, { method: "DELETE" }),
  onSuccess: () => {
    toast.success("Delete successfully.");
    setPendingDelete(null);
    queryClient.invalidateQueries({ queryKey: ["admin", "concerts"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
  },
  onError: () => toast.error("Failed to delete concert."),
});
```

---

## 7. Admin History — `/admin/history`

**File:** `src/app/(app)/admin/history/page.tsx`
**Type:** `"use client"`

### 7.1 API endpoint

`GET /admin/reservations` — Returns `ReservationEvent[]` ordered by `createdAt` descending (server-side):

```ts
interface ReservationEvent {
  id: string;
  createdAt: string;          // ISO 8601
  userEmail: string;          // displayed as "Username"
  concertName: string;
  action: "RESERVE" | "CANCEL";
}
```

### 7.2 React Query

```ts
useQuery({
  queryKey: ["admin", "reservations"],
  queryFn: fetchAdminReservations,
  staleTime: 0,
  refetchOnWindowFocus: true,
});
```

### 7.3 Page layout

```tsx
<div className="flex flex-col gap-6">
  <h1 className="text-2xl font-bold text-foreground">History</h1>
  <ReservationHistoryTable events={events} />
</div>
```

**File:** `src/components/admin/reservation-history-table.tsx`

Use shadcn `Table` primitive.

### 7.4 Table structure

```tsx
<Table>
  <TableHeader>
    <TableRow className="border-b border-border">
      <TableHead className="font-semibold text-foreground">Date time</TableHead>
      <TableHead className="font-semibold text-foreground">Username</TableHead>
      <TableHead className="font-semibold text-foreground">Concert name</TableHead>
      <TableHead className="font-semibold text-foreground">Action</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    {events.map(event => (
      <TableRow key={event.id} className="border-b border-border">
        <TableCell className="text-sm text-foreground">{formatDateTime(event.createdAt)}</TableCell>
        <TableCell className="text-sm text-foreground">{event.userEmail}</TableCell>
        <TableCell className="text-sm text-foreground">{event.concertName}</TableCell>
        <TableCell>
          <ActionBadge action={event.action} />
        </TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

### 7.5 Date formatting

The design shows `12/09/2024 15:00:00` format (DD/MM/YYYY HH:mm:ss):

```ts
function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  }).format(d).replace(",", "");
}
```

### 7.6 Action badge

The design shows plain text "Reserve" / "Cancel" with no badge styling. Render as plain text for fidelity:

```tsx
<span className={cn(
  "text-sm font-medium",
  action === "RESERVE" ? "text-foreground" : "text-foreground"
)}>
  {action === "RESERVE" ? "Reserve" : "Cancel"}
</span>
```

If the product owner later requests colour-coded badges, use `text-secondary` for Reserve and `text-destructive` for Cancel.

### 7.7 States

| State | Render |
|---|---|
| Loading | `Skeleton` rows (5 rows, 4 cells each) |
| Error | Inline `<ErrorState>` with retry |
| Empty | `<EmptyState message="No reservation history yet." icon={Inbox} />` |
| Success | Populated table |

---

## 8. "Switch to Admin / Switch to user" Behaviour

**Rule:** Role separation in this system is strict — a USER session cannot be elevated to ADMIN in-session, and vice versa. "Switch" does not promote the current user; it is a portal switch that requires logging in under a different account.

**Concrete behaviour:**

1. User clicks "Switch to Admin" (USER sidebar) or "Switch to user" (ADMIN sidebar).
2. Call `POST /api/auth/logout` (same as `logout()` from `useAuth`).
3. After the logout response (or on network error — swallow it), navigate to the OTHER portal's login page:
   - USER switching to Admin → `window.location.assign("/admin/login")`
   - ADMIN switching to user → `window.location.assign("/login")`
4. No confirmation dialog is needed — the intent is clear from the label.

**Implementation:** The existing `logout()` from `useAuth` always navigates to `/`. For Switch, bypass `useAuth.logout()` and implement the action inline in the sidebar component:

```ts
async function handleSwitch() {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch { /* swallow */ }
  window.location.assign(user?.role === "ADMIN" ? "/login" : "/admin/login");
}
```

No React state update is needed because `window.location.assign` triggers a full page reload.

---

## 9. Data-Fetching Rules Summary

| Query | staleTime | refetchOnWindowFocus | Invalidated by |
|---|---|---|---|
| `["concerts"]` (user list) | `0` | `true` | reserve mutation, cancel mutation |
| `["reservations", "mine"]` | `0` | `true` | reserve mutation, cancel mutation |
| `["admin", "concerts"]` | `0` | `true` | create mutation, delete mutation |
| `["admin", "stats"]` | `0` | `true` | create mutation, delete mutation |
| `["admin", "reservations"]` (history) | `0` | `true` | none (append-only, but user can manually refetch) |

The global `QueryClient` default (`staleTime: 30_000`, `refetchOnWindowFocus: false`) handles non-real-time data (landing page, auth). Each query above must explicitly declare `staleTime: 0` and `refetchOnWindowFocus: true` at the `useQuery` call site — do not change the global default.

**BFF proxy pattern:** Client components do not call the NestJS API directly. They call Next.js BFF route handlers under `/api/*`, which attach the Bearer token from the HttpOnly cookie and forward to `dw-api`. Each new data operation (reserve, cancel, create, delete, list) needs a corresponding BFF route under `src/app/api/`.

---

## 10. Shared Utility Components

These small components are referenced across multiple screens. Create them once:

### `ErrorState`

**File:** `src/components/ui/error-state.tsx`

```tsx
// Props: { message: string; onRetry?: () => void }
<div className="flex flex-col items-center gap-3 py-12 text-center">
  <OctagonX className="size-8 text-destructive" />
  <p className="text-sm text-muted-foreground">{message}</p>
  {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>}
</div>
```

### `EmptyState`

**File:** `src/components/ui/empty-state.tsx`

```tsx
// Props: { message: string; icon?: LucideIcon }
<div className="flex flex-col items-center gap-3 py-12 text-center">
  <Icon className="size-8 text-muted-foreground" />
  <p className="text-sm text-muted-foreground">{message}</p>
</div>
```

---

## 11. Navbar Suppression Update

The existing `Navbar` in `src/components/nav/navbar.tsx` must not render for authenticated app pages (the sidebar replaces it). Update the suppression list:

```ts
const authPaths = [
  "/login", "/admin/login",
  "/register", "/admin/register",
  "/concerts",        // ADD
  "/admin/concerts",  // ADD
  "/admin/history",   // ADD
  "/my-reservations", // ADD
];
```

Since `pathname.startsWith` is not used in the current implementation, and authenticated pages may have sub-routes in future, consider using `startsWith` instead of exact match for `/concerts` and `/admin/`.

---

## 12. File Map (all new/modified files)

```
src/
  app/
    globals.css                              MODIFY — add --stat-reserve token
    layout.tsx                               no change
    (app)/
      layout.tsx                             NEW — renders AppShell
      concerts/
        page.tsx                             REPLACE placeholder
      my-reservations/
        page.tsx                             NEW
      admin/
        concerts/
          page.tsx                           REPLACE placeholder
        history/
          page.tsx                           NEW
    api/
      concerts/
        route.ts                             NEW BFF — GET /concerts
        reserve/
          route.ts                           NEW BFF — POST reserve
      reservations/
        mine/
          route.ts                           NEW BFF — GET mine
        [id]/
          cancel/
            route.ts                         NEW BFF — PATCH cancel
      admin/
        concerts/
          route.ts                           NEW BFF — GET + POST
          [id]/
            route.ts                         NEW BFF — DELETE
        stats/
          route.ts                           NEW BFF — GET stats
        reservations/
          route.ts                           NEW BFF — GET history

  components/
    layout/
      app-shell.tsx                          NEW
      sidebar.tsx                            NEW
      sidebar-nav-item.tsx                   NEW
    concerts/
      concert-card.tsx                       NEW
      concert-list.tsx                       NEW
    admin/
      stat-card.tsx                          NEW
      admin-concert-card.tsx                 NEW
      admin-concert-list.tsx                 NEW
      create-concert-form.tsx                NEW
      delete-concert-dialog.tsx              NEW
      reservation-history-table.tsx          NEW
    reservations/
      reservation-table.tsx                  NEW
    nav/
      navbar.tsx                             MODIFY — add routes to suppression list
    ui/
      error-state.tsx                        NEW
      empty-state.tsx                        NEW
      button.tsx                             MODIFY — add solid-destructive variant
```

---

## 13. Accessibility Notes

- All interactive sidebar items must be keyboard-focusable and show `focus-visible:ring-2 focus-visible:ring-sidebar-ring`.
- Dialog/AlertDialog: focus is trapped inside when open (shadcn handles this).
- Skeleton loading states: add `aria-busy="true"` to the containing list while loading.
- Table: `<TableHead>` renders `<th scope="col">` — ensure shadcn Table does this (it does by default).
- Buttons with only icons (mobile hamburger): add `aria-label`.
- Stat cards: the large number is presentational; ensure the label text is adjacent and readable by screen readers (it is, since it's in the DOM).
- Sold Out button: `disabled` attribute is set — screen readers will announce it as unavailable.
