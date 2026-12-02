# Stockroom code guide

This guide follows the main app flow from the browser to the database. It focuses on the code that handles staff, buyers, products, and checkout; generated files, dependencies, and build output are intentionally out of scope.

## The whole request path

```text
Browser page
  -> React route and role check
  -> API client adds the access token
  -> Django URL chooses a view
  -> view checks permissions and validates input
  -> service changes database records
  -> serializer turns the result into JSON
  -> React updates the page
```

## Frontend files

| File | Purpose |
| --- | --- |
| [main.jsx](./frontend/frontend/src/main.jsx) | Starts React and loads the app-wide styles. |
| [App.jsx](./frontend/frontend/src/App.jsx) | Maps URLs to pages and keeps staff and buyer routes separate. |
| [AppHeader.jsx](./frontend/frontend/src/components/AppHeader.jsx) | Renders one shared header, so pages do not repeat the same brand/header markup. |
| [AuthContext.jsx](./frontend/frontend/src/context/AuthContext.jsx) | Logs in/out and keeps the current user's role and JWT. |
| [axios.jsx](./frontend/frontend/src/api/axios.jsx) | Sends API requests and adds the JWT to protected requests. |
| [Login page](./frontend/frontend/src/pages/login.jsx) | Signs in staff or buyers. The `buyer` prop selects the expected role. |
| [Register page](./frontend/frontend/src/pages/Register.jsx) | Creates buyer accounts or, for signed-in staff, other staff accounts. |
| [AuthPage.jsx](./frontend/frontend/src/pages/AuthPage.jsx) | Shared login/register layout; avoids duplicating the same form frame. |
| [Dashboard.jsx](./frontend/frontend/src/pages/Dashboard.jsx) | Loads, searches, edits, and deletes inventory products. |
| [ProductForm.jsx](./frontend/frontend/src/pages/ProductForm.jsx) | Creates or edits a product, including its category and expiry date. The URL's `id` tells it which mode to use. |
| [BuyerShop.jsx](./frontend/frontend/src/pages/BuyerShop.jsx) | Loads available products and adds them to the cart. |
| [AssistantChat.jsx](./frontend/frontend/src/components/AssistantChat.jsx) | Shows the staff or buyer chat widget, sends short questions to Django, and can clear chat history. |
| [CartContext.jsx](./frontend/frontend/src/context/CartContext.jsx) | Stores the buyer's cart in browser storage. It does not change stock. |
| [BuyerCart.jsx](./frontend/frontend/src/pages/BuyerCart.jsx) | Sends the cart to the backend when the buyer selects **Buy now**. |

### Staff flow

1. `/login` renders the shared login page in staff mode.
2. `AuthContext.login()` calls `POST /api/auth/login/`. It checks that the returned role is `staff`, then saves the access token and role.
3. `ProtectedRoute` lets a staff user open `/dashboard` and `/add-product`.
4. The dashboard calls `GET /api/products/`; the form calls `POST`, `PUT`, or `DELETE` to update inventory.
5. If an access token expires, the API client uses the saved refresh token once and retries the request. If refresh fails, it clears the session and sends the user back to sign in.

### Buyer flow

1. `/buyer/register` calls `POST /api/auth/buyer/register/`; the backend creates the account with the buyer role.
2. `/buyer/login` signs in and checks that the account role is `buyer`.
3. `/shop` calls `GET /api/shop/products/`, which returns products with stock available.
4. **Add to cart** changes only browser cart state. It does not reserve or reduce stock.
5. **Buy now** sends product IDs and quantities to `POST /api/orders/`. The backend is authoritative for stock and price.

## Local AI assistant flow

1. The dashboard and buyer shop show the same chat widget with role-appropriate prompts.
2. The widget sends the question and recent chat messages to `POST /api/assistant/chat/` with the user's JWT.
3. Django checks that the account is staff or a buyer. Common stock, expiry, discount, buyer-availability, and sales questions get a quick database answer without waiting for the model.
4. Other questions use a small inventory snapshot. Buyer context excludes contract details and sales data; staff context includes stock, expiry, and completed-checkout sales summaries.
5. Django sends the snapshot to local Ollama at `127.0.0.1:11434`; it does not call a cloud AI service. The `qwen3:8b` model uses a 1,024-token context and a short response limit to reduce waiting.
6. Only the latest two chat messages (up to 300 characters each) are sent. **Clear history** empties the browser chat and cancels its pending request.
7. If Ollama is stopped or the model is missing, the API returns an error for the chat widget to display.

## Categories and expiry discounts

