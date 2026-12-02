from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Q, Sum
from django.utils import timezone

from .models import Product, UserProfile

EXPIRY_DISCOUNT_TIERS = (
    (10, 20),
    (15, 15),
    (30, 10),
)
HIGH_STOCK_UNITS = 20
HIGH_STOCK_BONUS = 5
MAX_DISCOUNT = 25


def get_discount_suggestion(product, today=None):
    today = today or timezone.localdate()
    if not product.expiry_date or product.quantity <= 0:
        return None

    days_left = (product.expiry_date - today).days
    if days_left < 0:
        return None

    base_discount = next(
        (percent for days, percent in EXPIRY_DISCOUNT_TIERS if days_left <= days),
        None,
    )
    if base_discount is None:
        return None

    stock_bonus = HIGH_STOCK_BONUS if product.quantity >= HIGH_STOCK_UNITS else 0
    discount_percent = min(base_discount + stock_bonus, MAX_DISCOUNT)
    suggested_price = (
        product.price * Decimal(100 - discount_percent) / Decimal(100)
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    return {
        "discount_percent": discount_percent,
        "suggested_price": str(suggested_price),
        "days_until_expiry": days_left,
        "quantity": product.quantity,
        "category": product.category or "Uncategorized",
    }


def get_fast_inventory_reply(user, message):
    question = message.lower()
    today = timezone.localdate()
    role = user.profile.role

    if role == UserProfile.Role.STAFF:
        if any(word in question for word in ("discount", "expiry", "expire", "expiring")):
            products = Product.objects.exclude(expiry_date__isnull=True).order_by("expiry_date")
            recommendations = [
                (product, get_discount_suggestion(product, today))
                for product in products
            ]
            recommendations = [
                (product, suggestion)
                for product, suggestion in recommendations
                if suggestion
            ][:5]
            if not recommendations:
                return "No in-stock products expiring within 30 days need a discount suggestion."

            lines = [
                "Expiry-based discount suggestions (not applied):",
                *[
                    f"- {product.name} ({product.category or 'Uncategorized'}): "
                    f"{suggestion['quantity']} units, {suggestion['days_until_expiry']} days left; "
                    f"suggest {suggestion['discount_percent']}% off "
                    f"(₹{product.price} to ₹{suggestion['suggested_price']})."
                    for product, suggestion in recommendations
                ],
            ]
            return "\n".join(lines)

        if any(word in question for word in ("stock", "quantity", "inventory", "reorder")):
            products = Product.objects.order_by("quantity", "name")[:5]
            total_units = Product.objects.aggregate(total=Sum("quantity"))["total"] or 0
            if not total_units:
                return "There are no units in stock."
            lines = [
                f"There are {total_units} units across {Product.objects.count()} products.",
                "Lowest-stock products:",
                *[
                    f"- {product.name} ({product.category or 'Uncategorized'}): "
                    f"{product.quantity} units."
                    for product in products
                ],
            ]
            return "\n".join(lines)

    if role == UserProfile.Role.BUYER and any(
        word in question for word in ("available", "in stock", "buy", "catalog")
    ):
        products = Product.objects.filter(quantity__gt=0).filter(
            Q(expiry_date__isnull=True) | Q(expiry_date__gte=today)
        )
        rows = list(products.order_by("name")[:5])
        if not rows:
            return "There are no unexpired products currently available."
        return "\n".join([
            f"{products.count()} unexpired products are available:",
            *[
                f"- {product.name} ({product.category or 'Uncategorized'}): "
                f"{product.quantity} units at ₹{product.price} each."
                for product in rows
            ],
        ])

    return None
