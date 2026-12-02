from decimal import Decimal

from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Order, OrderItem, Product


def place_order(user, items):
    """Create the order and reduce stock together so checkout cannot oversell."""
    product_ids = [item["product_id"] for item in items]

    # Lock rows until commit so two buyers cannot purchase the same last units.
    with transaction.atomic():
        products = {
            product.id: product
            for product in Product.objects.select_for_update()
            .filter(id__in=product_ids)
            .order_by("id")
        }
        if len(products) != len(items):
            raise ValidationError({"items": "A selected product is no longer available."})

        order_lines = [(products[item["product_id"]], item["quantity"]) for item in items]
        for product, quantity in order_lines:
            if product.quantity < quantity:
                raise ValidationError({
                    "items": f"Not enough stock for {product.name}. "
                    f"Only {product.quantity} remain."
                })

        # Use database prices; never trust a total sent by the browser.
        total_price = sum(
            (product.price * quantity for product, quantity in order_lines),
            Decimal("0.00"),
        )
        order = Order.objects.create(user=user, total_price=total_price)
        OrderItem.objects.bulk_create([
            OrderItem(
                order=order,
                product=product,
                product_name=product.name,
                quantity=quantity,
                unit_price=product.price,
            )
            for product, quantity in order_lines
        ])

        for product, quantity in order_lines:
            product.quantity -= quantity
            product.save(update_fields=["quantity", "updated_at"])

    return order
