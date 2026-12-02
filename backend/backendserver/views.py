# backendserver/views.py
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import OrderItem, Product, UserProfile
from .serializers import (
    AssistantChatSerializer,
    CheckoutSerializer,
    OrderSerializer,
    ProductSerializer,
    ProductSaleHistorySerializer,
    ShopProductSerializer,
    UserRegistrationSerializer,
)
from .assistant import LocalAssistantUnavailable, generate_assistant_reply
from .discounts import get_fast_inventory_reply
from .sales import get_fast_sales_reply
from .services import place_order


class IsInventoryStaff(permissions.BasePermission):
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and getattr(getattr(request.user, "profile", None), "role", None)
            == UserProfile.Role.STAFF
        )


class IsBuyer(permissions.BasePermission):
    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and getattr(getattr(request.user, "profile", None), "role", None)
            == UserProfile.Role.BUYER
        )


class IsInventoryStaffOrBuyer(permissions.BasePermission):
    def has_permission(self, request, view):
        role = getattr(getattr(request.user, "profile", None), "role", None)
        return request.user.is_authenticated and role in (
            UserProfile.Role.STAFF,
            UserProfile.Role.BUYER,
        )


class RegisterView(APIView):
    permission_classes = [IsInventoryStaff]
    role = UserProfile.Role.STAFF

    def post(self, request):
        serializer = UserRegistrationSerializer(
            data=request.data,
            context={"role": self.role},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"message": "User created successfully"},
            status=status.HTTP_201_CREATED,
        )


class BuyerRegisterView(RegisterView):
    permission_classes = [permissions.AllowAny]
    role = UserProfile.Role.BUYER


class RoleTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        profile, _ = UserProfile.objects.get_or_create(user=self.user)
        data["role"] = profile.role
        data["username"] = self.user.username
        return data


class RoleTokenObtainPairView(TokenObtainPairView):
    serializer_class = RoleTokenObtainPairSerializer


class ProductListCreateView(generics.ListCreateAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsInventoryStaff]

    def get_queryset(self):
        return Product.objects.all()


class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProductSerializer
    queryset = Product.objects.all()
    permission_classes = [IsInventoryStaff]


class ProductSalesHistoryPagination(PageNumberPagination):
    page_size = 20


class ProductSalesHistoryView(generics.ListAPIView):
    serializer_class = ProductSaleHistorySerializer
    permission_classes = [IsInventoryStaff]
    pagination_class = ProductSalesHistoryPagination

    def get_queryset(self):
        get_object_or_404(Product, pk=self.kwargs["pk"])
        return (
            OrderItem.objects.filter(product_id=self.kwargs["pk"])
            .select_related("order")
            .order_by("-order__created_at", "-pk")
        )


class ProductImageView(APIView):
    permission_classes = [IsInventoryStaffOrBuyer]

    def get(self, request, pk):
        products = Product.objects.all()
        if request.user.profile.role == UserProfile.Role.BUYER:
            products = products.filter(quantity__gt=0)
        product = get_object_or_404(products, pk=pk)
        if not product.image:
            return Response(status=status.HTTP_404_NOT_FOUND)

        response = HttpResponse(
            bytes(product.image),
            content_type=product.image_content_type,
        )
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, max-age=300"
        return response


class AssistantChatThrottle(UserRateThrottle):
    scope = "assistant"


class AssistantChatView(APIView):
    permission_classes = [IsInventoryStaffOrBuyer]
    throttle_classes = [AssistantChatThrottle]

    def post(self, request):
        serializer = AssistantChatSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = serializer.validated_data["message"]
        reply = get_fast_sales_reply(request.user, message)
        if reply is None:
            reply = get_fast_inventory_reply(request.user, message)
        if reply is not None:
            return Response({"reply": reply})

        try:
            reply = generate_assistant_reply(
                request.user,
                serializer.validated_data["message"],
                serializer.validated_data.get("history", []),
            )
        except LocalAssistantUnavailable as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"reply": reply})


class ShopProductListView(generics.ListAPIView):
    serializer_class = ShopProductSerializer
    permission_classes = [IsBuyer]

    def get_queryset(self):
        return (
            Product.objects.filter(quantity__gt=0)
            .filter(Q(expiry_date__isnull=True) | Q(expiry_date__gte=timezone.localdate()))
            .order_by("name")
        )


class CheckoutView(APIView):
    permission_classes = [IsBuyer]

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = place_order(request.user, serializer.validated_data["items"])
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)