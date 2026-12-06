# Storefront Web

The Vandelay web shop - a React single-page app customers use to browse and buy.

| | |
|---|---|
| **Owner** | `storefront-team` |
| **System** | `storefront` |
| **Lifecycle** | `production` |
| **Language** | typescript |

## APIs provided

_This component does not expose a public API._

## Consumes

- `product-catalog-api`
- `cart-api`
- `checkout-api`
- `identity-api`

## Depends on

- _none_

## Getting started

```bash
git clone git@git.vandelay.example:storefront-team/storefront-web.git
cd storefront-web
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
