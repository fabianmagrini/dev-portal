# Architecture

```text
Clients ──▶ Identity Service
```

See the **Dependencies** tab on the catalog page for the live relationship graph.

## Key decisions

- **ADR-001** - go chosen to align with the identity-team skill set.
- **ADR-002** - Deployed to the shared Kubernetes platform via the standard Helm chart.
- **ADR-003** - Observability via OpenTelemetry; dashboards linked from the catalog page.
