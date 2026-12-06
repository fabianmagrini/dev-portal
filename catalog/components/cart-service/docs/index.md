# Cart Service

Stores shopping carts and validates items against the product catalog.

| | |
|---|---|
| **Owner** | `storefront-team` |
| **System** | `storefront` |
| **Lifecycle** | `production` |
| **Language** | typescript |

## APIs provided

- **Cart API** (`openapi`): Create carts and add or remove line items.

## Consumes

- `product-catalog-api`

## Depends on

- `resource:cart-cache`

## Getting started

```bash
git clone git@git.vandelay.example:storefront-team/cart-service.git
cd cart-service
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
