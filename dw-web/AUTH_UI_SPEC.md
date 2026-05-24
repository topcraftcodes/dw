# Auth UI Implementation Spec

**Date:** 2026-05-24  
**Pages:** `/login`, `/admin/login`, `/register`  
**Stack:** Next.js 16 App Router, Tailwind v4, shadcn/ui (radix-nova), lucide-react  
**Constraint:** All colors via CSS theme tokens — never hex literals.

---

## 1. Token Reference

Tokens defined in `src/app/globals.css` and relevant to these pages:

| Tailwind class         | CSS variable                 | Resolved value (light)    |
|------------------------|------------------------------|---------------------------|
| `bg-secondary`         | `--brand-secondary`          | `#0070a4` (teal-blue)     |
| `text-secondary-foreground` | `--brand-primary`       | white                     |
| `bg-background`        | `--background`               | white                     |
| `text-foreground`      | `--foreground`               | near-black                |
| `text-muted-foreground`| `--muted-foreground`         | mid-grey                  |
| `bg-accent`            | `--brand-accent`             | `#0070a4` (teal-blue)     |
| `text-accent-foreground`| `--brand-primary`            | white                     |
| `border-input`         | `--input`                    | light grey border         |
| `text-destructive`     | `--destructive`              | red                       |
| `ring-ring`            | `--ring`                     | focus ring                |

**Left brand panel background:** `bg-secondary` (`--brand-secondary`).  
**Left brand panel text:** `text-secondary-foreground` (white).  
**Right form panel background:** `bg-background` (white).  
**Primary CTA button:** `variant="accent" size="xl"` — renders `bg-accent text-accent-foreground` (teal-blue background, white text). This matches the blue button in the design.

> Note: The existing `variant="accent"` already resolves to the brand teal via `--brand-accent`. Do not use `variant="default"` (which is white/primary) for the CTA on these pages.

---

## 2. Shared Components to Create

These are new files the engineer builds. They do not modify existing `src/components/ui/` primitives.

### 2.1 `AuthBrandPanel` — `src/components/auth/auth-brand-panel.tsx`

The left half of the split-screen layout on all three pages.

**Structure:**
```
<aside> (full height, bg-secondary, flex-col, space-between)
  <header>
    <BrandMark className="text-secondary-foreground" />
  </header>
  <footer>
    <blockquote>"Powering the tools that power the team."</blockquote>
    <p>{subtext}</p>
  </footer>
</aside>
```

**Tailwind classes:**
- Outer `<aside>`: `flex flex-col justify-between bg-secondary px-10 py-10 lg:px-16 lg:py-14`
- `<header>`: no extra classes needed — BrandMark sits at top-left
- `<footer>` wrapper: `space-y-4`
- `<blockquote>` (quote): `text-2xl font-bold leading-snug text-secondary-foreground lg:text-3xl`  
  Exact copy: `"Powering the tools that power the team."`
- `<p>` (subtext): `text-sm leading-relaxed text-secondary-foreground/70`  
  Exact copy (match landing page): `"Lorem ipsum dolor sit amet consectetur. Elit purus nam gravida porttitor nibh urna sit ornare a. Proin dolor morbi id ornare aenean non"`

**BrandMark usage:** The existing `BrandMark` component defaults to `text-brand-secondary` (teal). On the brand panel it sits on a teal background, so pass `className="text-secondary-foreground"` to render it white.

**Props:** None. This component is static and identical across all three pages.

---

### 2.2 `AuthLayout` — `src/components/auth/auth-layout.tsx`

A wrapper that composes the split layout. Used by all three auth pages as a layout primitive (not a Next.js `layout.tsx` — just a React component the page renders).

**Structure:**
```
<div> (full viewport height, two-column on lg+)
  <AuthBrandPanel />       ← left col
  <main>                   ← right col
    {children}
  </main>
</div>
```

**Tailwind classes:**
- Root `<div>`: `flex min-h-screen flex-col lg:flex-row`
- `AuthBrandPanel` column: hidden below `lg`, shown above. Wrap in `<div className="hidden lg:flex lg:w-1/2 lg:flex-col">` — the panel fills it.
- `<main>` (right column): `flex flex-1 flex-col items-center justify-center bg-background px-6 py-12 sm:px-10`

