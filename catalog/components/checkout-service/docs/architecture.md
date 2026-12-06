# Architecture

```text
Clients ──▶ Checkout Service
                    └──▶ orders-db
                    └──▶ event-bus
```

See the **Dependencies** tab on the catalog page for the live relationship graph.

## Key decisions

- **ADR-001** - java chosen to align with the checkout-team skill set.
- **ADR-002** - Deployed to the shared Kubernetes platform via the standard Helm chart.
- **ADR-003** - Observability via OpenTelemetry; dashboards linked from the catalog page.
