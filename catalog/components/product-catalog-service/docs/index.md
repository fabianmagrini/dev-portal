# Product Catalog Service

Source of truth for products, prices and stock levels.

| | |
|---|---|
| **Owner** | `storefront-team` |
| **System** | `storefront` |
| **Lifecycle** | `production` |
| **Language** | go |

## APIs provided

- **Product Catalog API** (`openapi`): Browse and search products.

## Consumes

- _none_

## Depends on

- `resource:catalog-db`

## Getting started

```bash
git clone git@git.vandelay.example:storefront-team/product-catalog-service.git
cd product-catalog-service
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