**Responsive behavior:**
- `< lg` (mobile/tablet): Brand panel is **hidden**. The `<main>` takes full width. The page shows form only, on a white background.
- `>= lg` (desktop): True 50/50 split. Left panel `w-1/2`, right panel `flex-1` (fills remaining space).
- `< sm` (phone): Form panel has `px-6` horizontal padding, form itself is `w-full`.

**Children slot:** The form panel content (heading + form) is passed as `children` and centered by the `<main>` flex layout.

---

### 2.3 `InputWithIcon` — `src/components/auth/input-with-icon.tsx`

A wrapper that places a leading icon and optional trailing action inside a styled input container. The base `Input` component is not modified.

**Design pattern:** A `<div>` acts as the visual input container (border, background, focus-within ring). The real `<Input>` sits inside with its own border removed. This avoids double-border on focus.

**Props:**
```ts
interface InputWithIconProps extends React.ComponentProps<"input"> {
  leadingIcon: React.ReactNode;   // e.g. <User className="size-4" />
  trailingAction?: React.ReactNode; // e.g. eye toggle button
}
```

**Structure:**
```
<div> (container — styled border + focus-within ring)
  <span> (leading icon wrapper)
    {leadingIcon}
  </span>
  <Input />  (border-none, bg-transparent, h-auto, px-0)
  {trailingAction && <span>{trailingAction}</span>}
</div>
```

**Tailwind classes:**
- Container `<div>`:  
  `flex h-12 items-center gap-3 rounded-lg border border-input bg-transparent px-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-3 aria-[invalid=true]:ring-destructive/20`
- Leading icon `<span>`:  
  `flex shrink-0 items-center text-muted-foreground`
- Trailing action `<span>`:  
  `flex shrink-0 items-center`
- Inner `<Input>`:  
  Override classes via `className` prop: `h-auto flex-1 border-none px-0 focus-visible:ring-0 focus-visible:border-transparent`

**`aria-invalid` propagation:** When `FormControl` sets `aria-invalid` on the `InputWithIcon` root div (via `Slot.Root` wrapping — see §4.1 below), the container picks up the red border via `aria-[invalid=true]:border-destructive`.

**`FormControl` compatibility:** Wrap `InputWithIcon` in `FormControl` as the Slot target. Because `FormControl` uses `Slot.Root`, it merges its props (including `id`, `aria-describedby`, `aria-invalid`) onto the first child element. The `InputWithIcon` root `<div>` receives these props — forward `id` to the inner `<Input>` so the label's `htmlFor` association is correct.

Revised internal structure to support this:
```tsx
function InputWithIcon({ leadingIcon, trailingAction, id, ...inputProps }, ref) {
  return (
    <div aria-invalid={inputProps['aria-invalid']} ...containerClasses>
      <span ...iconClasses>{leadingIcon}</span>
      <Input id={id} ref={ref} ...inputProps ...innerClasses />
      {trailingAction && <span ...trailingClasses>{trailingAction}</span>}
    </div>
  )
}
```
Use `React.forwardRef` so refs reach the inner `<input>`.

---

### 2.4 `PasswordInput` — `src/components/auth/password-input.tsx`

Composes `InputWithIcon` with the show/hide eye toggle built in. Manages its own `shown` boolean state.

**Props:**
```ts
interface PasswordInputProps extends Omit<React.ComponentProps<"input">, "type"> {
  // type is controlled internally — always "password" | "text"
}
```

**Icons from `lucide-react`:**
- Leading icon: `<Lock className="size-4" />`
- Eye toggle: `<EyeOff className="size-4" />` when hidden, `<Eye className="size-4" />` when shown

**Eye toggle button:**
```tsx
<button
  type="button"
  onClick={() => setShown(prev => !prev)}
  aria-label={shown ? "Hide password" : "Show password"}
  className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
>
  {shown ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
</button>
```

The design shows `EyeOff` by default (password hidden). `Eye` appears when the user clicks to reveal.

Pass the toggle button as `trailingAction` to `InputWithIcon`.

---

### 2.5 `LoginForm` — `src/components/auth/login-form.tsx`

The shared form used by both `/login` and `/admin/login`. Accepts config props to vary the button label and redirect target.

**Props:**
```ts
interface LoginFormProps {
  ctaLabel: string;       // "Login as User" | "Login as Administrator"
  successRedirect: string; // "/concerts" | "/admin/concerts"
  showSignupLink: boolean; // true for /login, false for /admin/login
}
```

