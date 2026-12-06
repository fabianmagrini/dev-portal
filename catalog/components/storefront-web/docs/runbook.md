# Runbook

## Alerts

### High error rate
1. Open the **Dashboard** link on the Storefront Web catalog page.
2. Check recent deploys: `kubectl -n storefront rollout history deploy/storefront-web`.
3. Roll back if the spike lines up with a deploy:
   `kubectl -n storefront rollout undo deploy/storefront-web`.

### Latency SLO burn
- Check the health of the dependencies listed on the overview page.
- Escalate to `storefront-team` on-call.
