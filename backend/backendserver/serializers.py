# inventory/serializers.py
from rest_framework import serializers
from django.contrib.auth.models import User
from .discounts import get_discount_suggestion
from .models import Order, OrderItem, Product, UserProfile

MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024
PRODUCT_IMAGE_TYPES = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ['username', 'email', 'password']

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password']
        )
        UserProfile.objects.create(
            user=user,
            role=self.context.get("role", UserProfile.Role.STAFF),
        )
        return user

class ProductImageUrlMixin:
    def get_image_url(self, product):
        if not product.image:
            return None
        version = int(product.updated_at.timestamp())
        return f"products/{product.pk}/image/?v={version}"


class OptionalDateField(serializers.DateField):
    def to_internal_value(self, value):
        if value == "":
            return None
        return super().to_internal_value(value)


class ProductSerializer(ProductImageUrlMixin, serializers.ModelSerializer):
    image_upload = serializers.ImageField(write_only=True, required=False, allow_null=True)
    clear_image = serializers.BooleanField(write_only=True, required=False, default=False)
    expiry_date = OptionalDateField(required=False, allow_null=True)
    image_url = serializers.SerializerMethodField()
    discount_suggestion = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "name", "sku", "category", "quantity", "price", "contract_name",
            "contract_number", "image_upload", "image_url", "clear_image",
            "image_content_type", "discount_suggestion", "expiry_date", "description", "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "image_content_type", "discount_suggestion", "created_at", "updated_at",
        ]

    def get_discount_suggestion(self, product):
        return get_discount_suggestion(product)

    def validate_image_upload(self, image):
        if image.size > MAX_PRODUCT_IMAGE_BYTES:
            raise serializers.ValidationError("Images must be 2 MB or smaller.")

        image_format = image.image.format
        if image_format not in PRODUCT_IMAGE_TYPES:
            raise serializers.ValidationError("Use a JPEG, PNG, or WebP image.")

        if image.image.width * image.image.height > 16_000_000:
            raise serializers.ValidationError("Image dimensions must be 16 megapixels or smaller.")
        return image

    @staticmethod
    def store_image(product, image):
        image_format = image.image.format
        image.seek(0)
        product.image = image.read()
        product.image_content_type = PRODUCT_IMAGE_TYPES[image_format]

    def create(self, validated_data):
        image = validated_data.pop("image_upload", None)
        validated_data.pop("clear_image", None)
        product = Product(**validated_data)
        if image:
            self.store_image(product, image)
        product.save()
        return product

    def update(self, instance, validated_data):
        image = validated_data.pop("image_upload", None)
        clear_image = validated_data.pop("clear_image", False)
        for field, value in validated_data.items():
            setattr(instance, field, value)

        if clear_image:
            instance.image = None
            instance.image_content_type = ""
        if image:
            self.store_image(instance, image)
        instance.save()
        return instance


class ShopProductSerializer(ProductImageUrlMixin, serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "name", "sku", "category", "quantity", "price", "expiry_date",
            "description", "image_url",
        ]


class ProductSaleHistorySerializer(serializers.ModelSerializer):
    order_id = serializers.IntegerField(read_only=True)
    sold_at = serializers.DateTimeField(source="order.created_at", read_only=True)
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id", "order_id", "sold_at", "product_name", "quantity",
            "unit_price", "line_total",
        ]

    def get_line_total(self, sale):
        return f"{sale.unit_price * sale.quantity:.2f}"


class CheckoutItemSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1)


class CheckoutSerializer(serializers.Serializer):
    items = serializers.ListField(
        child=CheckoutItemSerializer(),
        allow_empty=False,
    )

    def validate_items(self, items):
        product_ids = [item["product_id"] for item in items]
        if len(product_ids) != len(set(product_ids)):
            raise serializers.ValidationError("Each product can only appear once.")
        return items


class AssistantHistoryMessageSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=("user", "assistant"))
    content = serializers.CharField(trim_whitespace=True, max_length=300)


class AssistantChatSerializer(serializers.Serializer):
    message = serializers.CharField(trim_whitespace=True, max_length=300)
    history = serializers.ListField(
        child=AssistantHistoryMessageSerializer(),
        required=False,
        max_length=2,
    )


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["product_name", "quantity", "unit_price"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ["id", "total_price", "created_at", "items"]