**Form fields (react-hook-form + zod):**

| Field    | Label     | Component      | Leading icon | Placeholder                  | Validation                        |
|----------|-----------|----------------|--------------|------------------------------|-----------------------------------|
| email    | Email     | InputWithIcon  | `<User />`   | "Enter your Email Address"   | required, valid email format      |
| password | Password  | PasswordInput  | `<Lock />`   | "Enter your Password"        | required, min 8 chars             |

**Zod schema:**
```ts
const loginSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
})
```

**Layout (form panel interior):**
```
<div className="w-full max-w-[420px] space-y-8">
  <h1>Login</h1>
  <Form ...>
    <form className="space-y-5">
      <FormField name="email"> ... </FormField>
      <FormField name="password"> ... </FormField>
      <Button type="submit" ... >
      {showSignupLink && <footer link />}
    </form>
  </Form>
</div>
```

**Heading:** `<h1 className="text-center text-3xl font-bold text-foreground">Login</h1>`

**Submit button:** `<Button variant="accent" size="xl" className="w-full" disabled={isSubmitting}>`

**Submitting state:** When `isSubmitting` is true, disable the button and render a spinner alongside the label:
```tsx
{isSubmitting ? (
  <>
    <Loader2 className="size-4 animate-spin" />
    Logging in...
  </>
) : ctaLabel}
```
`Loader2` is from `lucide-react`.

**API error handling:** On a failed API call, call `toast.error("message")` from `sonner` (already wired in the app). Do not render a separate error block in the form — the toast is the only surface for server-level errors. Keep inline validation errors (zod) under each field via `<FormMessage />`.

**Footer link (conditional):**
```
<p className="text-center text-sm text-muted-foreground">
  Don't have an account?{" "}
  <Link href="/register" className="text-accent hover:underline font-medium">
    Create an account
  </Link>
</p>
```
Only rendered when `showSignupLink={true}`.

---

## 3. Page: `/login`

**File:** `src/app/login/page.tsx`

**Route config:**
- This is a public page. No auth guard.
- On successful login: redirect to `/concerts`.

**Page component:**
```tsx
export default function LoginPage() {
  return (
    <AuthLayout>
      <LoginForm
        ctaLabel="Login as User"
        successRedirect="/concerts"
        showSignupLink={true}
      />
    </AuthLayout>
  )
}
```

**Footer link shown:** "Don't have an account? **Create an account**" → `/register`

**Button label:** "Login as User"

---

## 4. Page: `/admin/login`

**File:** `src/app/admin/login/page.tsx`

**Route config:**
- Public page. No auth guard.
- On successful login: redirect to `/admin/concerts`.

**Page component:**
```tsx
export default function AdminLoginPage() {
  return (
    <AuthLayout>
      <LoginForm
        ctaLabel="Login as Administrator"
        successRedirect="/admin/concerts"
        showSignupLink={false}
      />
    </AuthLayout>
  )
}
```

**Footer link:** None. Admins are seed-only — there is no public registration path. `showSignupLink={false}` suppresses the footer entirely.

**Button label:** "Login as Administrator"

**Design note:** The design image (`login-page.png`) shows "Login as Administrator" — the engineer should note this is the admin variant. The user variant (`/login`) uses "Login as User".

---

## 5. Page: `/register`

**File:** `src/app/register/page.tsx`

### 5.1 Design vs. Backend Divergence — Full Name Field

**DESIGN-BACKEND MISMATCH — flag for PM review:**

The design shows a "Full name" field. The backend `POST /auth/register` accepts only `{ email, password }`. There is no `name` field on the backend.

**Recommendation:** Collect the full name client-side for UX completeness (it improves perceived trustworthiness of the form) but **do not include it in the API payload**. The field is validated client-side (required, non-empty) but dropped before the `fetch`/`axios` call. Add a comment in the component:

```ts
// fullName collected for UX but not sent — backend register only accepts { email, password }
const { fullName, ...apiPayload } = data;
await registerUser(apiPayload); // { email, password }
```

If the backend is extended to accept `name` in future, this field is already present and named consistently.

### 5.2 Form Fields

