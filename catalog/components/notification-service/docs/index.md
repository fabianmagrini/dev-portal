# Notification Service

Listens for order events and sends confirmation emails and SMS.

| | |
|---|---|
| **Owner** | `checkout-team` |
| **System** | `checkout` |
| **Lifecycle** | `experimental` |
| **Language** | python |

## APIs provided

_This component does not expose a public API._

## Consumes

- `order-events`

## Depends on

- `resource:event-bus`

## Getting started

```bash
git clone git@git.vandelay.example:checkout-team/notification-service.git
cd notification-service
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
