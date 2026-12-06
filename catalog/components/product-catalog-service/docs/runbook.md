# Runbook

## Alerts

### High error rate
1. Open the **Dashboard** link on the Product Catalog Service catalog page.
2. Check recent deploys: `kubectl -n storefront rollout history deploy/product-catalog-service`.
3. Roll back if the spike lines up with a deploy:
   `kubectl -n storefront rollout undo deploy/product-catalog-service`.

### Latency SLO burn
- Check the health of the dependencies listed on the overview page.
- Escalate to `storefront-team` on-call.