| Field            | Label            | Component      | Leading icon | Placeholder                 | Validation                                          |
|------------------|------------------|----------------|--------------|-----------------------------|-----------------------------------------------------|
| fullName         | Full name        | InputWithIcon  | `<User />`   | "Enter your Full Name"      | required, min 2 chars                               |
| email            | Email            | InputWithIcon  | `<User />`   | "Enter your Email Address"  | required, valid email format                        |
| password         | Password         | PasswordInput  | `<Lock />`   | "Create a Password"         | required, min 8 chars                               |
| confirmPassword  | Confirm Password | PasswordInput  | `<Lock />`   | "Re-enter your Password"    | required, must match `password` field               |

**Zod schema:**
```ts
const registerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
})
```

### 5.3 Page Layout

Same `AuthLayout` split. Form panel interior:

```
<div className="w-full max-w-[420px] space-y-8">
  <h1 className="text-center text-3xl font-bold text-foreground">Sign Up</h1>
  <Form ...>
    <form className="space-y-5">
      <FormField name="fullName"> ... </FormField>
      <FormField name="email"> ... </FormField>
      <FormField name="password"> ... </FormField>
      <FormField name="confirmPassword"> ... </FormField>
      <Button variant="accent" size="xl" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? (<><Loader2 ... />Creating account...</>) : "Create an account"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="text-accent hover:underline font-medium">
          Login
        </Link>
      </p>
    </form>
  </Form>
</div>
```

### 5.4 Success Flow

On successful registration: redirect to `/login` with a query param that triggers a success toast, or call `toast.success("Account created. Please log in.")` before redirecting.

### 5.5 API Error Handling

Same pattern as login — `toast.error(message)` for server errors. Do not duplicate error state in the form body.

---

## 6. Shared Form Field Pattern (all pages)

Every field follows this identical structure using the shadcn `Form` primitives:

