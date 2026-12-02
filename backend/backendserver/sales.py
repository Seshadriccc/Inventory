from datetime import timedelta

from django.db.models import DecimalField, ExpressionWrapper, F, Sum
from django.utils import timezone

from .models import OrderItem, Product, UserProfile


def get_product_sales_summary(start, end):
    line_total = ExpressionWrapper(
        F("quantity") * F("unit_price"),
        output_field=DecimalField(max_digits=12, decimal_places=2),
    )
    return list(
        OrderItem.objects.filter(
            product__isnull=False,
            order__created_at__gte=start,
            order__created_at__lt=end,
        )
        .values("product_id", "product__name", "product__category")
        .annotate(
            units_sold=Sum("quantity"),
            revenue=Sum(line_total),
        )
        .order_by("-units_sold", "product__name")
    )


def get_fast_sales_reply(user, message):
    question = message.lower()
    if user.profile.role != UserProfile.Role.STAFF or not any(
        word in question for word in ("sales", "sold", "selling", "revenue", "turnover")
    ):
        return None

    if not any(
        word in question
        for word in (
            "top", "best", "most", "least", "lowest", "slow", "fast",
            "popular", "trend", "many", "revenue", "turnover",
        )
    ):
        return None

    now = timezone.now()
    current_start = now - timedelta(days=30)
    previous_start = now - timedelta(days=60)
    current_sales = get_product_sales_summary(current_start, now)
    previous_sales = get_product_sales_summary(previous_start, current_start)
    current_total = sum(row["units_sold"] for row in current_sales)
    previous_total = sum(row["units_sold"] for row in previous_sales)
    summary = (
        f"Units sold: {current_total} in the last 30 days; "
        f"{previous_total} in the 30 days before that."
    )

    if not current_sales:
        return f"No completed buyer checkouts were recorded in the last 30 days. {summary}"

    if any(word in question for word in ("least", "lowest", "slow")):
        sales_by_product = {row["product_id"]: row for row in current_sales}
        products = Product.objects.values("id", "name", "category")
        rows = sorted(
            products,
            key=lambda product: (
                sales_by_product.get(product["id"], {}).get("units_sold", 0),
                product["name"].lower(),
            ),
        )[:5]
        heading = "Products with the fewest recorded sales in the last 30 days:"
        lines = [
            f"- {product['name']} ({product['category'] or 'Uncategorized'}): "
            f"{sales_by_product.get(product['id'], {}).get('units_sold', 0)} units sold."
            for product in rows
        ]
        return "\n".join([heading, *lines, summary])

    heading = "Top products by units sold in the last 30 days:"
    lines = [
        f"- {row['product__name']} ({row['product__category'] or 'Uncategorized'}): "
        f"{row['units_sold']} units, ₹{row['revenue']:.2f} revenue."
        for row in current_sales[:5]
    ]
    return "\n".join([heading, *lines, summary])
