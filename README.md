# Incident Deployment Tracker

An incident and deployment tracker with JWT authentication, an Express API, a React/Vite client, and MongoDB Atlas persistence.

## Stack and ports

- **Database:** MongoDB Atlas
- **API:** Node.js and Express on `http://localhost:5000`
- **Web app:** React and Vite on `http://localhost:5173`

## Environment setup

Copy the example files and provide your own local configuration:

1. Copy `server/.env.example` to `server/.env`.
2. Set `MONGO_URI` to your MongoDB Atlas connection string and `JWT_SECRET` to a strong, unique secret. Keep `CLIENT_ORIGIN=http://localhost:5173` for the default Vite origin.
3. Copy `client/.env.example` to `client/.env`. Set `VITE_API_URL=http://localhost:5000/api` if the API uses the default port.

The `.env` files are for local configuration and must not be committed. Rotate JWT secrets and Atlas credentials outside source control if they have been exposed.

## Run locally

In one terminal:

```sh
cd server
npm install
npm run dev
```

In another terminal:

```sh
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. Register or sign in to access incident and deployment records.

## Development workflow

The application was scaffolded and extended through CodeZero's approved work and task workflow. When OpenRouter's free-tier request limit interrupted an earlier coding session, implementation continued through CodeZero rather than relying on that provider.

## Tests and build

Run the backend's built-in Node test suite from the repository root:

```sh
node --test server/test/auth.test.js server/test/incidents-deployments.test.js
```

The suite contains **10 tests total**: 6 authentication tests and 4 incident/deployment tests covering validation, protected access, filtering, creation, status updates, and unlinking deployments when an incident is deleted.

Build the Vite client for production:

```sh
cd client
npm run build
```

The Playwright end-to-end flow can be run after configuring the Atlas connection:

```sh
npm run e2e:install
npm run e2e
```

It registers a uniquely named test user, creates an incident and linked deployment, reloads the app, and checks that both records remain visible. It leaves the generated test records in the configured database.

## Security notes and v1 trade-offs

- Keep `JWT_SECRET` and MongoDB Atlas credentials in local or deployment secret configuration, not source control; rotate them if exposed.
- JWT logout is stateless: the client discards its token, but the server does not revoke already-issued tokens.
- Login does not currently have rate limiting.
- All authenticated users can access the same incident and deployment records. v1 does not enforce per-user ownership checks or role-based access control (RBAC).
