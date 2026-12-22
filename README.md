# ePlanner: Event Management and Registration Platform
https://e-planner-mu.vercel.app/

Organizations create events, build a landing page and registration form, publish a public link, and manage participants. A platform administrator oversees organizations and events.

## Features

**Organizer**
- Register, log in, and manage the organization profile and logo
- Create, edit, publish, unpublish, cancel and delete events
- Upload a banner, logo and up to 10 gallery images
- Build landing pages with templates, colors, fonts and reorderable sections (About, Schedule, Speakers, Sponsors, Venue, FAQs, Contact, Custom)
- Build custom registration forms, with ready-made field presets
- Define up to 20 ticket categories with quantities, a registration limit and a registration window
- Search and filter participants, cancel registrations, export CSV and view statistics

**Public**
- View a published event at `/event/{slug}` and register
- Get a registration code, a confirmation email and a QR-code ticket (PNG)

**Administrator**
- View platform statistics
- Activate or deactivate organizations
- Take down or restore events

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Lucide icons |
| Backend | ASP.NET Core Web API (.NET 10) |
| Data | Entity Framework Core 8, SQL Server |
| Auth | JWT bearer tokens with server-side revocation on logout |
| Other | Swagger, QRCoder, SMTP email, rate limiting |
| Hosting | Vercel (frontend), runasp.net (API) |

## Project structure

```
Backend/EventManagementSystem/
  EventManagementSystem.slnx
  EventManagementSystem/
    Controllers/    HTTP endpoints
    Services/       Business logic and infrastructure
    Repositories/   Data access
    Data/           DbContext
    Models/         Entities and DTOs
    Migrations/     EF Core migrations
    Program.cs
Frontend/ePlanner/
  src/
    pages/          Route screens
    components/     Reusable UI
    lib/            API client, auth, validation, helpers
    styles/
  mock-api/         In-memory API for UI development
  vercel.json       SPA rewrite rule
```

## Getting started

### Prerequisites
- .NET 10 SDK
- SQL Server (local, Express or hosted)
- Node.js 22.12 or later, with npm

### 1. Backend

```bash
cd Backend/EventManagementSystem/EventManagementSystem
dotnet restore
```

Set your own configuration. User secrets keep it out of source control and load in the Development environment:

```bash
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost;Database=ePlanner;Trusted_Connection=True;TrustServerCertificate=True"
dotnet user-secrets set "Jwt:Key" "<random string of at least 32 characters>"
dotnet user-secrets set "Admin:Email" "admin@example.com"
dotnet user-secrets set "Admin:Password" "<strong password>"
dotnet user-secrets set "App:PublicBaseUrl" "http://localhost:5173"
dotnet user-secrets set "Smtp:Host" ""
```

Then run:

```bash
dotnet run --launch-profile http
```

- API: `http://localhost:5270`
- Swagger UI: `http://localhost:5270/swagger`

In Development, migrations are applied at startup. The administrator account is created, or updated, from `Admin:Email` and `Admin:Password` on each start. With an empty `Smtp:Host`, emails are logged instead of sent.

### 2. Frontend

```bash
cd Frontend/ePlanner
npm ci
```

Create `.env.local` to point at your local API (the supplied `.env` points at the hosted one):

```
VITE_API_URL=http://localhost:5270
```

```bash
npm run dev
```

Open `http://localhost:5173`. In development, Vite proxies `/api` and `/uploads` to `VITE_API_URL`.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Build to `dist/` |
| `npm run preview` | Preview the build |
| `npm run lint` | Run ESLint |

### Optional: run without the real backend

The mock API stores data in memory, so it resets on restart. Its packages are not listed in `package.json`:

```bash
npm install --no-save express multer
node mock-api/server.js
```

It listens on port 5270. Its test administrator credentials are printed at startup.

## Configuration

In hosted environments, use environment variables with `__` as the separator, for example `Jwt__Key`.

| Setting | Description |
|---|---|
| `ConnectionStrings:Default` | SQL Server connection string |
| `Database:ApplyMigrationsOnStartup` | `true` in Development, `false` by default |
| `Jwt:Issuer`, `Jwt:Audience`, `Jwt:Key`, `Jwt:ExpiryMinutes` | Token settings (default expiry: 480 minutes) |
| `App:PublicBaseUrl` | Frontend URL used in ticket links |
| `Smtp:*` | Host, Port, User, Password, From, FromName, EnableSsl |
| `Admin:Email`, `Admin:Password` | Seeded administrator |

CORS currently allows `localhost` and any `*.vercel.app` origin, as coded in `Program.cs`. The `Cors:Origins` setting is not applied.

## API overview

| Base route | Purpose | Access |
|---|---|---|
| `/api/auth` | Register, login, admin login, logout, profile | Mixed |
| `/api/dashboard` | Organizer summary | Organization |
| `/api/events` | Events, media, publishing, preview | Organization |
| `/api/events/{id}/landing-page` | Page and sections | Organization |
| `/api/events/{id}/form-fields` | Registration form | Organization |
| `/api/events/{id}/tickets` | Ticket categories | Organization |
| `/api/events/{id}/registration-settings` | Limit and registration window | Organization |
| `/api/events/{id}/participants`, `/stats` | Participants, export, statistics | Organization |
| `/api/public` | Event page, registration, confirmation, ticket | Public |
| `/api/admin` | Moderation and platform statistics | Admin |

Login and sign-up are limited to 10 requests per minute per IP, and public event registration to 30. See Swagger for request and response formats.

## Image uploads

JPG, PNG, GIF and WEBP files up to 5 MB are accepted. They are stored in `wwwroot/uploads`, so keep that folder when redeploying.

## Deployment

**Frontend (Vercel):** set the root directory to `Frontend/ePlanner` and set `VITE_API_URL` to the API origin, without `/api`.

**Backend:** publish with `dotnet publish -c Release`, supply the settings above, and apply database migrations before first use.
