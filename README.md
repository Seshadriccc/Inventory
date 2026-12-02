# Stockroom

Stockroom is a small inventory and shopping application. Staff manage products and stock; buyers browse available products, add them to a cart, and place orders. The backend checks stock and updates it when an order is placed.

## What it includes

- Staff and buyer accounts with role-based access and JWT login.
- Product categories, descriptions, expiry dates, contract details, and product images.
- Product images stored as MySQL binary data (JPEG, PNG, or WebP; maximum 2 MB per image).
- Buyer catalog, cart, and checkout. Checkout uses the current database price and reduces stock in a database transaction.
- INR price display and expiry-based discount suggestions for staff. Suggestions never change the stored price.
- Per-product sales history from completed buyer checkouts, visible to staff only.
- Optional local AI assistant using Ollama. Common inventory and sales questions use database answers; other questions use the local model.

> Checkout records an order and reduces stock. Payment processing is not implemented.

## Project layout

```text
backend/
  backendserver/       Django app, models, API, migrations, and tests
  config/              Django settings and root URLs
  requirements.txt     Python dependencies
  manage.py
frontend/frontend/
  src/                 React pages, components, API client, and styles
  package.json         Frontend scripts and dependencies
CODE_GUIDE.md          Detailed request flow and code explanations
README.md              Setup, run, and project overview
```

## Requirements

- Python 3.10 or newer
- Node.js 20.19 or newer and npm
- MySQL Server
- Ollama and the `qwen3:8b` model if you want to use the AI assistant

The project has been checked locally with Python 3.14 and Node.js 24.

## Setup on Windows

### 1. Create the MySQL database

Create a database named `inventory_db` in MySQL. The database user in the next step needs permission to create and update tables in it.

### 2. Install and configure the backend

Open PowerShell in the project folder:

```powershell
Set-Location .\backend
py -m venv Env
.\Env\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Set the connection values and a development secret in the same PowerShell window. Replace the database password with your own; do not commit real passwords or keys.

```powershell
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(50))"
notepad .env
```

Edit `backend/.env` with your local MySQL username/password. Replace `DJANGO_SECRET_KEY` with the random value printed by the command. This file is ignored by Git; do not paste its contents into chat or commit it. The example file contains placeholders only.

Create the tables and run the backend tests:

```powershell
python manage.py migrate
python manage.py test
python manage.py check
```

Start the API:

```powershell
python manage.py runserver 127.0.0.1:8000
```

Keep this terminal open. Django loads `backend/.env` automatically, so other backend commands use the same local configuration.

### 3. Create the first staff account

Staff registration is protected, so create the first staff account from Django's shell. Open a second PowerShell terminal, activate the backend environment as above, then run:

```powershell
python manage.py shell
```

At the Python prompt, create an account and its staff role:

```python
from django.contrib.auth import get_user_model
from backendserver.models import UserProfile

user = get_user_model().objects.create_user(
    username="staff",
    password="choose-a-strong-password",
)
UserProfile.objects.create(user=user, role=UserProfile.Role.STAFF)
```

Use the username and password you chose to sign in at `/login`. After the first staff member is created, staff can register additional staff accounts. Buyers can register at `/buyer/register`.

### 4. Install and start the frontend

Open another PowerShell terminal:

```powershell
Set-Location .\frontend\frontend
npm ci
$env:VITE_API_URL = "http://localhost:8000/api/"
npm run dev -- --host 127.0.0.1
```

Open [http://localhost:5173](http://localhost:5173). Keep the backend and frontend terminals running. The frontend defaults to the API URL above if `VITE_API_URL` is not set.

### 5. Enable the local AI assistant (optional)

Install Ollama, then download the model:

```powershell
ollama pull qwen3:8b
```

Keep Ollama running locally. The backend uses `http://127.0.0.1:11434/api/chat` and `qwen3:8b` by default. Override these with `OLLAMA_CHAT_URL` or `OLLAMA_MODEL` if needed. The assistant does not send inventory data to a cloud AI service.

## Main API routes

All API routes start with `/api/`.

| Route | Purpose | Access |
| --- | --- | --- |
| `POST auth/login/` | Sign in and receive JWT tokens | Public |
| `POST auth/refresh/` | Refresh an access token | Refresh token |
| `POST auth/register/` | Register another staff account | Staff |
| `POST auth/buyer/register/` | Register a buyer | Public |
| `GET, POST products/` | List or create inventory products | Staff |
| `GET, PUT, DELETE products/<id>/` | Read, update, or delete a product | Staff |
| `GET products/<id>/image/` | Load a product image | Authenticated |
| `GET shop/products/` | Browse products available to buy | Buyer |
| `POST orders/` | Place an order and reduce stock | Buyer |
| `GET products/<id>/sales/` | View paginated checkout history for a product | Staff |
| `POST assistant/chat/` | Ask the local assistant | Staff or buyer |

The frontend automatically retries an API request once after refreshing an expired access token. If the refresh token has expired, sign in again.

## Discount suggestion rules

Suggestions are informational and based on expiry date and quantity:

- 10% within 30 days of expiry.
- 15% within 15 days.
- 20% within 10 days.
- Add 5 percentage points for 20 or more units; the maximum suggestion is 25%.
- Expired, undated, and out-of-stock products do not receive suggestions.

The category is displayed for context; it does not change the discount calculation. Buyers do not see expired products.

## Checks before sharing or pushing

Run these checks after creating and editing `backend/.env` as described above:

```powershell
Set-Location .\backend
.\Env\Scripts\python.exe manage.py test
.\Env\Scripts\python.exe manage.py check
.\Env\Scripts\python.exe manage.py makemigrations --check --dry-run

Set-Location ..\frontend\frontend
npm run lint
npm run build
```

Before pushing:

1. Confirm `.env`, passwords, signing keys, database dumps, and personal data are not staged.
2. The old local settings included hard-coded credentials; the app now reads them from environment variables. If those old credentials were ever pushed or shared, rotate them—removing a value from the current file does not remove it from Git history.
3. Set `DJANGO_DEBUG=false` and a private `DJANGO_SECRET_KEY` for any non-development deployment. Configure `DJANGO_ALLOWED_HOSTS` and `DJANGO_CORS_ALLOWED_ORIGINS` for the deployed domains.
4. Review `git status` and `git diff` before committing. Do not commit `backend/Env`, `node_modules`, or generated `dist` output.

See [CODE_GUIDE.md](./CODE_GUIDE.md) for the application flow and explanations of the main files.
