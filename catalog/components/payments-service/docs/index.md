# Payments Service

Authorises and captures card payments via the payment gateway. In PCI scope.

| | |
|---|---|
| **Owner** | `checkout-team` |
| **System** | `checkout` |
| **Lifecycle** | `production` |
| **Language** | java |

## APIs provided

- **Payments API** (`openapi`): Authorise, capture and refund payments.

## Consumes

- _none_

## Depends on

- `resource:orders-db`

## Getting started

```bash
git clone git@git.vandelay.example:checkout-team/payments-service.git
cd payments-service
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
