# ${{ values.name }}

${{ values.description }}

Created from the **Node.js Service** golden path.

| | |
|---|---|
| **Owner** | `${{ values.owner }}` |
| **System** | `${{ values.system }}` |
| **Port** | `${{ values.port }}` |
{%- if values.database %}
| **Database** | PostgreSQL (`${{ values.name }}-db`) |
{%- endif %}

## Run locally

```bash
npm install
npm run dev
curl localhost:${{ values.port }}/healthz
```
