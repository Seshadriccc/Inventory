# inventory/urls.py
from django.urls import path
from .views import (
    BuyerRegisterView,
    AssistantChatView,
    CheckoutView,
    ProductDetailView,
    ProductImageView,
    ProductListCreateView,
    ProductSalesHistoryView,
    RegisterView,
    RoleTokenObtainPairView,
    ShopProductListView,
)
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    # Auth endpoints
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/buyer/register/', BuyerRegisterView.as_view(), name='buyer-register'),
    path('auth/login/', RoleTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('assistant/chat/', AssistantChatView.as_view(), name='assistant-chat'),

    # Product endpoints
    path('products/', ProductListCreateView.as_view(), name='product-list-create'),
    path('products/<int:pk>/sales/', ProductSalesHistoryView.as_view(), name='product-sales-history'),
    path('products/<int:pk>/image/', ProductImageView.as_view(), name='product-image'),
    path('products/<int:pk>/', ProductDetailView.as_view(), name='product-detail'),
    path('shop/products/', ShopProductListView.as_view(), name='shop-product-list'),
    path('orders/', CheckoutView.as_view(), name='checkout'),
]