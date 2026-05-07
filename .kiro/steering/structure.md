# Project Structure

## Organization Philosophy

Layer-first organization: code is grouped by its role in the system (pages, components, lib, api) rather than by feature. This keeps shared utilities and UI primitives easily discoverable.

## Directory Patterns

### Pages & Layouts
**Location**: `/app/`  
**Purpose**: Next.js App Router pages, layouts, and route segments  
**Example**: `app/dashboard/page.tsx`, `app/layout.tsx`

### UI Components
**Location**: `/components/`  
**Purpose**: Reusable, presentational React components with no business logic  
**Example**: `components/Button.tsx` exports the component and its TypeScript interface

### Shared Utilities & Data Access
**Location**: `/lib/`  
**Purpose**: Supabase client, shared helpers, and cross-cutting utilities  
**Example**: `lib/supabase.ts` exports the initialized Supabase client

### API Route Handlers
**Location**: `/api/` (or `/app/api/` under App Router)  
**Purpose**: Next.js API routes for server-side logic  
**Example**: `app/api/users/route.ts`

## Naming Conventions

- **Component files**: PascalCase (`UserCard.tsx`, `DashboardLayout.tsx`)
- **Non-component files**: kebab-case (`supabase-client.ts`, `auth-helpers.ts`)
- **API routes**: kebab-case directories, `route.ts` filename
- **Test files**: co-located with source, `.test.ts` or `.test.tsx` suffix

## Import Organization

```typescript
// 1. External libraries
import { useState } from 'react'
import { createClient } from '@supabase/supabase-js'

// 2. Internal absolute imports (via @/ alias)
import { Button } from '@/components/Button'
import { supabase } from '@/lib/supabase'

// 3. Relative imports (same directory only)
import { helper } from './helper'
```

**Path Aliases**:
- `@/`: maps to project root (configured in `tsconfig.json`)

## Code Organization Principles

- Components are presentational; data fetching lives in page files or API routes
- `lib/` has no UI dependencies — it can be imported anywhere without circular issues
- API routes are the only place database queries should originate from the client perspective
- Tests live next to source files, not in a separate `__tests__` directory


## Supabase Conventions
- Schema name: `taskmanager`
- All migrations go in: `/supabase/migrations/`
- All types generated from Supabase go in: `/lib/database.types.ts`
- Client always initialized in: `/lib/supabase.ts`
- Always use: `supabase.schema('taskmanager').from('table_name')`
- Never use: `supabase.from('table_name')` without schema prefix

---
_Document patterns, not file trees. New files following patterns shouldn't require updates_
