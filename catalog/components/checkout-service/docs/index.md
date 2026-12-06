# Checkout Service

Orchestrates checkout - prices the cart, takes payment and emits order events.

| | |
|---|---|
| **Owner** | `checkout-team` |
| **System** | `checkout` |
| **Lifecycle** | `production` |
| **Language** | java |

## APIs provided

- **Checkout API** (`openapi`): Start and complete checkouts.
- **Order Events** (`asyncapi`): Domain events published when orders change state.

## Consumes

- `cart-api`
- `payments-api`
- `identity-api`

## Depends on

- `resource:orders-db`
- `resource:event-bus`

## Getting started

```bash
git clone git@git.vandelay.example:checkout-team/checkout-service.git
cd checkout-service
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
