# Runbook

## Alerts

### High error rate
1. Open the **Dashboard** link on the Checkout Service catalog page.
2. Check recent deploys: `kubectl -n checkout rollout history deploy/checkout-service`.
3. Roll back if the spike lines up with a deploy:
   `kubectl -n checkout rollout undo deploy/checkout-service`.

### Latency SLO burn
- Check the health of the dependencies listed on the overview page.
- Escalate to `checkout-team` on-call.
