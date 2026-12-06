# Identity Service

Customer sign-up, sign-in and OAuth2 token issuance.

| | |
|---|---|
| **Owner** | `identity-team` |
| **System** | `identity` |
| **Lifecycle** | `production` |
| **Language** | go |

## APIs provided

- **Identity API** (`openapi`): Customer accounts and OAuth2 tokens.

## Consumes

- _none_

## Depends on

- _none_

## Getting started

```bash
git clone git@git.vandelay.example:identity-team/identity-service.git
cd identity-service
make dev        # starts the service and its dependencies locally
make test       # unit + contract tests
```
