# Runbook

## Alerts

### High error rate
1. Open the **Dashboard** link on the Identity Service catalog page.
2. Check recent deploys: `kubectl -n identity rollout history deploy/identity-service`.
3. Roll back if the spike lines up with a deploy:
   `kubectl -n identity rollout undo deploy/identity-service`.

### Latency SLO burn
- Check the health of the dependencies listed on the overview page.
- Escalate to `identity-team` on-call.
