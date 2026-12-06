# Runbook

## Alerts

### High error rate
1. Open the **Dashboard** link on the Notification Service catalog page.
2. Check recent deploys: `kubectl -n checkout rollout history deploy/notification-service`.
3. Roll back if the spike lines up with a deploy:
   `kubectl -n checkout rollout undo deploy/notification-service`.

### Latency SLO burn
- Check the health of the dependencies listed on the overview page.
- Escalate to `checkout-team` on-call.
