/*
 * Backend wiring for the Vandelay Developer Portal demo.
 *
 * Plugins are grouped by the demo capability they serve. Everything here is a
 * standard Backstage plugin except `./modules/localPlatform`, the demo-only
 * stand-in for a git host. See docs/pages/architecture.md and
 * docs/pages/decisions.md for the reasoning.
 */
import { createBackend } from '@backstage/backend-defaults';
import {
  catalogModuleLocalLocations,
  scaffolderModuleLocalPlatform,
} from './modules/localPlatform';

const backend = createBackend();

// ── Software Catalog ────────────────────────────────────────────────────────
backend.add(import('@backstage/plugin-catalog-backend'));
// Understands kind: Template, so templates can live in the catalog.
backend.add(
  import('@backstage/plugin-catalog-backend-module-scaffolder-entity-model'),
);
// Logs catalog processing errors, e.g. a bad catalog-info.yaml.
backend.add(import('@backstage/plugin-catalog-backend-module-logs'));
// Demo-only: lets the catalog API accept `file` locations.
backend.add(catalogModuleLocalLocations);

// ── Software Templates ──────────────────────────────────────────────────────
backend.add(import('@backstage/plugin-scaffolder-backend'));
// Demo-only: idp:publish:local and idp:catalog:register-local.
backend.add(scaffolderModuleLocalPlatform);
// Not used by the demo templates; it's what you'd switch to for real.
// See docs/pages/customising.md#connect-to-github-for-real.
backend.add(import('@backstage/plugin-scaffolder-backend-module-github'));
backend.add(
  import('@backstage/plugin-scaffolder-backend-module-notifications'),
);

// ── TechDocs ────────────────────────────────────────────────────────────────
backend.add(import('@backstage/plugin-techdocs-backend'));

// ── Search ──────────────────────────────────────────────────────────────────
backend.add(import('@backstage/plugin-search-backend'));
// Uses PostgreSQL full-text search when the database is PostgreSQL
// (production). With SQLite (the demo) search falls back to in-memory Lunr.
backend.add(import('@backstage/plugin-search-backend-module-pg'));
backend.add(import('@backstage/plugin-search-backend-module-catalog'));
backend.add(import('@backstage/plugin-search-backend-module-techdocs'));

// ── Platform services: sign-in and permissions ──────────────────────────────
backend.add(import('@backstage/plugin-auth-backend'));
// Guest sign-in for the demo. Production uses an SSO provider instead.
backend.add(import('@backstage/plugin-auth-backend-module-guest-provider'));
backend.add(import('@backstage/plugin-permission-backend'));
// Everyone can do everything. Production uses a real permission policy.
backend.add(
  import('@backstage/plugin-permission-backend-module-allow-all-policy'),
);

// ── Standard Backstage plugins, not part of the demo script ─────────────────
// Kept because the frontend ships their UIs (notifications bell, user
// settings, Kubernetes tab) and removing them would show errors there.
backend.add(import('@backstage/plugin-app-backend'));
backend.add(import('@backstage/plugin-proxy-backend'));
backend.add(import('@backstage/plugin-user-settings-backend'));
backend.add(import('@backstage/plugin-notifications-backend'));
backend.add(import('@backstage/plugin-signals-backend'));
backend.add(import('@backstage/plugin-kubernetes-backend'));
backend.add(import('@backstage/plugin-mcp-actions-backend'));

backend.start();
