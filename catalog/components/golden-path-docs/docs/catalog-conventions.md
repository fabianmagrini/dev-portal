# Catalog conventions

Every repository has a `catalog-info.yaml` at its root.

```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: my-service
  description: One sentence on what it does
  annotations:
    backstage.io/techdocs-ref: dir:.
spec:
  type: service            # service | website | library | documentation
  lifecycle: production    # experimental | production | deprecated
  owner: my-team           # always a Group, never a person
  system: my-system
  providesApis: [my-api]
```

## Rules

- **Owner is a team**, not an individual - people move, teams persist.
- **Every service belongs to a system**, and every system to a domain.
- **APIs are first-class**: declare them, so consumers can discover them.
