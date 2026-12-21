# Database (PostgreSQL)

Run from the project root, in this order:

```bash
psql -U postgres -c "CREATE DATABASE CodeArena;"
psql -U postgres -d CodeArena -f database/migrations/001_create_tables.sql
psql -U postgres -d CodeArena -f database/migrations/002_create_indexes.sql
psql -U postgres -d CodeArena -f database/seeds/001_sample_data.sql   # dev only
```

Start over (dev only): `psql -U postgres -d CodeArena -f database/schema/reset.sql`, then run the files above again.
Sample users (admin / alice / bob) all use the password `Password@123`.