- Staff can enter a product category; it appears in the inventory list, buyer catalog, and assistant's product details. A blank category displays as **Uncategorized**.
- The dashboard calculates suggestions from expiry date and quantity: 10% within 30 days, 15% within 15 days, and 20% within 10 days. Products with at least 20 units get an extra 5 percentage points, capped at 25%.
- Expired, no-expiry, and out-of-stock products get no suggestion. Buyers do not see expired products.
- The suggested price is informational only. Checkout and the stored product price are unchanged.

## Product sales history

- A successful buyer checkout creates an `Order` and an `OrderItem` for each product while reducing stock in the same database transaction.
- Staff can view each product's paginated history at `GET /api/products/<id>/sales/`. Entries show the order date, quantity, unit price, and line total.
- The dashboard loads history when staff open a product's **Sales history** row. Buyers cannot access this endpoint.
- The assistant's sales totals use completed order items from the last 30 days and the 30 days before that. These figures represent checkouts made in Stockroom only; there is no separate or offline sales entry.
- No extra sales table is maintained. The history is derived from existing order items, so a deleted product's unlinked historical line is not shown in a per-product history.

## Backend files

| File | Purpose |
| --- | --- |
| [config/urls.py](./backend/config/urls.py) | Mounts the inventory API under `/api/`. |
| [backendserver/urls.py](./backend/backendserver/urls.py) | Maps API paths to views. |
| [models.py](./backend/backendserver/models.py) | Defines products, account roles, orders, and order items. |
| [serializers.py](./backend/backendserver/serializers.py) | Validates request data and formats API responses. |
| [views.py](./backend/backendserver/views.py) | Handles HTTP requests, permissions, and calls the order service. |
| [services.py](./backend/backendserver/services.py) | Performs checkout's database work in one transaction. |
| [assistant.py](./backend/backendserver/assistant.py) | Builds role-specific inventory context and calls the local Ollama model. |
| [discounts.py](./backend/backendserver/discounts.py) | Calculates expiry discount suggestions and answers common inventory questions without model inference. |
| [sales.py](./backend/backendserver/sales.py) | Summarizes completed buyer checkouts for staff sales answers and AI context. |
| [tests.py](./backend/backendserver/tests.py) | Checks roles, product operations, authentication, checkout, and assistant access. |

## Checkout, in plain language

For `POST /api/orders/` with a body like:

```json
{
  "items": [
    { "product_id": 12, "quantity": 2 }
  ]
}
```

the code runs in this order:

1. `CheckoutView.post()` receives the HTTP request.
2. `CheckoutSerializer` rejects empty carts, invalid IDs or quantities, and duplicate products.
3. `place_order()` opens a database transaction. A transaction makes the database changes succeed or fail together.
4. `select_for_update()` locks the chosen product rows while checkout checks stock. This prevents two simultaneous purchases from both claiming the same units.
5. The service rejects missing products or quantities greater than stock. Nothing is changed on these errors.
6. It calculates the total from the product prices stored in the database—not prices sent by the browser.
7. It creates the order and saved order-item details, then subtracts the purchased quantities.
8. `OrderSerializer` converts the saved order into JSON for the browser.

If any step inside the transaction fails, Django rolls back the order and stock updates together.

### Reading `place_order()` one statement at a time

This is the central checkout function in [services.py](./backend/backendserver/services.py):

- `product_ids = ...` takes the IDs from the already-validated cart.
- `with transaction.atomic():` starts one all-or-nothing database operation.
- `select_for_update()` fetches and locks those products until the operation finishes.
- The product-count check catches IDs that no longer exist.
- `order_lines` pairs each database product with the quantity the buyer requested.
- The stock loop rejects a purchase if any product has too few units.
- `sum(...)` calculates the total from the database's current prices.
- `Order.objects.create(...)` saves the buyer's order.
- `bulk_create(...)` saves one order-item record per product.
- The final loop subtracts purchased units and saves the new stock.
- `return order` gives the saved order back to the API view for serialization.

## Useful details

- The cart is a convenience in the browser; it is not the source of truth for stock or price.
- Staff-only access is checked by backend permissions as well as frontend routes. Frontend route checks alone are not security.
- `UserProfile` holds the `staff` or `buyer` role. Migration `0002` assigns existing accounts the staff role.
- Payment processing is not implemented. Checkout records an order and reduces inventory.
- AI discount suggestions are simple expiry-and-quantity rules, not sales or profit forecasts. The assistant cannot change the database. Keep Ollama running locally and make sure `qwen3:8b` is installed (`ollama list`; if missing, `ollama pull qwen3:8b`).
- Short comments are placed beside non-obvious behavior (such as JWT exclusions and row locking). Routine statements are explained here instead of adding a comment to every line and making the source harder to scan.

## Run the checks

From `backend`:

```powershell
.\Env\Scripts\python.exe manage.py test
```

From `frontend\frontend`:

```powershell
npm run lint
npm run build
```
