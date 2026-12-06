import express from 'express';

const app = express();
app.use(express.json());

app.get('/healthz', (_req, res) => res.json({ status: 'ok', service: '${{ values.name }}' }));

app.get('/items', (_req, res) => res.json([]));

const port = Number(process.env.PORT ?? ${{ values.port }});
app.listen(port, () => console.log(`${{ values.name }} listening on :${port}`));