```tsx
<FormField
  control={form.control}
  name="email"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Email</FormLabel>
      <FormControl>
        <InputWithIcon
          leadingIcon={<User className="size-4" />}
          placeholder="Enter your Email Address"
          type="email"
          {...field}
        />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

For password fields, swap `InputWithIcon` for `PasswordInput` and omit the `leadingIcon` prop (it is baked into `PasswordInput`).

`FormItem` renders `className="grid gap-2"` by default — this gives the correct label → input → error vertical rhythm. Do not add extra `mt-` between `FormLabel` and `FormControl`; the gap handles it.

`FormMessage` renders nothing when no error — no reserved height. Errors appear inline below the input, rendered in `text-destructive text-sm`.

**Label styling:** `FormLabel` renders in `text-foreground` by default, shifts to `text-destructive` when `data-[error=true]`. This is already wired in the existing `form.tsx` — no changes needed.

---

## 7. Accessibility Requirements

| Requirement                          | Implementation                                                                 |
|--------------------------------------|--------------------------------------------------------------------------------|
| Labels tied to inputs                | `FormLabel` sets `htmlFor={formItemId}`; `FormControl` sets `id={formItemId}` on the child. Forward `id` through `InputWithIcon` to the inner `<Input>`. |
| Error association                    | `FormControl` sets `aria-describedby` to include `formMessageId` when an error is present. `FormMessage` renders with `id={formMessageId}`. Already wired in existing `form.tsx`. |
| `aria-invalid` on field              | `FormControl` sets `aria-invalid={!!error}` on its child. `InputWithIcon` root `<div>` receives and renders the attribute; the container's `aria-[invalid=true]:border-destructive` class responds to it. |
| Eye toggle accessibility             | `<button type="button" aria-label="Show password">` / `aria-label="Hide password"` — toggles on click. Never use a `<div>` or `<span>` for this. |
| Focus order                          | Natural DOM order: Full name → Email → Password → Confirm Password → Submit button → Footer link. No `tabIndex` manipulation needed. |
| Submitting button state              | `disabled={isSubmitting}` on the `<Button>`. Visually the button enters `opacity-50` (via existing `disabled:opacity-50` in `button.tsx`). Screen readers announce it as disabled. |
| BrandMark icon                       | Existing `BrandMark` already marks the decorative dot `aria-hidden`. No change needed. |
| Page `<h1>`                          | One `<h1>` per page: "Login" or "Sign Up". |

---

## 8. Responsive Breakpoint Behavior

| Breakpoint            | Brand panel           | Form panel                                      |
|-----------------------|-----------------------|-------------------------------------------------|
| `< sm` (< 640px)      | Hidden                | Full width, `px-6`, form `max-w-full`           |
| `sm` – `< lg`         | Hidden                | Full width, `px-10`, form `max-w-[420px]` centered |
| `>= lg` (>= 1024px)   | Visible, `w-1/2`      | `flex-1`, form `max-w-[420px]` centered         |

The `AuthLayout` controls this split with `hidden lg:flex lg:w-1/2 lg:flex-col` on the brand panel wrapper and `flex flex-1 flex-col` on the main panel. The panel itself fills the wrapper via `flex-col` and `flex-1`.

The form container `max-w-[420px]` caps the form width on wider screens. On phones, the form is `w-full` with side padding only.

---

## 9. Validation Error Display

Errors appear **immediately below the relevant input**, not in a banner. Behavior:

- Errors trigger on submit (not on blur) unless the field has already been submitted once, after which re-validation occurs on change.
- Use react-hook-form's `mode: "onTouched"` — validates on blur after first touch, then on change.
- `FormMessage` renders `text-sm text-destructive`. It is already `null` when there is no error (no reserved height).
- The `FormLabel` shifts to `text-destructive` via the `data-[error=true]` attribute already in `form.tsx`.
- The input container border shifts to `border-destructive` via `aria-[invalid=true]` on the `InputWithIcon` wrapper.

Do not add a separate error summary banner at the top of the form.

---

## 10. Component Inventory

### Existing — reuse as-is

| Component               | File                              | Usage                                              |
|-------------------------|-----------------------------------|----------------------------------------------------|
| `BrandMark`             | `src/components/brand-mark.tsx`   | In `AuthBrandPanel`, pass `className="text-secondary-foreground"` |
| `Button`                | `src/components/ui/button.tsx`    | `variant="accent" size="xl"` for CTA              |
| `Input`                 | `src/components/ui/input.tsx`     | Used inside `InputWithIcon` with border stripped   |
| `Label`                 | `src/components/ui/label.tsx`     | Via `FormLabel`                                   |
| `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage` | `src/components/ui/form.tsx` | Standard react-hook-form integration |
| `Sonner` / `toast`      | `src/components/ui/sonner.tsx`    | API error and success toasts                       |

### New — engineer creates

| Component         | File                                          | Purpose                                                 |
|-------------------|-----------------------------------------------|---------------------------------------------------------|
| `AuthBrandPanel`  | `src/components/auth/auth-brand-panel.tsx`    | Left teal panel with logo and quote                     |
| `AuthLayout`      | `src/components/auth/auth-layout.tsx`         | Split-screen wrapper for all auth pages                 |
| `InputWithIcon`   | `src/components/auth/input-with-icon.tsx`     | Input container with leading icon + optional trailing   |
| `PasswordInput`   | `src/components/auth/password-input.tsx`      | Password field with Lock icon and show/hide toggle      |
| `LoginForm`       | `src/components/auth/login-form.tsx`          | Shared login form, parameterised by route               |

### Pages — engineer creates

| Page              | File                                      |
|-------------------|-------------------------------------------|
| User login        | `src/app/login/page.tsx`                  |
| Admin login       | `src/app/admin/login/page.tsx`            |
| Register          | `src/app/register/page.tsx`               |

---

## 11. Design Divergences and Flags

| # | Divergence                            | Decision                                                                                     |
|---|---------------------------------------|----------------------------------------------------------------------------------------------|
| 1 | **Full name field has no backend field** | Collect client-side, drop before API call. Comment in code. Future-proof — field already named. |
| 2 | **Admin login has no signup link**    | `showSignupLink={false}` in `LoginForm`. Admins are seed-only; the link must never appear at `/admin/login`. |
| 3 | **Button color maps to `accent`**     | The design's blue button maps to `variant="accent"` (`bg-accent` = `--brand-accent` = `#0070a4`). Do not use `variant="default"` (which is white). |
| 4 | **Design shows "Login as Administrator" on what appears to be user login page** | The `login-page.png` design file shows the admin variant label. Both portals use the same layout; only the label differs. Build `LoginForm` to accept `ctaLabel` as a prop. |
| 5 | **No "Forgot password?" link in design** | Do not add one. Only implement what the design specifies.                                    |
| 6 | **Brand panel hidden on mobile**      | The design only shows desktop. On mobile, hide the panel and show only the form. This is a pragmatic UX choice for a narrow viewport. |
